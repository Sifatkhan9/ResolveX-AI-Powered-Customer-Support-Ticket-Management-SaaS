import crypto from "node:crypto";
import env from "../config/env.js";
import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";
import {
  ensureDefaultPlans,
  getOrCreateOrgSubscription,
  nextBillingEndDate,
} from "./subscription.service.js";

// Test hook to simulate payment providers / failures in automated tests without real charges.
let customPaymentProcessor = null;

export function setPaymentProcessorForTesting(fn) {
  customPaymentProcessor = fn;
}

export function isRealPaymentConfigured() {
  return Boolean(env.paymentProvider === "stripe" && env.stripeSecretKey);
}

async function processPayment({ organizationId, plan, simulateFailure = false }) {
  if (customPaymentProcessor) {
    return customPaymentProcessor({ organizationId, plan, simulateFailure });
  }

  // Real Stripe checkout/payment intent integration plugs in here when STRIPE_SECRET_KEY is configured.
  if (isRealPaymentConfigured()) {
    throw new HttpError(
      501,
      "Live Stripe checkout requires configuring Stripe SDK and webhook endpoints in production."
    );
  }

  // Safe development-mode simulated payment (never claims a real card was charged).
  const ref = `dev_sim_${crypto.randomBytes(10).toString("hex")}`;
  if (simulateFailure) {
    return {
      succeeded: false,
      provider: "DEV_SIMULATED",
      providerReference: ref,
      isSimulated: true,
      failureReason: "Simulated payment failure",
    };
  }

  return {
    succeeded: true,
    provider: "DEV_SIMULATED",
    providerReference: ref,
    isSimulated: true,
  };
}

export async function changeSubscriptionPlan(organizationId, { planCode, simulateFailure = false }) {
  if (!planCode || typeof planCode !== "string") {
    throw new HttpError(400, "planCode is required");
  }

  await ensureDefaultPlans();
  const targetPlan = await prisma.subscriptionPlan.findUnique({
    where: { code: planCode.trim().toUpperCase() },
  });

  if (!targetPlan || !targetPlan.isActive) {
    throw new HttpError(404, "Selected subscription plan is not available");
  }

  const currentSub = await getOrCreateOrgSubscription(organizationId);

  // Prevent downgrading if active agents exceed the target plan's maxAgents limit.
  const activeAgents = await prisma.membership.count({
    where: { organizationId, role: "AGENT", status: "ACTIVE" },
  });
  if (activeAgents > targetPlan.maxAgents) {
    throw new HttpError(
      400,
      `Cannot switch to ${targetPlan.name} plan while you have ${activeAgents} active agents (plan limit is ${targetPlan.maxAgents}). Suspend or remove agents first.`
    );
  }

  // Switching to FREE plan requires no payment.
  if (targetPlan.price === 0) {
    const subscription = await prisma.subscription.update({
      where: { id: currentSub.id },
      data: {
        planId: targetPlan.id,
        status: "ACTIVE",
        startDate: new Date(),
        endDate: null,
        canceledAt: null,
      },
      include: { plan: true },
    });
    return { subscription, payment: null };
  }

  // Paid plan: never trust frontend price — always charge targetPlan.price from DB.
  const charge = await processPayment({
    organizationId,
    plan: targetPlan,
    simulateFailure: !env.isProduction && Boolean(simulateFailure),
  });

  if (!charge.succeeded) {
    // Record FAILED payment and do NOT activate the paid subscription.
    await prisma.payment.create({
      data: {
        organizationId,
        subscriptionId: currentSub.id,
        amount: targetPlan.price,
        currency: "USD",
        status: "FAILED",
        paymentProvider: charge.provider,
        providerReference: charge.providerReference,
        isSimulated: Boolean(charge.isSimulated),
        metadata: { targetPlanCode: targetPlan.code, reason: charge.failureReason || "Declined" },
      },
    });
    throw new HttpError(402, "Payment failed. Your subscription plan was not changed.");
  }

  const startDate = new Date();
  const endDate = nextBillingEndDate(startDate);

  return prisma.$transaction(async (tx) => {
    const subscription = await tx.subscription.update({
      where: { id: currentSub.id },
      data: {
        planId: targetPlan.id,
        status: "ACTIVE",
        startDate,
        endDate,
        canceledAt: null,
      },
      include: { plan: true },
    });

    const payment = await tx.payment.create({
      data: {
        organizationId,
        subscriptionId: subscription.id,
        amount: targetPlan.price,
        currency: "USD",
        status: "SUCCEEDED",
        paymentProvider: charge.provider,
        providerReference: charge.providerReference,
        isSimulated: Boolean(charge.isSimulated),
        metadata: { planCode: targetPlan.code },
      },
    });

    return { subscription, payment };
  });
}

export function verifyWebhookSignature(rawBody, signatureHeader, secret = env.paymentWebhookSecret) {
  if (!secret || !signatureHeader || !rawBody) return false;

  const expected = crypto.createHmac("sha256", secret).update(rawBody).digest("hex");
  const provided = String(signatureHeader).trim().replace(/^sha256=/i, "");

  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

export async function handlePaymentWebhook(rawBody, signatureHeader, payload) {
  const secret = env.paymentWebhookSecret || (!env.isProduction ? "dev-webhook-secret" : "");
  if (!verifyWebhookSignature(rawBody, signatureHeader, secret)) {
    throw new HttpError(401, "Invalid webhook signature");
  }

  const { type, data } = payload || {};
  const { organizationId, planCode, providerReference, provider = "STRIPE", currency = "USD" } =
    data || {};

  if (!type || !organizationId || !planCode || !providerReference) {
    throw new HttpError(400, "Invalid webhook payload");
  }

  // Idempotency check: prevent duplicate webhook processing.
  const existingPayment = await prisma.payment.findUnique({
    where: { providerReference },
  });
  if (existingPayment) {
    return { processed: false, duplicate: true, paymentId: existingPayment.id };
  }

  await ensureDefaultPlans();
  const [org, plan] = await Promise.all([
    prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } }),
    prisma.subscriptionPlan.findUnique({ where: { code: String(planCode).toUpperCase() } }),
  ]);

  if (!org || !plan) {
    throw new HttpError(404, "Organization or plan not found");
  }

  const currentSub = await getOrCreateOrgSubscription(organizationId);

  if (type === "payment.failed") {
    const payment = await prisma.payment.create({
      data: {
        organizationId,
        subscriptionId: currentSub.id,
        amount: plan.price,
        currency,
        status: "FAILED",
        paymentProvider: provider,
        providerReference,
        isSimulated: provider === "DEV_SIMULATED",
        metadata: { eventType: type, planCode: plan.code },
      },
    });
    return { processed: true, duplicate: false, paymentId: payment.id };
  }

  if (type === "payment.succeeded") {
    const startDate = new Date();
    const endDate = nextBillingEndDate(startDate);

    const { payment } = await prisma.$transaction(async (tx) => {
      const sub = await tx.subscription.update({
        where: { id: currentSub.id },
        data: { planId: plan.id, status: "ACTIVE", startDate, endDate, canceledAt: null },
      });

      const createdPayment = await tx.payment.create({
        data: {
          organizationId,
          subscriptionId: sub.id,
          amount: plan.price,
          currency,
          status: "SUCCEEDED",
          paymentProvider: provider,
          providerReference,
          isSimulated: provider === "DEV_SIMULATED",
          metadata: { eventType: type, planCode: plan.code },
        },
      });

      return { payment: createdPayment };
    });

    return { processed: true, duplicate: false, paymentId: payment.id };
  }

  return { processed: false, duplicate: false, ignoredType: type };
}

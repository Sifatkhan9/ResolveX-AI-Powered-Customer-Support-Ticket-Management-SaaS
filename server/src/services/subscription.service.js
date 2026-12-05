import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";
import { DEFAULT_PLANS, DEFAULT_PLAN_CODE, BILLING_CYCLE_DAYS } from "../config/plans.js";

let plansEnsured = false;

export async function ensureDefaultPlans() {
  if (plansEnsured) return;
  for (const plan of DEFAULT_PLANS) {
    await prisma.subscriptionPlan.upsert({
      where: { code: plan.code },
      create: plan,
      update: {
        name: plan.name,
        description: plan.description,
        price: plan.price,
        billingInterval: plan.billingInterval,
        maxAgents: plan.maxAgents,
        monthlyTicketLimit: plan.monthlyTicketLimit,
        monthlyAiLimit: plan.monthlyAiLimit,
        features: plan.features,
      },
    });
  }
  plansEnsured = true;
}

export async function listActivePlans() {
  await ensureDefaultPlans();
  return prisma.subscriptionPlan.findMany({
    where: { isActive: true },
    orderBy: { price: "asc" },
  });
}

function getCurrentBillingWindow(subscription) {
  const now = new Date();
  if (subscription?.startDate && subscription?.endDate && subscription.endDate > now) {
    return { periodStart: subscription.startDate, periodEnd: subscription.endDate };
  }
  // Calendar month window for FREE or non-expiring subscriptions
  const periodStart = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1, 0, 0, 0, 0));
  const periodEnd = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 1, 0, 0, 0, 0));
  return { periodStart, periodEnd };
}

export async function getOrCreateOrgSubscription(organizationId) {
  await ensureDefaultPlans();

  let sub = await prisma.subscription.findUnique({
    where: { organizationId },
    include: { plan: true },
  });

  if (!sub) {
    const freePlan = await prisma.subscriptionPlan.findUnique({
      where: { code: DEFAULT_PLAN_CODE },
    });
    sub = await prisma.subscription.create({
      data: {
        organizationId,
        planId: freePlan.id,
        status: "ACTIVE",
        startDate: new Date(),
      },
      include: { plan: true },
    });
  }

  // Handle expired paid subscriptions cleanly: mark EXPIRED and enforce FREE limits.
  const now = new Date();
  if (
    sub.plan.price > 0 &&
    sub.endDate &&
    sub.endDate < now &&
    (sub.status === "ACTIVE" || sub.status === "TRIALING")
  ) {
    sub = await prisma.subscription.update({
      where: { id: sub.id },
      data: { status: "EXPIRED" },
      include: { plan: true },
    });
  }

  return sub;
}

// Returns the effective plan whose limits apply right now.
// If a paid subscription is EXPIRED or PAST_DUE, fall back to FREE limits safely.
async function getEffectiveLimitsPlan(subscription) {
  if (subscription.status === "ACTIVE" || subscription.status === "TRIALING") {
    return subscription.plan;
  }
  const freePlan = await prisma.subscriptionPlan.findUnique({
    where: { code: DEFAULT_PLAN_CODE },
  });
  return freePlan || subscription.plan;
}

export async function getOrgUsage(organizationId) {
  const subscription = await getOrCreateOrgSubscription(organizationId);
  const effectivePlan = await getEffectiveLimitsPlan(subscription);
  const { periodStart, periodEnd } = getCurrentBillingWindow(subscription);

  const [activeAgents, ticketsCreated, aiAnalyses] = await Promise.all([
    prisma.membership.count({
      where: { organizationId, role: "AGENT", status: "ACTIVE" },
    }),
    prisma.ticket.count({
      where: { organizationId, createdAt: { gte: periodStart, lt: periodEnd } },
    }),
    prisma.ticketAiAnalysis.count({
      where: { organizationId, analyzedAt: { gte: periodStart, lt: periodEnd } },
    }),
  ]);

  // Persist current period snapshots without duplicating UsageRecord rows.
  await Promise.all([
    prisma.usageRecord.upsert({
      where: {
        organizationId_metric_periodStart: {
          organizationId,
          metric: "ACTIVE_AGENTS",
          periodStart,
        },
      },
      create: { organizationId, metric: "ACTIVE_AGENTS", quantity: activeAgents, periodStart, periodEnd },
      update: { quantity: activeAgents, periodEnd },
    }),
    prisma.usageRecord.upsert({
      where: {
        organizationId_metric_periodStart: {
          organizationId,
          metric: "TICKETS_CREATED",
          periodStart,
        },
      },
      create: { organizationId, metric: "TICKETS_CREATED", quantity: ticketsCreated, periodStart, periodEnd },
      update: { quantity: ticketsCreated, periodEnd },
    }),
    prisma.usageRecord.upsert({
      where: {
        organizationId_metric_periodStart: {
          organizationId,
          metric: "AI_ANALYSES",
          periodStart,
        },
      },
      create: { organizationId, metric: "AI_ANALYSES", quantity: aiAnalyses, periodStart, periodEnd },
      update: { quantity: aiAnalyses, periodEnd },
    }),
  ]);

  return {
    planCode: effectivePlan.code,
    planName: effectivePlan.name,
    subscriptionStatus: subscription.status,
    periodStart,
    periodEnd,
    features: effectivePlan.features,
    metrics: {
      activeAgents: {
        used: activeAgents,
        limit: effectivePlan.maxAgents,
        remaining: Math.max(0, effectivePlan.maxAgents - activeAgents),
      },
      ticketsThisMonth: {
        used: ticketsCreated,
        limit: effectivePlan.monthlyTicketLimit,
        remaining: Math.max(0, effectivePlan.monthlyTicketLimit - ticketsCreated),
      },
      aiAnalysesThisMonth: {
        used: aiAnalyses,
        limit: effectivePlan.monthlyAiLimit,
        remaining: Math.max(0, effectivePlan.monthlyAiLimit - aiAnalyses),
      },
    },
  };
}

export async function assertCanAddAgent(organizationId) {
  const subscription = await getOrCreateOrgSubscription(organizationId);
  const effectivePlan = await getEffectiveLimitsPlan(subscription);

  const activeAgents = await prisma.membership.count({
    where: { organizationId, role: "AGENT", status: "ACTIVE" },
  });

  if (activeAgents >= effectivePlan.maxAgents) {
    throw new HttpError(
      403,
      `Agent limit reached (${activeAgents}/${effectivePlan.maxAgents} on the ${effectivePlan.name} plan). Upgrade your plan to add more agents.`,
      {
        code: "PLAN_LIMIT_REACHED",
        metric: "ACTIVE_AGENTS",
        used: activeAgents,
        limit: effectivePlan.maxAgents,
        planCode: effectivePlan.code,
      }
    );
  }
}

export async function assertCanCreateTicket(organizationId) {
  const subscription = await getOrCreateOrgSubscription(organizationId);
  const effectivePlan = await getEffectiveLimitsPlan(subscription);
  const { periodStart, periodEnd } = getCurrentBillingWindow(subscription);

  const ticketsCreated = await prisma.ticket.count({
    where: { organizationId, createdAt: { gte: periodStart, lt: periodEnd } },
  });

  if (ticketsCreated >= effectivePlan.monthlyTicketLimit) {
    throw new HttpError(
      403,
      `Monthly ticket limit reached (${ticketsCreated}/${effectivePlan.monthlyTicketLimit} on the ${effectivePlan.name} plan). Upgrade your plan to create more tickets.`,
      {
        code: "PLAN_LIMIT_REACHED",
        metric: "TICKETS_CREATED",
        used: ticketsCreated,
        limit: effectivePlan.monthlyTicketLimit,
        planCode: effectivePlan.code,
      }
    );
  }
}

export async function cancelOrgSubscription(organizationId) {
  const sub = await getOrCreateOrgSubscription(organizationId);
  if (sub.plan.code === DEFAULT_PLAN_CODE) {
    throw new HttpError(400, "You are already on the Free plan");
  }
  if (sub.status === "CANCELED") {
    throw new HttpError(400, "Subscription is already canceled");
  }

  return prisma.subscription.update({
    where: { id: sub.id },
    data: { status: "CANCELED", canceledAt: new Date() },
    include: { plan: true },
  });
}

export async function getOrgBillingHistory(organizationId) {
  const [subscription, payments] = await Promise.all([
    getOrCreateOrgSubscription(organizationId),
    prisma.payment.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 50,
    }),
  ]);

  return { subscription, payments };
}

export function nextBillingEndDate(fromDate = new Date()) {
  return new Date(fromDate.getTime() + BILLING_CYCLE_DAYS * 24 * 60 * 60 * 1000);
}

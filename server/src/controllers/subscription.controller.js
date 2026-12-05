import {
  listActivePlans,
  getOrCreateOrgSubscription,
  getOrgUsage,
  cancelOrgSubscription,
  getOrgBillingHistory,
} from "../services/subscription.service.js";
import {
  changeSubscriptionPlan,
  handlePaymentWebhook,
  isRealPaymentConfigured,
} from "../services/payment.service.js";

export async function getPlans(req, res) {
  const plans = await listActivePlans();
  res.json({ plans, livePaymentsEnabled: isRealPaymentConfigured() });
}

export async function getCurrentSubscription(req, res) {
  const subscription = await getOrCreateOrgSubscription(req.organization.id);
  res.json({ subscription, livePaymentsEnabled: isRealPaymentConfigured() });
}

export async function getUsage(req, res) {
  const usage = await getOrgUsage(req.organization.id);
  res.json({ usage });
}

export async function upgradePlan(req, res) {
  const result = await changeSubscriptionPlan(req.organization.id, req.body ?? {});
  res.json(result);
}

export async function cancelSubscription(req, res) {
  const subscription = await cancelOrgSubscription(req.organization.id);
  res.json({ subscription });
}

export async function getBillingHistory(req, res) {
  const history = await getOrgBillingHistory(req.organization.id);
  res.json(history);
}

export async function postWebhook(req, res) {
  const signature = req.get("X-Webhook-Signature");
  const result = await handlePaymentWebhook(req.rawBody, signature, req.body);
  res.json(result);
}

import env from "../config/env.js";
import { isAiConfigured } from "../services/ai/provider.service.js";
import {
  analyzeTicket,
  getTicketAnalysis,
  acceptPriorityRecommendation,
  rejectPriorityRecommendation,
  suggestReplyForTicket,
  getOrgAiInsights,
} from "../services/ai/ticketAi.service.js";

export function getAiStatus(req, res) {
  res.json({
    configured: isAiConfigured(),
    model: env.aiModel,
  });
}

export async function getAiInsights(req, res) {
  const insights = await getOrgAiInsights(req.organization.id);
  res.json(insights);
}

export async function postAnalyzeTicket(req, res) {
  const force = Boolean(req.body?.force);
  const result = await analyzeTicket(
    req.organization.id,
    req.params.ticketId,
    req.user,
    req.membership,
    { force }
  );
  res.json(result);
}

export async function getAnalysisForTicket(req, res) {
  const analysis = await getTicketAnalysis(
    req.organization.id,
    req.params.ticketId,
    req.user,
    req.membership
  );
  res.json({ analysis, configured: isAiConfigured() });
}

export async function postSuggestReply(req, res) {
  const result = await suggestReplyForTicket(
    req.organization.id,
    req.params.ticketId,
    req.user,
    req.membership
  );
  res.json(result);
}

export async function postAcceptPriority(req, res) {
  const result = await acceptPriorityRecommendation(
    req.organization.id,
    req.params.ticketId,
    req.user,
    req.membership
  );
  res.json(result);
}

export async function postRejectPriority(req, res) {
  const result = await rejectPriorityRecommendation(
    req.organization.id,
    req.params.ticketId,
    req.user,
    req.membership
  );
  res.json(result);
}

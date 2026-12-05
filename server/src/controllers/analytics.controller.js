import { validateAnalyticsQuery } from "../utils/analyticsValidators.js";
import {
  getAnalyticsOverview,
  getTicketsOverTime,
  getTicketsByStatus,
  getTicketsByPriority,
  getTicketsByCategory,
  getAgentPerformance,
  getResolutionTimes,
  exportAnalyticsCsv,
} from "../services/analytics.service.js";

export async function overview(req, res) {
  const filters = validateAnalyticsQuery(req.query, req.membership, req.user.id);
  const data = await getAnalyticsOverview(req.organization.id, req.user, req.membership, filters);
  res.json({ overview: data, filters });
}

export async function ticketsOverTime(req, res) {
  const filters = validateAnalyticsQuery(req.query, req.membership, req.user.id);
  const series = await getTicketsOverTime(req.organization.id, req.user, req.membership, filters);
  res.json({ series });
}

export async function ticketsByStatus(req, res) {
  const filters = validateAnalyticsQuery(req.query, req.membership, req.user.id);
  const items = await getTicketsByStatus(req.organization.id, req.user, req.membership, filters);
  res.json({ items });
}

export async function ticketsByPriority(req, res) {
  const filters = validateAnalyticsQuery(req.query, req.membership, req.user.id);
  const items = await getTicketsByPriority(req.organization.id, req.user, req.membership, filters);
  res.json({ items });
}

export async function ticketsByCategory(req, res) {
  const filters = validateAnalyticsQuery(req.query, req.membership, req.user.id);
  const items = await getTicketsByCategory(req.organization.id, req.user, req.membership, filters);
  res.json({ items });
}

export async function agentPerformance(req, res) {
  const filters = validateAnalyticsQuery(req.query, req.membership, req.user.id);
  const agents = await getAgentPerformance(req.organization.id, req.user, req.membership, filters);
  res.json({ agents });
}

export async function resolutionTimes(req, res) {
  const filters = validateAnalyticsQuery(req.query, req.membership, req.user.id);
  const items = await getResolutionTimes(req.organization.id, req.user, req.membership, filters);
  res.json({ items });
}

export async function exportCsv(req, res) {
  const filters = validateAnalyticsQuery(req.query, req.membership, req.user.id);
  const csv = await exportAnalyticsCsv(req.organization.id, req.user, req.membership, filters);
  res.setHeader("Content-Type", "text/csv; charset=utf-8");
  res.setHeader("Content-Disposition", `attachment; filename="resolvex-analytics-${filters.range}.csv"`);
  res.send(csv);
}

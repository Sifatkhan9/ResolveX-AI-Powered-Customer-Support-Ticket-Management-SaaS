import {
  listOrganizationAgents,
  getAgentDetails,
  updateAgentStatus,
  removeAgent,
  getMyAgentWorkload,
} from "../services/agent.service.js";
import { validateTicketQuery } from "../utils/ticketValidators.js";
import { listTickets } from "../services/ticket.service.js";

export async function getOrgAgents(req, res) {
  const { search, status } = req.query;
  const result = await listOrganizationAgents(req.organization.id, { search, status });
  res.json(result);
}

export async function getOrgAgent(req, res) {
  const agent = await getAgentDetails(req.organization.id, req.params.agentId);
  res.json({ agent });
}

export async function patchOrgAgentStatus(req, res) {
  const { status } = req.body ?? {};
  const agent = await updateAgentStatus(req.organization.id, req.params.agentId, status);
  res.json({ agent });
}

export async function deleteOrgAgent(req, res) {
  await removeAgent(req.organization.id, req.params.agentId);
  res.json({ message: "Agent removed from organization" });
}

export async function getMyTickets(req, res) {
  const filters = validateTicketQuery(req.query);
  // Default to the logged-in agent's assigned tickets; allow ?queue=unassigned for unassigned org queue.
  filters.assignedAgentId = req.query.queue === "unassigned" ? "unassigned" : req.user.id;
  const result = await listTickets(req.organization.id, req.user, req.membership, filters);
  res.json(result);
}

export async function getMyWorkload(req, res) {
  const workload = await getMyAgentWorkload(req.organization.id, req.user.id);
  res.json({ workload });
}

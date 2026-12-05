import {
  validateCreateTicketInput,
  validateUpdateTicketInput,
  validateStatusInput,
  validatePriorityInput,
  validateTicketQuery,
} from "../utils/ticketValidators.js";
import {
  createTicket,
  listTickets,
  getTicketById,
  updateTicket,
  updateTicketStatus,
  updateTicketPriority,
  assignTicket,
  listTicketActivity,
} from "../services/ticket.service.js";

export async function postTicket(req, res) {
  const input = validateCreateTicketInput(req.body ?? {});
  const ticket = await createTicket(req.organization.id, req.user, input);
  res.status(201).json({ ticket });
}

export async function getTickets(req, res) {
  const filters = validateTicketQuery(req.query);
  const result = await listTickets(req.organization.id, req.user, req.membership, filters);
  res.json(result);
}

export async function getTicket(req, res) {
  const ticket = await getTicketById(req.organization.id, req.params.id, req.user, req.membership);
  res.json({ ticket });
}

export async function patchTicket(req, res) {
  const updates = validateUpdateTicketInput(req.body ?? {});
  const ticket = await updateTicket(
    req.organization.id,
    req.params.id,
    req.user,
    req.membership,
    updates
  );
  res.json({ ticket });
}

export async function patchTicketStatus(req, res) {
  const nextStatus = validateStatusInput(req.body ?? {});
  const ticket = await updateTicketStatus(
    req.organization.id,
    req.params.id,
    req.user,
    req.membership,
    nextStatus
  );
  res.json({ ticket });
}

export async function patchTicketPriority(req, res) {
  const nextPriority = validatePriorityInput(req.body ?? {});
  const ticket = await updateTicketPriority(
    req.organization.id,
    req.params.id,
    req.user,
    req.membership,
    nextPriority
  );
  res.json({ ticket });
}

export async function patchTicketAssign(req, res) {
  const { assignedAgentId } = req.body ?? {};
  const ticket = await assignTicket(
    req.organization.id,
    req.params.id,
    req.user,
    assignedAgentId
  );
  res.json({ ticket });
}

export async function patchTicketUnassign(req, res) {
  const ticket = await assignTicket(req.organization.id, req.params.id, req.user, null);
  res.json({ ticket });
}

export async function getTicketActivity(req, res) {
  const activities = await listTicketActivity(
    req.organization.id,
    req.params.id,
    req.user,
    req.membership
  );
  res.json({ activities });
}

import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";
import { ALLOWED_STATUS_TRANSITIONS } from "../utils/ticketValidators.js";
import { isAiConfigured } from "./ai/provider.service.js";
import { analyzeTicket } from "./ai/ticketAi.service.js";

const safeUserSelect = { id: true, name: true, email: true };

const ticketInclude = {
  customer: { select: safeUserSelect },
  assignedAgent: { select: safeUserSelect },
  category: { select: { id: true, name: true } },
  organization: { select: { id: true, name: true, slug: true } },
};

function formatTicketNumber(counter) {
  return `TKT-${String(counter).padStart(4, "0")}`;
}

export function assertTicketAccess(ticket, user, membership) {
  if (!ticket) {
    throw new HttpError(404, "Ticket not found");
  }
  if (membership.role === "ADMIN") return;
  if (membership.role === "CUSTOMER" && ticket.customerId !== user.id) {
    throw new HttpError(403, "You can only access your own tickets");
  }
  if (
    membership.role === "AGENT" &&
    ticket.assignedAgentId !== null &&
    ticket.assignedAgentId !== user.id
  ) {
    throw new HttpError(403, "You can only access tickets assigned to you or unassigned tickets");
  }
}

async function validateOrgCategory(organizationId, categoryId) {
  if (!categoryId) return null;
  const category = await prisma.ticketCategory.findFirst({
    where: { id: categoryId, organizationId },
  });
  if (!category) {
    throw new HttpError(400, "Selected category does not exist in this organization");
  }
  return category;
}

export async function createTicket(organizationId, user, input) {
  const category = await validateOrgCategory(organizationId, input.categoryId);

  const ticket = await prisma.$transaction(async (tx) => {
    const org = await tx.organization.update({
      where: { id: organizationId },
      data: { ticketCounter: { increment: 1 } },
      select: { ticketCounter: true },
    });

    const ticketNumber = formatTicketNumber(org.ticketCounter);

    const created = await tx.ticket.create({
      data: {
        ticketNumber,
        organizationId,
        customerId: user.id,
        subject: input.subject,
        description: input.description,
        priority: input.priority,
        status: "OPEN",
        categoryId: category?.id || null,
      },
      include: ticketInclude,
    });

    await tx.ticketActivity.create({
      data: {
        ticketId: created.id,
        organizationId,
        actorId: user.id,
        action: "CREATED",
        details: `Ticket ${ticketNumber} created with priority ${created.priority}`,
      },
    });

    return created;
  });

  // Trigger non-blocking AI triage only when an AI provider key is configured.
  if (isAiConfigured()) {
    analyzeTicket(organizationId, ticket.id, user, { role: "ADMIN" }).catch((err) => {
      console.warn("Background AI ticket analysis skipped:", err.message);
    });
  }

  return ticket;
}

export async function listTickets(organizationId, user, membership, filters) {
  const where = { organizationId };

  // Role-based row-level scoping
  if (membership.role === "CUSTOMER") {
    where.customerId = user.id;
  } else if (membership.role === "AGENT") {
    if (filters.assignedAgentId === "unassigned") {
      where.assignedAgentId = null;
    } else if (filters.assignedAgentId === user.id) {
      where.assignedAgentId = user.id;
    } else if (filters.assignedAgentId) {
      // Agent cannot query another agent's tickets
      throw new HttpError(403, "Agents can only filter by their own or unassigned tickets");
    } else {
      where.OR = [{ assignedAgentId: user.id }, { assignedAgentId: null }];
    }
  } else if (filters.assignedAgentId) {
    where.assignedAgentId = filters.assignedAgentId === "unassigned" ? null : filters.assignedAgentId;
  }

  if (filters.status) where.status = filters.status;
  if (filters.priority) where.priority = filters.priority;
  if (filters.categoryId) where.categoryId = filters.categoryId;

  if (filters.createdFrom || filters.createdTo) {
    where.createdAt = {
      ...(filters.createdFrom && { gte: filters.createdFrom }),
      ...(filters.createdTo && { lte: filters.createdTo }),
    };
  }

  if (filters.search) {
    const searchClause = [
      { ticketNumber: { contains: filters.search, mode: "insensitive" } },
      { subject: { contains: filters.search, mode: "insensitive" } },
    ];
    if (where.OR) {
      where.AND = [{ OR: where.OR }, { OR: searchClause }];
      delete where.OR;
    } else {
      where.OR = searchClause;
    }
  }

  const skip = (filters.page - 1) * filters.limit;

  const [total, tickets] = await Promise.all([
    prisma.ticket.count({ where }),
    prisma.ticket.findMany({
      where,
      include: ticketInclude,
      orderBy: { [filters.sortBy]: filters.sortOrder },
      skip,
      take: filters.limit,
    }),
  ]);

  return {
    tickets,
    pagination: {
      total,
      page: filters.page,
      limit: filters.limit,
      totalPages: Math.max(1, Math.ceil(total / filters.limit)),
    },
  };
}

export async function getTicketById(organizationId, ticketId, user, membership) {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, organizationId },
    include: ticketInclude,
  });

  assertTicketAccess(ticket, user, membership);
  return ticket;
}

export async function updateTicket(organizationId, ticketId, user, membership, updates) {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, organizationId },
    include: { category: { select: { name: true } } },
  });

  assertTicketAccess(ticket, user, membership);

  if (membership.role === "CUSTOMER") {
    if (ticket.status !== "OPEN") {
      throw new HttpError(403, "Customers can only edit tickets while they are OPEN");
    }
    if (updates.categoryId !== undefined) {
      throw new HttpError(403, "Customers cannot change ticket category after creation");
    }
  }

  let nextCategory = null;
  if (updates.categoryId !== undefined) {
    nextCategory = await validateOrgCategory(organizationId, updates.categoryId);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.ticket.update({
      where: { id: ticket.id },
      data: updates,
      include: ticketInclude,
    });

    if (updates.categoryId !== undefined && updates.categoryId !== ticket.categoryId) {
      await tx.ticketActivity.create({
        data: {
          ticketId: ticket.id,
          organizationId,
          actorId: user.id,
          action: "CATEGORY_CHANGED",
          details: `Category changed from ${ticket.category?.name || "None"} to ${nextCategory?.name || "None"}`,
        },
      });
    }

    if (updates.subject !== undefined || updates.description !== undefined) {
      await tx.ticketActivity.create({
        data: {
          ticketId: ticket.id,
          organizationId,
          actorId: user.id,
          action: "UPDATED",
          details: "Ticket details updated",
        },
      });
    }

    return updated;
  });
}

export async function updateTicketStatus(organizationId, ticketId, user, membership, nextStatus) {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, organizationId },
  });

  assertTicketAccess(ticket, user, membership);

  if (ticket.status === nextStatus) {
    throw new HttpError(400, `Ticket is already ${nextStatus}`);
  }

  const allowed = ALLOWED_STATUS_TRANSITIONS[ticket.status] || [];
  if (!allowed.includes(nextStatus)) {
    throw new HttpError(400, `Cannot change ticket status from ${ticket.status} to ${nextStatus}`);
  }

  if (membership.role === "CUSTOMER") {
    const customerAllowed = ticket.status === "RESOLVED" && (nextStatus === "IN_PROGRESS" || nextStatus === "CLOSED");
    if (!customerAllowed) {
      throw new HttpError(403, "Customers can only reopen or close a resolved ticket");
    }
  }

  const resolvedAt =
    nextStatus === "RESOLVED" ? new Date() : nextStatus === "IN_PROGRESS" ? null : ticket.resolvedAt;

  return prisma.$transaction(async (tx) => {
    const updated = await tx.ticket.update({
      where: { id: ticket.id },
      data: { status: nextStatus, resolvedAt },
      include: ticketInclude,
    });

    await tx.ticketActivity.create({
      data: {
        ticketId: ticket.id,
        organizationId,
        actorId: user.id,
        action: "STATUS_CHANGED",
        details: `Status changed from ${ticket.status} to ${nextStatus}`,
      },
    });

    return updated;
  });
}

export async function updateTicketPriority(organizationId, ticketId, user, membership, nextPriority) {
  if (membership.role === "CUSTOMER") {
    throw new HttpError(403, "Only agents and admins can change ticket priority");
  }

  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, organizationId },
  });

  assertTicketAccess(ticket, user, membership);

  if (ticket.priority === nextPriority) {
    throw new HttpError(400, `Ticket priority is already ${nextPriority}`);
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.ticket.update({
      where: { id: ticket.id },
      data: { priority: nextPriority },
      include: ticketInclude,
    });

    await tx.ticketActivity.create({
      data: {
        ticketId: ticket.id,
        organizationId,
        actorId: user.id,
        action: "PRIORITY_CHANGED",
        details: `Priority changed from ${ticket.priority} to ${nextPriority}`,
      },
    });

    return updated;
  });
}

export async function assignTicket(organizationId, ticketId, user, assignedAgentId) {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, organizationId },
    include: { assignedAgent: { select: { name: true } } },
  });

  if (!ticket) {
    throw new HttpError(404, "Ticket not found");
  }

  let agentName = "Unassigned";
  const targetAgentId = assignedAgentId || null;

  if (targetAgentId) {
    const agentMembership = await prisma.membership.findUnique({
      where: {
        userId_organizationId: {
          userId: targetAgentId,
          organizationId,
        },
      },
      include: { user: { select: { name: true } } },
    });

    if (
      !agentMembership ||
      agentMembership.status !== "ACTIVE" ||
      !["AGENT", "ADMIN"].includes(agentMembership.role)
    ) {
      throw new HttpError(400, "Assigned user must be an active agent or admin in this organization");
    }
    agentName = agentMembership.user.name;
  }

  let details = "Ticket unassigned";
  if (targetAgentId) {
    details = ticket.assignedAgent?.name
      ? `Reassigned from ${ticket.assignedAgent.name} to ${agentName}`
      : `Assigned to ${agentName}`;
  } else if (ticket.assignedAgent?.name) {
    details = `Unassigned from ${ticket.assignedAgent.name}`;
  }

  return prisma.$transaction(async (tx) => {
    const updated = await tx.ticket.update({
      where: { id: ticket.id },
      data: { assignedAgentId: targetAgentId },
      include: ticketInclude,
    });

    await tx.ticketActivity.create({
      data: {
        ticketId: ticket.id,
        organizationId,
        actorId: user.id,
        action: "ASSIGNED",
        details,
      },
    });

    return updated;
  });
}

export async function listTicketActivity(organizationId, ticketId, user, membership) {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, organizationId },
    select: { id: true, customerId: true, assignedAgentId: true },
  });

  assertTicketAccess(ticket, user, membership);

  return prisma.ticketActivity.findMany({
    where: { ticketId: ticket.id, organizationId },
    include: { actor: { select: safeUserSelect } },
    orderBy: { createdAt: "desc" },
  });
}

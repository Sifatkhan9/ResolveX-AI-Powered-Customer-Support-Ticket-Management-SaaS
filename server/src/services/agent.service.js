import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";
import { WORKLOAD_THRESHOLDS, getWorkloadLevel } from "../config/workload.js";
import { notifyOrganizationAdmins } from "./notification.service.js";
import { assertCanAddAgent } from "./subscription.service.js";

const safeUserSelect = { id: true, name: true, email: true, createdAt: true };

function emptyWorkload() {
  return {
    totalAssigned: 0,
    open: 0,
    inProgress: 0,
    waitingForCustomer: 0,
    resolved: 0,
    closed: 0,
    active: 0,
    workloadLevel: "LOW",
  };
}

// Aggregates ticket counts by status for one or more agents in an organization.
export async function computeAgentWorkloads(organizationId, agentUserIds) {
  const map = new Map();
  for (const id of agentUserIds) map.set(id, emptyWorkload());

  if (agentUserIds.length === 0) return map;

  const grouped = await prisma.ticket.groupBy({
    by: ["assignedAgentId", "status"],
    where: {
      organizationId,
      assignedAgentId: { in: agentUserIds },
    },
    _count: { _all: true },
  });

  for (const row of grouped) {
    const stats = map.get(row.assignedAgentId);
    if (!stats) continue;
    const count = row._count._all;
    stats.totalAssigned += count;
    if (row.status === "OPEN") stats.open += count;
    else if (row.status === "IN_PROGRESS") stats.inProgress += count;
    else if (row.status === "WAITING_FOR_CUSTOMER") stats.waitingForCustomer += count;
    else if (row.status === "RESOLVED") stats.resolved += count;
    else if (row.status === "CLOSED") stats.closed += count;
  }

  for (const stats of map.values()) {
    stats.active = stats.open + stats.inProgress + stats.waitingForCustomer;
    stats.workloadLevel = getWorkloadLevel(stats.active);
  }

  return map;
}

export async function listOrganizationAgents(organizationId, { search, status } = {}) {
  const where = {
    organizationId,
    role: "AGENT",
    ...(status && ["ACTIVE", "SUSPENDED"].includes(status) ? { status } : {}),
    ...(search
      ? {
          user: {
            OR: [
              { name: { contains: search.trim(), mode: "insensitive" } },
              { email: { contains: search.trim(), mode: "insensitive" } },
            ],
          },
        }
      : {}),
  };

  const [memberships, totalAgents, activeAgents, pendingInvitations] = await Promise.all([
    prisma.membership.findMany({
      where,
      include: { user: { select: safeUserSelect } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.membership.count({ where: { organizationId, role: "AGENT" } }),
    prisma.membership.count({ where: { organizationId, role: "AGENT", status: "ACTIVE" } }),
    prisma.invitation.count({ where: { organizationId, status: "PENDING" } }),
  ]);

  const userIds = memberships.map((m) => m.userId);
  const workloads = await computeAgentWorkloads(organizationId, userIds);

  const agents = memberships.map((m) => ({
    id: m.id,
    userId: m.userId,
    role: m.role,
    status: m.status,
    joinedAt: m.createdAt,
    user: m.user,
    workload: workloads.get(m.userId) || emptyWorkload(),
  }));

  return {
    agents,
    summary: {
      totalAgents,
      activeAgents,
      pendingInvitations,
      highWorkloadAgents: agents.filter((a) => a.workload.workloadLevel === "HIGH").length,
      thresholds: WORKLOAD_THRESHOLDS,
    },
  };
}

async function findOrgAgentMembership(organizationId, agentId) {
  // Accept either Membership.id or User.id for convenience, always scoped to organizationId.
  const membership = await prisma.membership.findFirst({
    where: {
      organizationId,
      role: "AGENT",
      OR: [{ id: agentId }, { userId: agentId }],
    },
    include: { user: { select: safeUserSelect } },
  });

  if (!membership) {
    throw new HttpError(404, "Agent not found in this organization");
  }
  return membership;
}

export async function getAgentDetails(organizationId, agentId) {
  const membership = await findOrgAgentMembership(organizationId, agentId);
  const [workloads, assignedTickets] = await Promise.all([
    computeAgentWorkloads(organizationId, [membership.userId]),
    prisma.ticket.findMany({
      where: { organizationId, assignedAgentId: membership.userId },
      select: {
        id: true,
        ticketNumber: true,
        subject: true,
        status: true,
        priority: true,
        createdAt: true,
        updatedAt: true,
      },
      orderBy: { updatedAt: "desc" },
      take: 15,
    }),
  ]);

  return {
    id: membership.id,
    userId: membership.userId,
    role: membership.role,
    status: membership.status,
    joinedAt: membership.createdAt,
    user: membership.user,
    workload: workloads.get(membership.userId) || emptyWorkload(),
    assignedTickets,
  };
}

export async function updateAgentStatus(organizationId, agentId, status) {
  if (!["ACTIVE", "SUSPENDED"].includes(status)) {
    throw new HttpError(400, "Status must be ACTIVE or SUSPENDED");
  }

  const membership = await findOrgAgentMembership(organizationId, agentId);

  if (status === "ACTIVE" && membership.status !== "ACTIVE") {
    await assertCanAddAgent(organizationId);
  }

  const updated = await prisma.membership.update({
    where: { id: membership.id },
    data: { status },
    include: { user: { select: safeUserSelect } },
  });

  if (status === "SUSPENDED") {
    await notifyOrganizationAdmins(organizationId, {
      type: "AGENT_DEACTIVATED",
      title: `Agent ${updated.user.name} deactivated`,
      message: `${updated.user.name} (${updated.user.email}) has been suspended.`,
      dedupeKey: `agent-suspended:${updated.id}`,
    }).catch(() => {});
  }

  return updated;
}

export async function removeAgent(organizationId, agentId) {
  const membership = await findOrgAgentMembership(organizationId, agentId);

  // Remove agent membership and unassign their open/active tickets in this organization.
  await prisma.$transaction([
    prisma.ticket.updateMany({
      where: {
        organizationId,
        assignedAgentId: membership.userId,
        status: { in: ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER"] },
      },
      data: { assignedAgentId: null },
    }),
    prisma.membership.delete({ where: { id: membership.id } }),
  ]);
}

export async function getMyAgentWorkload(organizationId, userId) {
  const workloads = await computeAgentWorkloads(organizationId, [userId]);
  return {
    ...(workloads.get(userId) || emptyWorkload()),
    thresholds: WORKLOAD_THRESHOLDS,
  };
}

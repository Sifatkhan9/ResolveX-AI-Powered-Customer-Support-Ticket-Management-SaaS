import { Prisma } from "@prisma/client";
import prisma from "../lib/prisma.js";

/*
  Builds a Prisma `where` object AND matching parameterized SQL fragment
  strictly scoped to the authenticated user's organization and role.
  - ADMIN: entire organization (optional assignedAgentId filter)
  - AGENT: own assigned tickets in organization
  - CUSTOMER: own submitted tickets in organization
*/
function buildScope(organizationId, user, membership, filters) {
  const where = { organizationId };
  const sqlParts = [Prisma.sql`t."organizationId" = ${organizationId}`];

  if (membership.role === "CUSTOMER") {
    where.customerId = user.id;
    sqlParts.push(Prisma.sql`t."customerId" = ${user.id}`);
  } else if (membership.role === "AGENT") {
    where.assignedAgentId = user.id;
    sqlParts.push(Prisma.sql`t."assignedAgentId" = ${user.id}`);
  } else if (filters.assignedAgentId) {
    where.assignedAgentId = filters.assignedAgentId;
    sqlParts.push(Prisma.sql`t."assignedAgentId" = ${filters.assignedAgentId}`);
  }

  if (filters.dateFrom || filters.dateTo) {
    where.createdAt = {
      ...(filters.dateFrom && { gte: filters.dateFrom }),
      ...(filters.dateTo && { lte: filters.dateTo }),
    };
    if (filters.dateFrom) sqlParts.push(Prisma.sql`t."createdAt" >= ${filters.dateFrom}`);
    if (filters.dateTo) sqlParts.push(Prisma.sql`t."createdAt" <= ${filters.dateTo}`);
  }

  if (filters.status) {
    where.status = filters.status;
    sqlParts.push(Prisma.sql`t."status" = ${filters.status}::"TicketStatus"`);
  }
  if (filters.priority) {
    where.priority = filters.priority;
    sqlParts.push(Prisma.sql`t."priority" = ${filters.priority}::"TicketPriority"`);
  }
  if (filters.categoryId) {
    where.categoryId = filters.categoryId;
    sqlParts.push(Prisma.sql`t."categoryId" = ${filters.categoryId}`);
  }

  const sqlWhere = Prisma.join(sqlParts, " AND ");
  return { where, sqlWhere };
}

function roundOne(val) {
  if (val === null || val === undefined || !Number.isFinite(Number(val))) return null;
  return Math.round(Number(val) * 10) / 10;
}

/*
  Metric definitions:
  - resolutionRate: (RESOLVED + CLOSED) / total * 100
  - avgFirstResponseMinutes: average minutes between Ticket.createdAt and the earliest
    non-internal TicketMessage from a non-customer sender (null if no replies exist)
  - avgResolutionMinutes: average minutes between Ticket.createdAt and Ticket.resolvedAt
    for resolved tickets only (null if no resolved tickets exist)
*/
export async function getAnalyticsOverview(organizationId, user, membership, filters) {
  const { where, sqlWhere } = buildScope(organizationId, user, membership, filters);

  const [statusGroups, timingRows] = await Promise.all([
    prisma.ticket.groupBy({
      by: ["status"],
      where,
      _count: { _all: true },
    }),
    prisma.$queryRaw`
      SELECT
        AVG(
          CASE WHEN t."resolvedAt" IS NOT NULL
            THEN EXTRACT(EPOCH FROM (t."resolvedAt" - t."createdAt")) / 60.0
          END
        ) AS "avgResolutionMinutes",
        AVG(
          CASE WHEN fr."firstReplyAt" IS NOT NULL
            THEN EXTRACT(EPOCH FROM (fr."firstReplyAt" - t."createdAt")) / 60.0
          END
        ) AS "avgFirstResponseMinutes"
      FROM "Ticket" t
      LEFT JOIN (
        SELECT m."ticketId", MIN(m."createdAt") AS "firstReplyAt"
        FROM "TicketMessage" m
        INNER JOIN "Ticket" tk ON tk."id" = m."ticketId"
        WHERE m."organizationId" = ${organizationId}
          AND m."isInternal" = false
          AND m."senderId" <> tk."customerId"
        GROUP BY m."ticketId"
      ) fr ON fr."ticketId" = t."id"
      WHERE ${sqlWhere}
    `,
  ]);

  const counts = {
    OPEN: 0,
    IN_PROGRESS: 0,
    WAITING_FOR_CUSTOMER: 0,
    RESOLVED: 0,
    CLOSED: 0,
  };
  let total = 0;
  for (const row of statusGroups) {
    counts[row.status] = row._count._all;
    total += row._count._all;
  }

  const completed = counts.RESOLVED + counts.CLOSED;
  const resolutionRate = total > 0 ? Math.round((completed / total) * 1000) / 10 : 0;
  const timing = timingRows[0] || {};

  return {
    total,
    open: counts.OPEN,
    inProgress: counts.IN_PROGRESS,
    waitingForCustomer: counts.WAITING_FOR_CUSTOMER,
    resolved: counts.RESOLVED,
    closed: counts.CLOSED,
    resolutionRate,
    avgFirstResponseMinutes: roundOne(timing.avgFirstResponseMinutes),
    avgResolutionMinutes: roundOne(timing.avgResolutionMinutes),
  };
}

export async function getTicketsOverTime(organizationId, user, membership, filters) {
  const { sqlWhere } = buildScope(organizationId, user, membership, filters);

  const rows = await prisma.$queryRaw`
    SELECT
      TO_CHAR(DATE_TRUNC('day', t."createdAt"), 'YYYY-MM-DD') AS "date",
      COUNT(*)::int AS "created",
      COUNT(*) FILTER (WHERE t."status" IN ('RESOLVED', 'CLOSED'))::int AS "resolved"
    FROM "Ticket" t
    WHERE ${sqlWhere}
    GROUP BY DATE_TRUNC('day', t."createdAt")
    ORDER BY DATE_TRUNC('day', t."createdAt") ASC
  `;

  return rows;
}

export async function getTicketsByStatus(organizationId, user, membership, filters) {
  const { where } = buildScope(organizationId, user, membership, filters);
  const grouped = await prisma.ticket.groupBy({
    by: ["status"],
    where,
    _count: { _all: true },
  });

  return grouped.map((row) => ({ status: row.status, count: row._count._all }));
}

export async function getTicketsByPriority(organizationId, user, membership, filters) {
  const { where } = buildScope(organizationId, user, membership, filters);
  const grouped = await prisma.ticket.groupBy({
    by: ["priority"],
    where,
    _count: { _all: true },
  });

  return grouped.map((row) => ({ priority: row.priority, count: row._count._all }));
}

export async function getTicketsByCategory(organizationId, user, membership, filters) {
  const { where } = buildScope(organizationId, user, membership, filters);
  const [grouped, categories] = await Promise.all([
    prisma.ticket.groupBy({
      by: ["categoryId"],
      where,
      _count: { _all: true },
    }),
    prisma.ticketCategory.findMany({
      where: { organizationId },
      select: { id: true, name: true },
    }),
  ]);

  const catMap = new Map(categories.map((c) => [c.id, c.name]));

  return grouped
    .map((row) => ({
      categoryId: row.categoryId,
      categoryName: row.categoryId ? catMap.get(row.categoryId) || "Unknown" : "Uncategorized",
      count: row._count._all,
    }))
    .sort((a, b) => b.count - a.count);
}

export async function getAgentPerformance(organizationId, user, membership, filters) {
  const { sqlWhere } = buildScope(organizationId, user, membership, filters);

  // Agents see only their own row; Admins see all agents/admins with assigned tickets in org.
  const rows = await prisma.$queryRaw`
    SELECT
      u."id" AS "agentId",
      u."name" AS "agentName",
      u."email" AS "agentEmail",
      COUNT(t."id")::int AS "assigned",
      COUNT(t."id") FILTER (WHERE t."status" = 'OPEN')::int AS "open",
      COUNT(t."id") FILTER (WHERE t."status" = 'IN_PROGRESS')::int AS "inProgress",
      COUNT(t."id") FILTER (WHERE t."status" IN ('RESOLVED', 'CLOSED'))::int AS "resolved",
      AVG(
        CASE WHEN t."resolvedAt" IS NOT NULL
          THEN EXTRACT(EPOCH FROM (t."resolvedAt" - t."createdAt")) / 60.0
        END
      ) AS "avgResolutionMinutes",
      AVG(
        CASE WHEN fr."firstReplyAt" IS NOT NULL
          THEN EXTRACT(EPOCH FROM (fr."firstReplyAt" - t."createdAt")) / 60.0
        END
      ) AS "avgFirstResponseMinutes"
    FROM "Ticket" t
    INNER JOIN "User" u ON u."id" = t."assignedAgentId"
    LEFT JOIN (
      SELECT m."ticketId", MIN(m."createdAt") AS "firstReplyAt"
      FROM "TicketMessage" m
      INNER JOIN "Ticket" tk ON tk."id" = m."ticketId"
      WHERE m."organizationId" = ${organizationId}
        AND m."isInternal" = false
        AND m."senderId" <> tk."customerId"
      GROUP BY m."ticketId"
    ) fr ON fr."ticketId" = t."id"
    WHERE ${sqlWhere}
      AND t."assignedAgentId" IS NOT NULL
    GROUP BY u."id", u."name", u."email"
    ORDER BY "assigned" DESC
  `;

  return rows.map((r) => ({
    ...r,
    avgResolutionMinutes: roundOne(r.avgResolutionMinutes),
    avgFirstResponseMinutes: roundOne(r.avgFirstResponseMinutes),
  }));
}

export async function getResolutionTimes(organizationId, user, membership, filters) {
  const { sqlWhere } = buildScope(organizationId, user, membership, filters);

  const byPriority = await prisma.$queryRaw`
    SELECT
      t."priority" AS "priority",
      COUNT(*)::int AS "resolvedCount",
      AVG(EXTRACT(EPOCH FROM (t."resolvedAt" - t."createdAt")) / 60.0) AS "avgResolutionMinutes"
    FROM "Ticket" t
    WHERE ${sqlWhere}
      AND t."resolvedAt" IS NOT NULL
    GROUP BY t."priority"
  `;

  return byPriority.map((r) => ({
    priority: r.priority,
    resolvedCount: r.resolvedCount,
    avgResolutionMinutes: roundOne(r.avgResolutionMinutes),
  }));
}

function escapeCsvCell(value) {
  const str = String(value ?? "");
  // Prevent CSV formula injection in spreadsheet apps.
  const safe = /^[=+\-@]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

export async function exportAnalyticsCsv(organizationId, user, membership, filters) {
  const [overview, agents] = await Promise.all([
    getAnalyticsOverview(organizationId, user, membership, filters),
    getAgentPerformance(organizationId, user, membership, filters),
  ]);

  const lines = [
    ["Metric", "Value"].map(escapeCsvCell).join(","),
    ["Total Tickets", overview.total].map(escapeCsvCell).join(","),
    ["Open", overview.open].map(escapeCsvCell).join(","),
    ["In Progress", overview.inProgress].map(escapeCsvCell).join(","),
    ["Waiting for Customer", overview.waitingForCustomer].map(escapeCsvCell).join(","),
    ["Resolved", overview.resolved].map(escapeCsvCell).join(","),
    ["Closed", overview.closed].map(escapeCsvCell).join(","),
    ["Resolution Rate (%)", overview.resolutionRate].map(escapeCsvCell).join(","),
    ["Avg First Response (min)", overview.avgFirstResponseMinutes ?? "N/A"].map(escapeCsvCell).join(","),
    ["Avg Resolution Time (min)", overview.avgResolutionMinutes ?? "N/A"].map(escapeCsvCell).join(","),
    "",
    ["Agent", "Email", "Assigned", "Open", "In Progress", "Resolved", "Avg First Response (min)", "Avg Resolution (min)"]
      .map(escapeCsvCell)
      .join(","),
    ...agents.map((a) =>
      [
        a.agentName,
        a.agentEmail,
        a.assigned,
        a.open,
        a.inProgress,
        a.resolved,
        a.avgFirstResponseMinutes ?? "N/A",
        a.avgResolutionMinutes ?? "N/A",
      ]
        .map(escapeCsvCell)
        .join(",")
    ),
  ];

  return lines.join("\n");
}

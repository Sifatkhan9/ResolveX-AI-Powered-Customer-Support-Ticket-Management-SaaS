import HttpError from "./httpError.js";
import { VALID_PRIORITIES, VALID_STATUSES } from "./ticketValidators.js";

const VALID_RANGES = ["today", "7d", "30d", "90d", "all", "custom"];

export function validateAnalyticsQuery(query, membership, userId) {
  const range = query.range || "30d";
  if (!VALID_RANGES.includes(range)) {
    throw new HttpError(400, "Invalid range. Use today, 7d, 30d, 90d, all, or custom.");
  }

  let dateFrom = null;
  let dateTo = null;
  const now = new Date();

  if (range === "today") {
    dateFrom = new Date(now);
    dateFrom.setHours(0, 0, 0, 0);
    dateTo = now;
  } else if (range === "7d") {
    dateFrom = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    dateTo = now;
  } else if (range === "30d") {
    dateFrom = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
    dateTo = now;
  } else if (range === "90d") {
    dateFrom = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
    dateTo = now;
  } else if (range === "custom") {
    if (!query.from || !query.to) {
      throw new HttpError(400, "Custom date range requires both 'from' and 'to' parameters");
    }
    dateFrom = new Date(query.from);
    dateTo = new Date(query.to);
    if (Number.isNaN(dateFrom.getTime()) || Number.isNaN(dateTo.getTime())) {
      throw new HttpError(400, "Invalid custom date format");
    }
    // Include the full end date when a YYYY-MM-DD string is passed.
    if (/^\d{4}-\d{2}-\d{2}$/.test(query.to)) {
      dateTo.setUTCHours(23, 59, 59, 999);
    }
    if (dateFrom > dateTo) {
      throw new HttpError(400, "'from' date must be before or equal to 'to' date");
    }
  }

  const status = query.status || undefined;
  if (status && !VALID_STATUSES.includes(status)) {
    throw new HttpError(400, "Invalid status filter");
  }

  const priority = query.priority || undefined;
  if (priority && !VALID_PRIORITIES.includes(priority)) {
    throw new HttpError(400, "Invalid priority filter");
  }

  let assignedAgentId = query.assignedAgentId || undefined;
  if (assignedAgentId && membership.role !== "ADMIN" && assignedAgentId !== userId) {
    throw new HttpError(403, "Only admins can filter analytics by another agent");
  }

  return {
    range,
    dateFrom,
    dateTo,
    status,
    priority,
    categoryId: query.categoryId || undefined,
    assignedAgentId,
  };
}

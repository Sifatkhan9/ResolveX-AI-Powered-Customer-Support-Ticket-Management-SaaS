import HttpError from "./httpError.js";

export const VALID_PRIORITIES = ["LOW", "MEDIUM", "HIGH", "CRITICAL"];
export const VALID_STATUSES = ["OPEN", "IN_PROGRESS", "WAITING_FOR_CUSTOMER", "RESOLVED", "CLOSED"];

// Controlled ticket lifecycle transitions
export const ALLOWED_STATUS_TRANSITIONS = {
  OPEN: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
  IN_PROGRESS: ["WAITING_FOR_CUSTOMER", "RESOLVED", "CLOSED"],
  WAITING_FOR_CUSTOMER: ["IN_PROGRESS", "RESOLVED", "CLOSED"],
  RESOLVED: ["CLOSED", "IN_PROGRESS"], // allows reopening resolved ticket
  CLOSED: ["IN_PROGRESS"], // allows admin/agent reopening if needed
};

export function validateCategoryInput({ name, description }, isUpdate = false) {
  const errors = {};
  const data = {};

  if (!isUpdate || name !== undefined) {
    const trimmed = typeof name === "string" ? name.trim() : "";
    if (trimmed.length < 2 || trimmed.length > 60) {
      errors.name = "Category name must be between 2 and 60 characters";
    } else {
      data.name = trimmed;
    }
  }

  if (description !== undefined) {
    const text = String(description || "").trim();
    if (text.length > 250) {
      errors.description = "Description must be at most 250 characters";
    } else {
      data.description = text || null;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }
  if (isUpdate && Object.keys(data).length === 0) {
    throw new HttpError(400, "Provide a name or description to update");
  }

  return data;
}

export function validateCreateTicketInput({ subject, description, categoryId, priority }) {
  const errors = {};
  const trimmedSubject = typeof subject === "string" ? subject.trim() : "";
  const trimmedDesc = typeof description === "string" ? description.trim() : "";

  if (trimmedSubject.length < 3 || trimmedSubject.length > 160) {
    errors.subject = "Subject must be between 3 and 160 characters";
  }
  if (trimmedDesc.length < 10 || trimmedDesc.length > 5000) {
    errors.description = "Description must be between 10 and 5000 characters";
  }

  const resolvedPriority = priority || "MEDIUM";
  if (!VALID_PRIORITIES.includes(resolvedPriority)) {
    errors.priority = "Priority must be LOW, MEDIUM, HIGH, or CRITICAL";
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }

  return {
    subject: trimmedSubject,
    description: trimmedDesc,
    categoryId: categoryId || null,
    priority: resolvedPriority,
  };
}

export function validateUpdateTicketInput({ subject, description, categoryId }) {
  const errors = {};
  const data = {};

  if (subject !== undefined) {
    const trimmed = typeof subject === "string" ? subject.trim() : "";
    if (trimmed.length < 3 || trimmed.length > 160) {
      errors.subject = "Subject must be between 3 and 160 characters";
    } else {
      data.subject = trimmed;
    }
  }

  if (description !== undefined) {
    const trimmed = typeof description === "string" ? description.trim() : "";
    if (trimmed.length < 10 || trimmed.length > 5000) {
      errors.description = "Description must be between 10 and 5000 characters";
    } else {
      data.description = trimmed;
    }
  }

  if (categoryId !== undefined) {
    data.categoryId = categoryId || null;
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }
  if (Object.keys(data).length === 0) {
    throw new HttpError(400, "Provide at least one field to update");
  }

  return data;
}

export function validateStatusInput({ status }) {
  if (!VALID_STATUSES.includes(status)) {
    throw new HttpError(400, "Invalid ticket status");
  }
  return status;
}

export function validatePriorityInput({ priority }) {
  if (!VALID_PRIORITIES.includes(priority)) {
    throw new HttpError(400, "Invalid ticket priority");
  }
  return priority;
}

export function validateTicketQuery(query) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 10));

  const status = query.status || undefined;
  if (status && !VALID_STATUSES.includes(status)) {
    throw new HttpError(400, "Invalid status filter");
  }

  const priority = query.priority || undefined;
  if (priority && !VALID_PRIORITIES.includes(priority)) {
    throw new HttpError(400, "Invalid priority filter");
  }

  const sortOrder = query.sortOrder === "asc" ? "asc" : "desc";
  const allowedSortBy = ["createdAt", "updatedAt", "priority", "status"];
  const sortBy = allowedSortBy.includes(query.sortBy) ? query.sortBy : "createdAt";

  let createdFrom;
  if (query.createdFrom) {
    createdFrom = new Date(query.createdFrom);
    if (Number.isNaN(createdFrom.getTime())) throw new HttpError(400, "Invalid createdFrom date");
  }

  let createdTo;
  if (query.createdTo) {
    createdTo = new Date(query.createdTo);
    if (Number.isNaN(createdTo.getTime())) throw new HttpError(400, "Invalid createdTo date");
  }

  return {
    page,
    limit,
    search: typeof query.search === "string" ? query.search.trim() : "",
    status,
    priority,
    categoryId: query.categoryId || undefined,
    assignedAgentId: query.assignedAgentId || undefined,
    createdFrom,
    createdTo,
    sortBy,
    sortOrder,
  };
}

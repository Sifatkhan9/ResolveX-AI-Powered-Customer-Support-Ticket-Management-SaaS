import HttpError from "./httpError.js";
import { normalizeEmail } from "./validators.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const SLUG_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const VALID_ROLES = ["ADMIN", "AGENT", "CUSTOMER"];
const VALID_STATUSES = ["ACTIVE", "SUSPENDED"];

export function toSlug(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

function isValidUrl(value) {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export function validateCreateOrgInput({ name, slug, description, contactEmail, logoUrl }) {
  const errors = {};
  const trimmedName = typeof name === "string" ? name.trim() : "";

  if (trimmedName.length < 2 || trimmedName.length > 100) {
    errors.name = "Organization name must be between 2 and 100 characters";
  }

  const resolvedSlug = slug ? toSlug(slug) : toSlug(trimmedName);
  if (!resolvedSlug || resolvedSlug.length < 2 || !SLUG_PATTERN.test(resolvedSlug)) {
    errors.slug = "Slug must contain lowercase letters, numbers, or hyphens";
  }

  if (description && String(description).trim().length > 500) {
    errors.description = "Description must be at most 500 characters";
  }

  if (contactEmail && !EMAIL_PATTERN.test(normalizeEmail(contactEmail))) {
    errors.contactEmail = "Please enter a valid contact email";
  }

  if (logoUrl && !isValidUrl(String(logoUrl).trim())) {
    errors.logoUrl = "Logo URL must start with http:// or https://";
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }

  return {
    name: trimmedName,
    slug: resolvedSlug,
    description: description ? String(description).trim() : null,
    contactEmail: contactEmail ? normalizeEmail(contactEmail) : null,
    logoUrl: logoUrl ? String(logoUrl).trim() : null,
  };
}

export function validateUpdateOrgInput({ name, slug, description, contactEmail, logoUrl }) {
  const errors = {};
  const data = {};

  if (name !== undefined) {
    const trimmedName = typeof name === "string" ? name.trim() : "";
    if (trimmedName.length < 2 || trimmedName.length > 100) {
      errors.name = "Organization name must be between 2 and 100 characters";
    } else {
      data.name = trimmedName;
    }
  }

  if (slug !== undefined) {
    const cleanedSlug = toSlug(slug);
    if (!cleanedSlug || cleanedSlug.length < 2 || !SLUG_PATTERN.test(cleanedSlug)) {
      errors.slug = "Slug must contain lowercase letters, numbers, or hyphens";
    } else {
      data.slug = cleanedSlug;
    }
  }

  if (description !== undefined) {
    const text = String(description || "").trim();
    if (text.length > 500) {
      errors.description = "Description must be at most 500 characters";
    } else {
      data.description = text || null;
    }
  }

  if (contactEmail !== undefined) {
    const email = normalizeEmail(contactEmail);
    if (email && !EMAIL_PATTERN.test(email)) {
      errors.contactEmail = "Please enter a valid contact email";
    } else {
      data.contactEmail = email || null;
    }
  }

  if (logoUrl !== undefined) {
    const url = String(logoUrl || "").trim();
    if (url && !isValidUrl(url)) {
      errors.logoUrl = "Logo URL must start with http:// or https://";
    } else {
      data.logoUrl = url || null;
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }

  return data;
}

export function validateMemberUpdateInput({ role, status }) {
  const errors = {};
  const data = {};

  if (role !== undefined) {
    if (!VALID_ROLES.includes(role)) {
      errors.role = "Role must be ADMIN, AGENT, or CUSTOMER";
    } else {
      data.role = role;
    }
  }

  if (status !== undefined) {
    if (!VALID_STATUSES.includes(status)) {
      errors.status = "Status must be ACTIVE or SUSPENDED";
    } else {
      data.status = status;
    }
  }

  if (Object.keys(data).length === 0 && Object.keys(errors).length === 0) {
    throw new HttpError(400, "Provide a role or status to update");
  }
  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }

  return data;
}

export function validateInvitationInput({ email, role }) {
  const errors = {};
  const normalized = normalizeEmail(email);

  if (!EMAIL_PATTERN.test(normalized)) {
    errors.email = "Please enter a valid email address";
  }

  const targetRole = role || "AGENT";
  if (!VALID_ROLES.includes(targetRole)) {
    errors.role = "Role must be ADMIN, AGENT, or CUSTOMER";
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }

  return { email: normalized, role: targetRole };
}

import HttpError from "./httpError.js";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(email) {
  return typeof email === "string" ? email.trim().toLowerCase() : "";
}

function validatePassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    return "Password must be at least 8 characters";
  }
  // bcrypt only uses the first 72 bytes, so longer passwords give a false sense of security.
  if (Buffer.byteLength(password) > 72) {
    return "Password must be at most 72 characters";
  }
  if (!/[a-zA-Z]/.test(password) || !/[0-9]/.test(password)) {
    return "Password must contain at least one letter and one number";
  }
  return null;
}

// Collects every problem at once so the form can show all errors together.
export function validateRegisterInput({ name, email, password }) {
  const errors = {};
  const trimmedName = typeof name === "string" ? name.trim() : "";

  if (trimmedName.length < 2 || trimmedName.length > 100) {
    errors.name = "Name must be between 2 and 100 characters";
  }
  if (!EMAIL_PATTERN.test(normalizeEmail(email)) || normalizeEmail(email).length > 254) {
    errors.email = "Please enter a valid email address";
  }
  const passwordError = validatePassword(password);
  if (passwordError) errors.password = passwordError;

  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }

  return { name: trimmedName, email: normalizeEmail(email), password };
}

export function validateLoginInput({ email, password }) {
  const errors = {};

  if (!EMAIL_PATTERN.test(normalizeEmail(email))) {
    errors.email = "Please enter a valid email address";
  }
  if (typeof password !== "string" || password.length === 0) {
    errors.password = "Password is required";
  }

  if (Object.keys(errors).length > 0) {
    throw new HttpError(400, "Please fix the highlighted fields", errors);
  }

  return { email: normalizeEmail(email), password };
}

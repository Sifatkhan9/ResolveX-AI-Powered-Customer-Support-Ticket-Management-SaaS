import HttpError from "../utils/httpError.js";

const SAFE_METHODS = ["GET", "HEAD", "OPTIONS"];

/*
  CSRF protection for cookie-based auth.
  Browsers attach cookies automatically, so a malicious site could try to submit
  a form to our API. Our frontend sends a custom header on every request.
  Another website cannot add custom headers to a cross-site request unless our
  CORS policy allows its origin, which it does not.
*/
export function requireCsrfHeader(req, res, next) {
  if (SAFE_METHODS.includes(req.method)) return next();
  // Payment webhooks are server-to-server and authenticated by HMAC-SHA256 signature.
  if (req.originalUrl === "/api/subscriptions/webhook") return next();

  if (req.get("X-Requested-With") !== "XMLHttpRequest") {
    throw new HttpError(403, "Missing or invalid CSRF header");
  }
  next();
}

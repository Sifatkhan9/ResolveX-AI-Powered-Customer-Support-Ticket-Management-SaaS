import rateLimit from "express-rate-limit";

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

const commonOptions = {
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many attempts. Please try again later." },
};

// Slows down password guessing: 10 failed logins per 15 minutes per IP.
// Successful logins don't count against the limit.
export const loginLimiter = rateLimit({
  ...commonOptions,
  windowMs: FIFTEEN_MINUTES,
  limit: 10,
  skipSuccessfulRequests: true,
});

// Stops mass account creation: 10 sign-ups per hour per IP.
export const registerLimiter = rateLimit({
  ...commonOptions,
  windowMs: ONE_HOUR,
  limit: 10,
});

// Protects AI endpoints from accidental bursts or abuse: 30 requests / 15 min per IP.
export const aiLimiter = rateLimit({
  ...commonOptions,
  windowMs: FIFTEEN_MINUTES,
  limit: 30,
});

import prisma from "../lib/prisma.js";
import { verifyAccessToken } from "../lib/jwt.js";
import HttpError from "../utils/httpError.js";
import { publicUserFields } from "../services/auth.service.js";

export const AUTH_COOKIE_NAME = "resolvex_token";

/*
  requireAuth: protects a route so only logged-in users can reach it.
  1. Read the JWT from the HTTP-only cookie.
  2. Verify its signature and expiry.
  3. Load the user from the database (fresh role, active status, token version).
  4. Attach the user to req.user for the next handlers.
*/
export async function requireAuth(req, res, next) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];
  if (!token) {
    throw new HttpError(401, "Please log in to continue");
  }

  let payload;
  try {
    payload = verifyAccessToken(token);
  } catch (error) {
    const message =
      error.name === "TokenExpiredError"
        ? "Your session has expired. Please log in again"
        : "Invalid session. Please log in again";
    throw new HttpError(401, message);
  }

  const user = await prisma.user.findUnique({
    where: { id: payload.sub },
    select: { ...publicUserFields, isActive: true, tokenVersion: true },
  });

  // tokenVersion changes on logout, so old tokens stop working immediately.
  if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) {
    throw new HttpError(401, "Invalid session. Please log in again");
  }

  req.user = user;
  next();
}

/*
  requireRole: use after requireAuth.
  Example: router.get("/", requireAuth, requireRole("ADMIN"), handler)
  The role comes from the database (req.user), never from the request body.
*/
export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!allowedRoles.includes(req.user?.role)) {
      throw new HttpError(403, "You do not have permission to perform this action");
    }
    next();
  };
}

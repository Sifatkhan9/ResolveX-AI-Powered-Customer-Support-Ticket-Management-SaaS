import env from "../config/env.js";
import { createAccessToken, verifyAccessToken } from "../lib/jwt.js";
import { AUTH_COOKIE_NAME } from "../middleware/auth.js";
import { ORG_COOKIE_NAME } from "../middleware/orgAuth.js";
import { validateRegisterInput, validateLoginInput } from "../utils/validators.js";
import { registerCustomer, loginUser, invalidateUserTokens } from "../services/auth.service.js";

const cookieOptions = {
  httpOnly: true, // JavaScript in the browser cannot read it (protects against XSS token theft)
  secure: env.isProduction, // HTTPS only in production
  sameSite: env.cookieSameSite,
  path: "/",
};

function sendAuthCookie(res, user) {
  const token = createAccessToken(user);
  const { exp } = verifyAccessToken(token);
  // Cookie lives exactly as long as the token inside it.
  res.cookie(AUTH_COOKIE_NAME, token, { ...cookieOptions, maxAge: exp * 1000 - Date.now() });
}

// Removes internal fields before sending the user to the client.
function toPublicUser({ id, name, email, role, createdAt }) {
  return { id, name, email, role, createdAt };
}

export async function register(req, res) {
  const input = validateRegisterInput(req.body ?? {});
  const user = await registerCustomer(input);

  sendAuthCookie(res, user);
  res.status(201).json({ user: toPublicUser(user) });
}

export async function login(req, res) {
  const input = validateLoginInput(req.body ?? {});
  const user = await loginUser(input);

  sendAuthCookie(res, user);
  res.json({ user: toPublicUser(user) });
}

export async function logout(req, res) {
  const token = req.cookies?.[AUTH_COOKIE_NAME];

  // If the token is still valid, revoke it on the server too.
  // An invalid or expired token is already useless, so we just clear the cookie.
  if (token) {
    try {
      const payload = verifyAccessToken(token);
      await invalidateUserTokens(payload.sub);
    } catch (error) {
      console.warn("Logout with an invalid or expired token:", error.name);
    }
  }

  res.clearCookie(AUTH_COOKIE_NAME, cookieOptions);
  res.clearCookie(ORG_COOKIE_NAME, cookieOptions);
  res.json({ message: "Logged out successfully" });
}

export function getCurrentUser(req, res) {
  res.json({ user: toPublicUser(req.user) });
}

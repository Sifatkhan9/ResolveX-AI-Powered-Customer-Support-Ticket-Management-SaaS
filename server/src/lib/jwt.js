import jwt from "jsonwebtoken";
import env from "../config/env.js";

// The token only stores the user id and a version number.
// Role and organization are always re-read from the database,
// so a tampered or outdated token can never grant extra permissions.
export function createAccessToken(user) {
  return jwt.sign({ sub: user.id, tokenVersion: user.tokenVersion }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
    algorithm: "HS256",
  });
}

// Throws if the token is invalid, tampered with, or expired.
export function verifyAccessToken(token) {
  return jwt.verify(token, env.jwtSecret, { algorithms: ["HS256"] });
}

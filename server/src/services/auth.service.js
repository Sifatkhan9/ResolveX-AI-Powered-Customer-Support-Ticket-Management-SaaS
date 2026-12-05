import bcrypt from "bcrypt";
import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";

const SALT_ROUNDS = 12;

// Fields that are safe to send to the frontend. passwordHash is never included.
export const publicUserFields = {
  id: true,
  name: true,
  email: true,
  role: true,
  createdAt: true,
};

// Used when the email doesn't exist, so a failed login takes the same time
// either way. Otherwise attackers could detect which emails are registered.
const dummyPasswordHash = bcrypt.hashSync("timing-attack-protection", SALT_ROUNDS);

export async function registerCustomer({ name, email, password }) {
  const existingUser = await prisma.user.findUnique({ where: { email } });
  if (existingUser) {
    throw new HttpError(409, "An account with this email already exists");
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  // Role is set here on the server. Public sign-up can only ever create customers.
  return prisma.user.create({
    data: { name, email, passwordHash, role: "CUSTOMER" },
    select: { ...publicUserFields, tokenVersion: true },
  });
}

export async function loginUser({ email, password }) {
  const user = await prisma.user.findUnique({ where: { email } });

  const isPasswordCorrect = await bcrypt.compare(password, user?.passwordHash ?? dummyPasswordHash);

  // Same message for "no such email" and "wrong password" on purpose.
  if (!user || !isPasswordCorrect) {
    throw new HttpError(401, "Invalid email or password");
  }
  if (!user.isActive) {
    throw new HttpError(403, "This account has been deactivated");
  }

  const { passwordHash, ...safeUser } = user;
  return safeUser;
}

// Bumping the version makes every token issued before now invalid.
export async function invalidateUserTokens(userId) {
  await prisma.user.update({
    where: { id: userId },
    data: { tokenVersion: { increment: 1 } },
  });
}

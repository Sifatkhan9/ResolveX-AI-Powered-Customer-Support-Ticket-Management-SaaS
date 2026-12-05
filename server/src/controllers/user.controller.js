import prisma from "../lib/prisma.js";
import { publicUserFields } from "../services/auth.service.js";

// ADMIN only. Will be limited to the admin's own organization in Phase 3.
export async function listUsers(req, res) {
  const users = await prisma.user.findMany({
    select: publicUserFields,
    orderBy: { createdAt: "desc" },
    take: 50,
  });

  res.json({ users });
}

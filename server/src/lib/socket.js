import { Server } from "socket.io";
import env from "../config/env.js";
import prisma from "./prisma.js";
import { verifyAccessToken } from "./jwt.js";
import { AUTH_COOKIE_NAME } from "../middleware/auth.js";
import { ORG_COOKIE_NAME } from "../middleware/orgAuth.js";
import { assertTicketAccess } from "../services/ticket.service.js";

let ioInstance = null;

function parseCookies(cookieHeader = "") {
  const cookies = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export function initSocket(httpServer) {
  ioInstance = new Server(httpServer, {
    cors: {
      origin: env.clientUrl,
      credentials: true,
    },
  });

  // Authenticate every WebSocket handshake using the same HTTP-only JWT cookie.
  ioInstance.use(async (socket, next) => {
    try {
      const cookies = parseCookies(socket.handshake.headers.cookie);
      const token = cookies[AUTH_COOKIE_NAME];
      if (!token) return next(new Error("Authentication required"));

      const payload = verifyAccessToken(token);
      const user = await prisma.user.findUnique({
        where: { id: payload.sub },
        select: { id: true, name: true, email: true, role: true, isActive: true, tokenVersion: true },
      });

      if (!user || !user.isActive || user.tokenVersion !== payload.tokenVersion) {
        return next(new Error("Invalid session"));
      }

      socket.data.user = user;
      socket.data.cookieOrgId = cookies[ORG_COOKIE_NAME] || null;
      next();
    } catch {
      next(new Error("Invalid session"));
    }
  });

  ioInstance.on("connection", (socket) => {
    // Automatically join a private room for this authenticated user ONLY.
    // Clients can never subscribe to another user's notification room.
    socket.join(`user:${socket.data.user.id}`);

    socket.on("ticket:join", async ({ ticketId, organizationId } = {}, ack) => {
      try {
        if (!ticketId) throw new Error("ticketId is required");

        const targetOrgId = organizationId || socket.data.cookieOrgId;
        const membership = targetOrgId
          ? await prisma.membership.findUnique({
              where: {
                userId_organizationId: {
                  userId: socket.data.user.id,
                  organizationId: targetOrgId,
                },
              },
            })
          : await prisma.membership.findFirst({
              where: { userId: socket.data.user.id, status: "ACTIVE" },
              orderBy: { createdAt: "asc" },
            });

        if (!membership || membership.status !== "ACTIVE") {
          throw new Error("Organization access denied");
        }

        const ticket = await prisma.ticket.findFirst({
          where: { id: ticketId, organizationId: membership.organizationId },
          select: { id: true, customerId: true, assignedAgentId: true },
        });

        assertTicketAccess(ticket, socket.data.user, membership);

        await socket.join(`ticket:${ticket.id}`);
        if (membership.role === "ADMIN" || membership.role === "AGENT") {
          await socket.join(`ticket:${ticket.id}:staff`);
        }

        if (typeof ack === "function") ack({ ok: true });
      } catch (error) {
        if (typeof ack === "function") ack({ ok: false, message: error.message });
      }
    });

    socket.on("ticket:leave", ({ ticketId } = {}) => {
      if (!ticketId) return;
      socket.leave(`ticket:${ticketId}`);
      socket.leave(`ticket:${ticketId}:staff`);
    });
  });

  return ioInstance;
}

export function emitTicketMessage(ticketId, message) {
  if (!ioInstance) return;
  // Internal notes are emitted ONLY to the staff room so customers never receive them.
  const room = message.isInternal ? `ticket:${ticketId}:staff` : `ticket:${ticketId}`;
  ioInstance.to(room).emit("message:created", { ticketId, message });
}

export function emitUserNotification(userId, notification) {
  if (!ioInstance || !userId) return;
  ioInstance.to(`user:${userId}`).emit("notification:new", { notification });
}

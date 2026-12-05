import env from "../config/env.js";
import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";
import { emitUserNotification } from "../lib/socket.js";
import { buildEmailTemplate, sendEmail } from "./email.service.js";

const VALID_NOTIFICATION_TYPES = [
  "TICKET_CREATED",
  "TICKET_ASSIGNED",
  "TICKET_REASSIGNED",
  "TICKET_REPLY",
  "TICKET_STATUS_CHANGED",
  "TICKET_RESOLVED",
  "TICKET_REOPENED",
  "TICKET_PRIORITY_CHANGED",
  "INVITATION_ACCEPTED",
  "AGENT_DEACTIVATED",
];

const DEFAULT_PREFERENCES = {
  inAppEnabled: true,
  emailEnabled: true,
  ticketReplyEmails: true,
  assignmentEmails: true,
};

export async function getUserPreferences(userId) {
  const pref = await prisma.notificationPreference.findUnique({ where: { userId } });
  if (!pref) return { ...DEFAULT_PREFERENCES };
  return {
    inAppEnabled: pref.inAppEnabled,
    emailEnabled: pref.emailEnabled,
    ticketReplyEmails: pref.ticketReplyEmails,
    assignmentEmails: pref.assignmentEmails,
  };
}

export async function updateUserPreferences(userId, input = {}) {
  const data = {};
  for (const key of ["inAppEnabled", "emailEnabled", "ticketReplyEmails", "assignmentEmails"]) {
    if (typeof input[key] === "boolean") data[key] = input[key];
  }

  const pref = await prisma.notificationPreference.upsert({
    where: { userId },
    create: { userId, ...DEFAULT_PREFERENCES, ...data },
    update: data,
  });

  return {
    inAppEnabled: pref.inAppEnabled,
    emailEnabled: pref.emailEnabled,
    ticketReplyEmails: pref.ticketReplyEmails,
    assignmentEmails: pref.assignmentEmails,
  };
}

function shouldSendEmailForType(prefs, type) {
  if (!prefs.emailEnabled) return false;
  if (type === "TICKET_REPLY") return prefs.ticketReplyEmails;
  if (type === "TICKET_ASSIGNED" || type === "TICKET_REASSIGNED") return prefs.assignmentEmails;
  return true;
}

export async function createNotification({
  userId,
  organizationId,
  type,
  title,
  message,
  relatedTicketId = null,
  dedupeKey = null,
  emailSubject = null,
  emailLines = null,
}) {
  if (!userId || !organizationId) return null;

  // Deduplicate identical events within a 60-second window.
  if (dedupeKey) {
    const recent = await prisma.notification.findFirst({
      where: {
        userId,
        dedupeKey,
        createdAt: { gte: new Date(Date.now() - 60_000) },
      },
    });
    if (recent) return recent;
  }

  const [notification, user, prefs] = await Promise.all([
    prisma.notification.create({
      data: {
        userId,
        organizationId,
        type,
        title,
        message,
        relatedTicketId,
        dedupeKey,
      },
    }),
    emailSubject
      ? prisma.user.findUnique({ where: { id: userId }, select: { email: true, name: true } })
      : Promise.resolve(null),
    emailSubject ? getUserPreferences(userId) : Promise.resolve(null),
  ]);

  emitUserNotification(userId, notification);

  // Fire-and-forget optional email so ticket operations are never blocked.
  if (emailSubject && user?.email && prefs && shouldSendEmailForType(prefs, type)) {
    const ticketUrl = relatedTicketId ? `${env.clientUrl}/tickets/${relatedTicketId}` : env.clientUrl;
    const { html, text } = buildEmailTemplate({
      title: emailSubject,
      greeting: `Hi ${user.name},`,
      bodyLines: emailLines || [message],
      ctaLabel: relatedTicketId ? "View Ticket" : "Open ResolveX",
      ctaUrl: ticketUrl,
    });

    sendEmail({ to: user.email, subject: emailSubject, html, text }).catch(() => {});
  }

  return notification;
}

export async function notifyCustomer(params) {
  return createNotification(params);
}

export async function notifyAssignedAgent(params) {
  return createNotification(params);
}

export async function notifyOrganizationAdmins(organizationId, { excludeUserId, ...rest }) {
  const admins = await prisma.membership.findMany({
    where: {
      organizationId,
      role: "ADMIN",
      status: "ACTIVE",
      ...(excludeUserId && { userId: { not: excludeUserId } }),
    },
    select: { userId: true },
  });

  await Promise.all(
    admins.map((admin) =>
      createNotification({
        userId: admin.userId,
        organizationId,
        ...rest,
      }).catch((err) => console.warn("Admin notification error:", err.message))
    )
  );
}

export async function listUserNotifications(userId, query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 15));

  const where = { userId };
  if (query.unreadOnly === "true") where.isRead = false;
  else if (query.unreadOnly === "false") where.isRead = true;

  if (query.type) {
    if (!VALID_NOTIFICATION_TYPES.includes(query.type)) {
      throw new HttpError(400, "Invalid notification type filter");
    }
    where.type = query.type;
  }

  const [total, unreadCount, notifications] = await Promise.all([
    prisma.notification.count({ where }),
    prisma.notification.count({ where: { userId, isRead: false } }),
    prisma.notification.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);

  return {
    notifications,
    unreadCount,
    pagination: {
      total,
      page,
      limit,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    },
  };
}

export async function getUnreadCount(userId) {
  return prisma.notification.count({ where: { userId, isRead: false } });
}

export async function markNotificationAsRead(userId, notificationId) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });
  if (!existing) {
    throw new HttpError(404, "Notification not found");
  }

  return prisma.notification.update({
    where: { id: existing.id },
    data: { isRead: true, readAt: existing.readAt || new Date() },
  });
}

export async function markAllNotificationsAsRead(userId) {
  const result = await prisma.notification.updateMany({
    where: { userId, isRead: false },
    data: { isRead: true, readAt: new Date() },
  });
  return result.count;
}

export async function deleteNotification(userId, notificationId) {
  const existing = await prisma.notification.findFirst({
    where: { id: notificationId, userId },
  });
  if (!existing) {
    throw new HttpError(404, "Notification not found");
  }

  await prisma.notification.delete({ where: { id: existing.id } });
}

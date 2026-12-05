import fs from "node:fs/promises";
import path from "node:path";
import prisma from "../lib/prisma.js";
import HttpError from "../utils/httpError.js";
import { assertTicketAccess } from "./ticket.service.js";
import { UPLOADS_DIR } from "../middleware/upload.js";
import { emitTicketMessage } from "../lib/socket.js";
import { notifyCustomer, notifyAssignedAgent } from "./notification.service.js";

const safeUserSelect = { id: true, name: true, email: true };

const messageInclude = {
  sender: { select: safeUserSelect },
  attachments: {
    select: {
      id: true,
      originalName: true,
      mimeType: true,
      sizeBytes: true,
      createdAt: true,
    },
  },
};

async function cleanupUploadedFiles(files = []) {
  for (const file of files) {
    if (file?.path) {
      await fs.unlink(file.path).catch(() => {});
    }
  }
}

export async function listTicketMessages(organizationId, ticketId, user, membership) {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, organizationId },
    select: { id: true, customerId: true, assignedAgentId: true },
  });

  assertTicketAccess(ticket, user, membership);

  return prisma.ticketMessage.findMany({
    where: {
      ticketId: ticket.id,
      organizationId,
      // Customers never see internal agent/admin notes.
      ...(membership.role === "CUSTOMER" && { isInternal: false }),
    },
    include: messageInclude,
    orderBy: { createdAt: "asc" },
  });
}

export async function createTicketMessage(organizationId, ticketId, user, membership, { body, isInternal, files = [] }) {
  try {
    const trimmedBody = typeof body === "string" ? body.trim() : "";
    const internalFlag = isInternal === true || isInternal === "true";

    if (!trimmedBody && files.length === 0) {
      throw new HttpError(400, "Message body or at least one attachment is required");
    }
    if (trimmedBody.length > 5000) {
      throw new HttpError(400, "Message must be at most 5000 characters");
    }
    if (internalFlag && membership.role === "CUSTOMER") {
      throw new HttpError(403, "Customers cannot create internal notes");
    }

    const ticket = await prisma.ticket.findFirst({
      where: { id: ticketId, organizationId },
      select: { id: true, ticketNumber: true, subject: true, customerId: true, assignedAgentId: true },
    });

    assertTicketAccess(ticket, user, membership);

    const message = await prisma.$transaction(async (tx) => {
      const created = await tx.ticketMessage.create({
        data: {
          ticketId: ticket.id,
          organizationId,
          senderId: user.id,
          body: trimmedBody || "(Attachment)",
          isInternal: internalFlag,
          ...(files.length > 0 && {
            attachments: {
              create: files.map((file) => ({
                ticketId: ticket.id,
                organizationId,
                uploadedById: user.id,
                originalName: path.basename(file.originalname || "file"),
                storedName: file.filename,
                mimeType: file.mimetype,
                sizeBytes: file.size,
              })),
            },
          }),
        },
        include: messageInclude,
      });

      await tx.ticket.update({
        where: { id: ticket.id },
        data: { updatedAt: new Date() },
      });

      return created;
    });

    emitTicketMessage(ticket.id, message);

    // Internal notes must NEVER notify or email the customer.
    if (!internalFlag) {
      if (user.id === ticket.customerId && ticket.assignedAgentId) {
        await notifyAssignedAgent({
          userId: ticket.assignedAgentId,
          organizationId,
          type: "TICKET_REPLY",
          title: `New customer reply on ${ticket.ticketNumber}`,
          message: `${user.name} replied on "${ticket.subject}".`,
          relatedTicketId: ticket.id,
          dedupeKey: `reply:${message.id}`,
        }).catch(() => {});
      } else if (user.id !== ticket.customerId) {
        await notifyCustomer({
          userId: ticket.customerId,
          organizationId,
          type: "TICKET_REPLY",
          title: `New support reply on ${ticket.ticketNumber}`,
          message: `${user.name} replied to your support ticket.`,
          relatedTicketId: ticket.id,
          dedupeKey: `reply:${message.id}`,
          emailSubject: `New reply on ticket ${ticket.ticketNumber}`,
          emailLines: [
            `A support team member replied to your ticket ${ticket.ticketNumber}.`,
            "Sign in to ResolveX to read the full response and reply.",
          ],
        }).catch(() => {});
      }
    }

    return message;
  } catch (error) {
    await cleanupUploadedFiles(files);
    throw error;
  }
}

export async function getAttachmentForDownload(organizationId, ticketId, attachmentId, user, membership) {
  const ticket = await prisma.ticket.findFirst({
    where: { id: ticketId, organizationId },
    select: { id: true, customerId: true, assignedAgentId: true },
  });

  assertTicketAccess(ticket, user, membership);

  const attachment = await prisma.ticketAttachment.findFirst({
    where: { id: attachmentId, ticketId: ticket.id, organizationId },
    include: { message: { select: { isInternal: true } } },
  });

  if (!attachment) {
    throw new HttpError(404, "Attachment not found");
  }
  if (membership.role === "CUSTOMER" && attachment.message?.isInternal) {
    throw new HttpError(403, "You do not have access to this attachment");
  }

  const filePath = path.join(UPLOADS_DIR, path.basename(attachment.storedName));
  return {
    filePath,
    originalName: attachment.originalName,
    mimeType: attachment.mimeType,
  };
}

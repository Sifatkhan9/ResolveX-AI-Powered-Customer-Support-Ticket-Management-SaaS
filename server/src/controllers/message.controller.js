import {
  listTicketMessages,
  createTicketMessage,
  getAttachmentForDownload,
} from "../services/message.service.js";

export async function getMessages(req, res) {
  const messages = await listTicketMessages(
    req.organization.id,
    req.params.id,
    req.user,
    req.membership
  );
  res.json({ messages });
}

export async function postMessage(req, res) {
  const message = await createTicketMessage(
    req.organization.id,
    req.params.id,
    req.user,
    req.membership,
    {
      body: req.body?.body,
      isInternal: req.body?.isInternal,
      files: req.files || [],
    }
  );
  res.status(201).json({ message });
}

export async function downloadAttachment(req, res) {
  const { filePath, originalName, mimeType } = await getAttachmentForDownload(
    req.organization.id,
    req.params.id,
    req.params.attachmentId,
    req.user,
    req.membership
  );

  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Content-Type", mimeType);
  res.download(filePath, originalName);
}

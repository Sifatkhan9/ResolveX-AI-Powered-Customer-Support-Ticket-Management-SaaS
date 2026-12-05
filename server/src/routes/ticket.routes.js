import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireOrg, requireOrgRole } from "../middleware/orgAuth.js";
import {
  postTicket,
  getTickets,
  getTicket,
  patchTicket,
  patchTicketStatus,
  patchTicketPriority,
  patchTicketAssign,
  patchTicketUnassign,
  getTicketActivity,
} from "../controllers/ticket.controller.js";
import { getMessages, postMessage, downloadAttachment } from "../controllers/message.controller.js";
import { handleMessageUploads } from "../middleware/upload.js";

const router = Router();

router.use(requireAuth, requireOrg);

router.post("/", postTicket);
router.get("/", getTickets);
router.get("/:id", getTicket);
router.patch("/:id", patchTicket);
router.patch("/:id/status", patchTicketStatus);
router.patch("/:id/priority", requireOrgRole("ADMIN", "AGENT"), patchTicketPriority);
router.patch("/:id/assign", requireOrgRole("ADMIN"), patchTicketAssign);
router.patch("/:id/unassign", requireOrgRole("ADMIN"), patchTicketUnassign);
router.get("/:id/activity", getTicketActivity);
router.get("/:id/messages", getMessages);
router.post("/:id/messages", handleMessageUploads, postMessage);
router.get("/:id/attachments/:attachmentId", downloadAttachment);

export default router;

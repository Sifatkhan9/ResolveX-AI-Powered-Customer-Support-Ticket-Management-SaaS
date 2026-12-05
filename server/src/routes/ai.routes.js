import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireOrg, requireOrgRole } from "../middleware/orgAuth.js";
import { aiLimiter } from "../middleware/rateLimiters.js";
import {
  getAiStatus,
  getAiInsights,
  postAnalyzeTicket,
  getAnalysisForTicket,
  postSuggestReply,
  postAcceptPriority,
  postRejectPriority,
} from "../controllers/ai.controller.js";

const router = Router();

// AI insights and drafting are staff-only (ADMIN and AGENT). Customers get 403.
router.use(requireAuth, requireOrg, requireOrgRole("ADMIN", "AGENT"));

router.get("/status", getAiStatus);
router.get("/insights", getAiInsights);

router.get("/tickets/:ticketId/analysis", getAnalysisForTicket);
router.post("/tickets/:ticketId/analyze", aiLimiter, postAnalyzeTicket);
router.post("/tickets/:ticketId/suggest-reply", aiLimiter, postSuggestReply);
router.post("/tickets/:ticketId/priority-recommendation/accept", postAcceptPriority);
router.post("/tickets/:ticketId/priority-recommendation/reject", postRejectPriority);

export default router;

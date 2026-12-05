import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireOrg, requireOrgRole } from "../middleware/orgAuth.js";
import {
  overview,
  ticketsOverTime,
  ticketsByStatus,
  ticketsByPriority,
  ticketsByCategory,
  agentPerformance,
  resolutionTimes,
  exportCsv,
} from "../controllers/analytics.controller.js";

const router = Router();

router.use(requireAuth, requireOrg);

// Role-scoped for ADMIN, AGENT, and CUSTOMER
router.get("/overview", overview);
router.get("/tickets-over-time", ticketsOverTime);
router.get("/tickets-by-status", ticketsByStatus);
router.get("/tickets-by-priority", ticketsByPriority);
router.get("/tickets-by-category", ticketsByCategory);

// Staff-only analytics endpoints
router.get("/agent-performance", requireOrgRole("ADMIN", "AGENT"), agentPerformance);
router.get("/resolution-times", requireOrgRole("ADMIN", "AGENT"), resolutionTimes);
router.get("/export", requireOrgRole("ADMIN", "AGENT"), exportCsv);

export default router;

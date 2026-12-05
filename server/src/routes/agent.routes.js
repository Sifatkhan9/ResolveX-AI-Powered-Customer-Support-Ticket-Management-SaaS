import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireOrg, requireOrgRole } from "../middleware/orgAuth.js";
import { getMyTickets, getMyWorkload } from "../controllers/agent.controller.js";

const router = Router();

router.use(requireAuth, requireOrg, requireOrgRole("AGENT", "ADMIN"));

router.get("/me/tickets", getMyTickets);
router.get("/me/workload", getMyWorkload);

export default router;

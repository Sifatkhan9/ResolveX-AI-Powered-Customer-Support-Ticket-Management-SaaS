import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireOrg, requireOrgRole } from "../middleware/orgAuth.js";
import {
  createOrg,
  listMyOrgs,
  switchOrg,
  getCurrentOrg,
  updateCurrentOrg,
  getMembers,
  updateMember,
  removeMember,
  sendInvitation,
  getInvitations,
  cancelInvitation,
  acceptOrgInvitation,
} from "../controllers/organization.controller.js";
import {
  getOrgAgents,
  getOrgAgent,
  patchOrgAgentStatus,
  deleteOrgAgent,
} from "../controllers/agent.controller.js";

const router = Router();

router.use(requireAuth);

// User-level organization actions (no active org required yet)
router.post("/", createOrg);
router.get("/", listMyOrgs);
router.post("/switch", switchOrg);
router.post("/invitations/accept", acceptOrgInvitation);

// Current-organization scoped routes
router.get("/current", requireOrg, getCurrentOrg);
router.put("/current", requireOrg, requireOrgRole("ADMIN"), updateCurrentOrg);

router.get("/current/members", requireOrg, requireOrgRole("ADMIN", "AGENT"), getMembers);
router.patch("/current/members/:memberId", requireOrg, requireOrgRole("ADMIN"), updateMember);
router.delete("/current/members/:memberId", requireOrg, requireOrgRole("ADMIN"), removeMember);

router.get("/current/agents", requireOrg, requireOrgRole("ADMIN"), getOrgAgents);
router.get("/current/agents/:agentId", requireOrg, requireOrgRole("ADMIN"), getOrgAgent);
router.patch("/current/agents/:agentId/status", requireOrg, requireOrgRole("ADMIN"), patchOrgAgentStatus);
router.delete("/current/agents/:agentId", requireOrg, requireOrgRole("ADMIN"), deleteOrgAgent);

router.get("/current/invitations", requireOrg, requireOrgRole("ADMIN"), getInvitations);
router.post("/current/invitations", requireOrg, requireOrgRole("ADMIN"), sendInvitation);
router.post(
  "/current/invitations/:invitationId/revoke",
  requireOrg,
  requireOrgRole("ADMIN"),
  cancelInvitation
);
router.delete(
  "/current/invitations/:invitationId",
  requireOrg,
  requireOrgRole("ADMIN"),
  cancelInvitation
);

export default router;

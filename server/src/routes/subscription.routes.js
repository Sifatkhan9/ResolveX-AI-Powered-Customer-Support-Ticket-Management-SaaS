import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import { requireOrg, requireOrgRole } from "../middleware/orgAuth.js";
import {
  getPlans,
  getCurrentSubscription,
  getUsage,
  upgradePlan,
  cancelSubscription,
  getBillingHistory,
  postWebhook,
} from "../controllers/subscription.controller.js";

const router = Router();

// Webhook is authenticated by HMAC-SHA256 signature (not user cookie).
router.post("/webhook", postWebhook);

router.use(requireAuth);

router.get("/plans", getPlans);

router.get("/current", requireOrg, getCurrentSubscription);
router.get("/usage", requireOrg, getUsage);

// Admin-only billing and plan management
router.post("/upgrade", requireOrg, requireOrgRole("ADMIN"), upgradePlan);
router.post("/cancel", requireOrg, requireOrgRole("ADMIN"), cancelSubscription);
router.get("/history", requireOrg, requireOrgRole("ADMIN"), getBillingHistory);

export default router;

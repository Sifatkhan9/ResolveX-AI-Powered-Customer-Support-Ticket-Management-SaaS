import { Router } from "express";
import { requireAuth } from "../middleware/auth.js";
import {
  getNotifications,
  getNotificationsUnreadCount,
  patchNotificationRead,
  patchAllNotificationsRead,
  removeNotification,
  getPreferences,
  putPreferences,
} from "../controllers/notification.controller.js";

const router = Router();

// Every notification route is strictly scoped to req.user.id.
router.use(requireAuth);

router.get("/", getNotifications);
router.get("/unread-count", getNotificationsUnreadCount);
router.patch("/read-all", patchAllNotificationsRead);
router.get("/preferences", getPreferences);
router.put("/preferences", putPreferences);
router.patch("/:id/read", patchNotificationRead);
router.delete("/:id", removeNotification);

export default router;

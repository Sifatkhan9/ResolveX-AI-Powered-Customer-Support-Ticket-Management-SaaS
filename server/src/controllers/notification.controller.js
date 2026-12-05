import { isEmailConfigured } from "../services/email.service.js";
import {
  listUserNotifications,
  getUnreadCount,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  getUserPreferences,
  updateUserPreferences,
} from "../services/notification.service.js";

export async function getNotifications(req, res) {
  const result = await listUserNotifications(req.user.id, req.query);
  res.json(result);
}

export async function getNotificationsUnreadCount(req, res) {
  const unreadCount = await getUnreadCount(req.user.id);
  res.json({ unreadCount });
}

export async function patchNotificationRead(req, res) {
  const notification = await markNotificationAsRead(req.user.id, req.params.id);
  res.json({ notification });
}

export async function patchAllNotificationsRead(req, res) {
  const updatedCount = await markAllNotificationsAsRead(req.user.id);
  res.json({ updatedCount });
}

export async function removeNotification(req, res) {
  await deleteNotification(req.user.id, req.params.id);
  res.json({ message: "Notification deleted" });
}

export async function getPreferences(req, res) {
  const preferences = await getUserPreferences(req.user.id);
  res.json({ preferences, emailConfigured: isEmailConfigured() });
}

export async function putPreferences(req, res) {
  const preferences = await updateUserPreferences(req.user.id, req.body ?? {});
  res.json({ preferences, emailConfigured: isEmailConfigured() });
}

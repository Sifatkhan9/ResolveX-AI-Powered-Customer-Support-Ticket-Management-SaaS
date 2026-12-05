import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { Link } from "react-router";
import { Bell, X } from "lucide-react";
import { useAuth } from "./AuthContext.jsx";
import api from "../services/api.js";
import { createSocket } from "../services/socket.js";

const NotificationContext = createContext(null);

export function NotificationProvider({ children }) {
  const { user } = useAuth();
  const [recentNotifications, setRecentNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState(null);

  const refreshNotifications = useCallback(async () => {
    if (!user) {
      setRecentNotifications([]);
      setUnreadCount(0);
      return;
    }
    try {
      const res = await api.get("/notifications", { params: { page: 1, limit: 8 } });
      setRecentNotifications(res.data.notifications || []);
      setUnreadCount(res.data.unreadCount ?? 0);
    } catch {
      // Non-critical: keep previous state
    }
  }, [user]);

  useEffect(() => {
    refreshNotifications();
  }, [refreshNotifications]);

  // Listen for real-time private notifications over Socket.IO.
  useEffect(() => {
    if (!user) return;
    const socket = createSocket();
    let toastTimer;

    socket.on("notification:new", ({ notification } = {}) => {
      if (!notification) return;
      setRecentNotifications((prev) => {
        if (prev.some((n) => n.id === notification.id)) return prev;
        return [notification, ...prev].slice(0, 8);
      });
      if (!notification.isRead) {
        setUnreadCount((count) => count + 1);
      }
      setToast(notification);
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => setToast(null), 5000);
    });

    socket.on("connect", () => {
      refreshNotifications();
    });

    return () => {
      clearTimeout(toastTimer);
      socket.disconnect();
    };
  }, [user, refreshNotifications]);

  async function markAsRead(id) {
    await api.patch(`/notifications/${id}/read`);
    setRecentNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
    );
    setUnreadCount((count) => Math.max(0, count - 1));
  }

  async function markAllAsRead() {
    await api.patch("/notifications/read-all");
    setRecentNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    setUnreadCount(0);
  }

  return (
    <NotificationContext.Provider
      value={{
        recentNotifications,
        unreadCount,
        refreshNotifications,
        markAsRead,
        markAllAsRead,
      }}
    >
      {children}

      {toast && (
        <div
          role="status"
          className="glass-strong fixed right-5 bottom-5 z-50 flex w-80 items-start gap-3 rounded-2xl p-4"
        >
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
            <Bell className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-ink-900">{toast.title}</p>
            <p className="mt-0.5 line-clamp-2 text-xs text-ink-600">{toast.message}</p>
            {toast.relatedTicketId && (
              <Link
                to={`/tickets/${toast.relatedTicketId}`}
                onClick={() => setToast(null)}
                className="mt-1.5 inline-block text-xs font-medium text-brand-600 hover:underline"
              >
                Open ticket →
              </Link>
            )}
          </div>
          <button
            type="button"
            aria-label="Dismiss notification"
            onClick={() => setToast(null)}
            className="text-ink-400 hover:text-ink-700"
          >
            <X className="size-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const ctx = useContext(NotificationContext);
  if (!ctx) throw new Error("useNotifications must be used inside NotificationProvider");
  return ctx;
}

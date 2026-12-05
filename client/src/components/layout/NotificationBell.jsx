import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Bell, CheckCheck } from "lucide-react";
import { useNotifications } from "../../context/NotificationContext.jsx";

function NotificationBell() {
  const { recentNotifications, unreadCount, markAsRead, markAllAsRead } = useNotifications();
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  useEffect(() => {
    function handleOutsideClick(event) {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setIsOpen(false);
      }
    }
    if (isOpen) document.addEventListener("mousedown", handleOutsideClick);
    return () => document.removeEventListener("mousedown", handleOutsideClick);
  }, [isOpen]);

  async function handleItemClick(item) {
    if (!item.isRead) {
      await markAsRead(item.id).catch(() => {});
    }
    setIsOpen(false);
    if (item.relatedTicketId) {
      navigate(`/tickets/${item.relatedTicketId}`);
    }
  }

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((v) => !v)}
        className="relative rounded-lg p-2 text-ink-500 transition-colors hover:bg-white/70 hover:text-ink-900"
      >
        <Bell className="size-5" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 grid min-w-4.5 place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-bold text-white ring-2 ring-white">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="glass-strong absolute right-0 mt-2 w-80 overflow-hidden rounded-2xl sm:w-96">
          <div className="flex items-center justify-between border-b border-slate-200/60 px-4 py-3">
            <span className="text-xs font-semibold text-ink-900">
              Notifications {unreadCount > 0 && `(${unreadCount} unread)`}
            </span>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={() => markAllAsRead().catch(() => {})}
                className="inline-flex items-center gap-1 text-xs font-medium text-brand-600 hover:underline"
              >
                <CheckCheck className="size-3.5" aria-hidden="true" />
                Mark all read
              </button>
            )}
          </div>

          <div className="max-h-80 divide-y divide-slate-200/50 overflow-y-auto">
            {recentNotifications.length === 0 ? (
              <p className="px-4 py-8 text-center text-xs text-ink-500">
                You&apos;re all caught up.
              </p>
            ) : (
              recentNotifications.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleItemClick(item)}
                  className={`flex w-full items-start gap-2.5 px-4 py-3 text-left transition-colors hover:bg-white/80 ${
                    item.isRead ? "opacity-75" : "bg-brand-50/40"
                  }`}
                >
                  <span
                    className={`mt-1.5 size-2 shrink-0 rounded-full ${
                      item.isRead ? "bg-slate-300" : "bg-brand-600"
                    }`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-semibold text-ink-900">{item.title}</p>
                    <p className="mt-0.5 line-clamp-2 text-xs text-ink-600">{item.message}</p>
                    <time className="mt-1 block text-[11px] text-ink-400">
                      {new Date(item.createdAt).toLocaleString()}
                    </time>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="border-t border-slate-200/60 px-4 py-2.5 text-center">
            <Link
              to="/notifications"
              onClick={() => setIsOpen(false)}
              className="text-xs font-medium text-brand-600 hover:underline"
            >
              View all notifications
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}

export default NotificationBell;

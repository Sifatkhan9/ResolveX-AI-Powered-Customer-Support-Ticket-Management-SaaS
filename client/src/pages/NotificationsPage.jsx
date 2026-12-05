import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Bell, Check, CheckCheck, Trash2, ChevronLeft, ChevronRight, Mail } from "lucide-react";
import api, { getErrorMessage } from "../services/api.js";
import { useNotifications } from "../context/NotificationContext.jsx";
import Card from "../components/ui/Card.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Spinner from "../components/ui/Spinner.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";

const TYPE_OPTIONS = [
  { value: "", label: "All types" },
  { value: "TICKET_CREATED", label: "Ticket created" },
  { value: "TICKET_ASSIGNED", label: "Ticket assigned" },
  { value: "TICKET_REASSIGNED", label: "Ticket reassigned" },
  { value: "TICKET_REPLY", label: "Ticket reply" },
  { value: "TICKET_STATUS_CHANGED", label: "Status changed" },
  { value: "TICKET_RESOLVED", label: "Ticket resolved" },
  { value: "TICKET_REOPENED", label: "Ticket reopened" },
  { value: "TICKET_PRIORITY_CHANGED", label: "Priority changed" },
  { value: "INVITATION_ACCEPTED", label: "Invitation accepted" },
  { value: "AGENT_DEACTIVATED", label: "Agent deactivated" },
];

function NotificationsPage() {
  const { refreshNotifications, markAllAsRead: ctxMarkAll } = useNotifications();
  const [items, setItems] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 15, totalPages: 1 });
  const [filterMode, setFilterMode] = useState("all"); // all | unread | read
  const [typeFilter, setTypeFilter] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const [prefs, setPrefs] = useState(null);
  const [emailConfigured, setEmailConfigured] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);

  const loadNotifications = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const params = {
        page,
        limit: 15,
        ...(filterMode === "unread" && { unreadOnly: "true" }),
        ...(filterMode === "read" && { unreadOnly: "false" }),
        ...(typeFilter && { type: typeFilter }),
      };
      const res = await api.get("/notifications", { params });
      setItems(res.data.notifications || []);
      setPagination(res.data.pagination || { total: 0, page: 1, limit: 15, totalPages: 1 });
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [page, filterMode, typeFilter]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  useEffect(() => {
    api
      .get("/notifications/preferences")
      .then((res) => {
        setPrefs(res.data.preferences);
        setEmailConfigured(Boolean(res.data.emailConfigured));
      })
      .catch(() => {});
  }, []);

  async function handleMarkRead(id) {
    try {
      await api.patch(`/notifications/${id}/read`);
      await Promise.all([loadNotifications(), refreshNotifications()]);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  async function handleMarkAll() {
    try {
      await ctxMarkAll();
      await loadNotifications();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  async function handleDelete(id) {
    try {
      await api.delete(`/notifications/${id}`);
      await Promise.all([loadNotifications(), refreshNotifications()]);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  async function handleTogglePref(key) {
    if (!prefs) return;
    setIsSavingPrefs(true);
    try {
      const next = { ...prefs, [key]: !prefs[key] };
      const res = await api.put("/notifications/preferences", next);
      setPrefs(res.data.preferences);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsSavingPrefs(false);
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Notification center</h2>
          <p className="mt-1 text-sm text-ink-500">
            Stay up to date on ticket replies, assignments, and workspace activity.
          </p>
        </div>
        <Button variant="secondary" icon={CheckCheck} onClick={handleMarkAll}>
          Mark all as read
        </Button>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <Card
            title="Notifications"
            description={`${pagination.total} total`}
            actions={
              <div className="flex flex-wrap items-center gap-2">
                {["all", "unread", "read"].map((mode) => (
                  <Button
                    key={mode}
                    size="sm"
                    variant={filterMode === mode ? "primary" : "secondary"}
                    onClick={() => {
                      setFilterMode(mode);
                      setPage(1);
                    }}
                  >
                    {mode[0].toUpperCase() + mode.slice(1)}
                  </Button>
                ))}
                <select
                  aria-label="Filter by notification type"
                  value={typeFilter}
                  onChange={(e) => {
                    setTypeFilter(e.target.value);
                    setPage(1);
                  }}
                  className="h-8 rounded-lg border border-slate-200 bg-white/80 px-2.5 text-xs text-ink-900 outline-none focus:border-brand-500"
                >
                  {TYPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            }
            padded={false}
          >
            {isLoading ? (
              <div className="flex justify-center py-12">
                <Spinner label="Loading notifications..." />
              </div>
            ) : items.length === 0 ? (
              <EmptyState
                icon={Bell}
                title="No notifications"
                description="Notifications matching your current filter will appear here."
              />
            ) : (
              <ul className="divide-y divide-slate-200/60">
                {items.map((item) => (
                  <li
                    key={item.id}
                    className={`flex items-start justify-between gap-4 px-5 py-4 ${
                      item.isRead ? "opacity-80" : "bg-brand-50/35"
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="text-sm font-semibold text-ink-900">{item.title}</p>
                        <Badge tone={item.isRead ? "neutral" : "brand"}>
                          {item.type.replaceAll("_", " ")}
                        </Badge>
                      </div>
                      <p className="text-sm text-ink-600">{item.message}</p>
                      <div className="flex items-center gap-3 text-xs text-ink-400">
                        <time>{new Date(item.createdAt).toLocaleString()}</time>
                        {item.relatedTicketId && (
                          <Link
                            to={`/tickets/${item.relatedTicketId}`}
                            className="font-medium text-brand-600 hover:underline"
                          >
                            View ticket →
                          </Link>
                        )}
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1">
                      {!item.isRead && (
                        <Button
                          size="sm"
                          variant="ghost"
                          icon={Check}
                          aria-label="Mark as read"
                          onClick={() => handleMarkRead(item.id)}
                        />
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        icon={Trash2}
                        aria-label="Delete notification"
                        onClick={() => handleDelete(item.id)}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}

            {pagination.total > 0 && (
              <div className="flex items-center justify-between border-t border-slate-200/60 px-5 py-3.5 text-xs text-ink-500">
                <span>
                  Page {pagination.page} of {pagination.totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={ChevronLeft}
                    disabled={pagination.page <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    icon={ChevronRight}
                    disabled={pagination.page >= pagination.totalPages}
                    onClick={() => setPage((p) => p + 1)}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </Card>
        </div>

        <Card title="Notification preferences" description="Choose how you want to be notified">
          {!prefs ? (
            <Spinner size="sm" label="Loading preferences..." />
          ) : (
            <div className="space-y-4 text-sm">
              {!emailConfigured && (
                <p className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-800">
                  <Mail className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                  SMTP is not configured on the server; in-app and real-time notifications remain active.
                </p>
              )}

              {[
                { key: "inAppEnabled", label: "In-app notifications" },
                { key: "emailEnabled", label: "Email notifications" },
                { key: "ticketReplyEmails", label: "Ticket reply emails" },
                { key: "assignmentEmails", label: "Assignment emails" },
              ].map((opt) => (
                <label
                  key={opt.key}
                  className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-slate-200/70 bg-white/60 px-3.5 py-2.5"
                >
                  <span className="text-xs font-medium text-ink-800">{opt.label}</span>
                  <input
                    type="checkbox"
                    disabled={isSavingPrefs}
                    checked={Boolean(prefs[opt.key])}
                    onChange={() => handleTogglePref(opt.key)}
                    className="size-4 rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                  />
                </label>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

export default NotificationsPage;

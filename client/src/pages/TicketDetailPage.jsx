import { useCallback, useEffect, useState } from "react";
import { Link, useParams } from "react-router";
import { ArrowLeft, Clock, User, Building2, Tag } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage } from "../services/api.js";
import {
  ALLOWED_TRANSITIONS,
  PRIORITY_OPTIONS,
  STATUS_TONE,
  PRIORITY_TONE,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from "../utils/ticketMeta.js";
import Card from "../components/ui/Card.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Spinner from "../components/ui/Spinner.jsx";
import TicketConversation from "../components/tickets/TicketConversation.jsx";
import AiInsightsPanel from "../components/tickets/AiInsightsPanel.jsx";
import AiReplyAssistant from "../components/tickets/AiReplyAssistant.jsx";

function TicketDetailPage() {
  const { id } = useParams();
  const { effectiveRole } = useAuth();

  const [ticket, setTicket] = useState(null);
  const [activities, setActivities] = useState([]);
  const [categories, setCategories] = useState([]);
  const [agents, setAgents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [actionError, setActionError] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);
  const [insertedDraft, setInsertedDraft] = useState("");

  const isAdmin = effectiveRole === "ADMIN";
  const isStaff = effectiveRole === "ADMIN" || effectiveRole === "AGENT";

  const loadTicket = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [ticketRes, activityRes] = await Promise.all([
        api.get(`/tickets/${id}`),
        api.get(`/tickets/${id}/activity`),
      ]);
      setTicket(ticketRes.data.ticket);
      setActivities(activityRes.data.activities || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadTicket();
    if (isStaff) {
      api
        .get("/categories")
        .then((res) => setCategories(res.data.categories || []))
        .catch(() => {});
    }
    if (isAdmin) {
      api
        .get("/organizations/current/members")
        .then((res) => {
          const staff = (res.data.members || []).filter(
            (m) => m.status === "ACTIVE" && (m.role === "AGENT" || m.role === "ADMIN")
          );
          setAgents(staff);
        })
        .catch(() => {});
    }
  }, [loadTicket, isStaff, isAdmin]);

  async function runUpdate(requestFn) {
    setActionError("");
    setIsUpdating(true);
    try {
      await requestFn();
      await loadTicket();
    } catch (error) {
      setActionError(getErrorMessage(error));
    } finally {
      setIsUpdating(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" label="Loading ticket..." />
      </div>
    );
  }

  if (errorMessage || !ticket) {
    return (
      <div className="space-y-4">
        <Link to="/tickets">
          <Button variant="secondary" size="sm" icon={ArrowLeft}>
            Back to tickets
          </Button>
        </Link>
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage || "Ticket not found"}
        </p>
      </div>
    );
  }

  const nextStatuses = isStaff
    ? ALLOWED_TRANSITIONS[ticket.status] || []
    : ticket.status === "RESOLVED"
    ? ["IN_PROGRESS", "CLOSED"]
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="space-y-1">
          <Link
            to="/tickets"
            className="inline-flex items-center gap-1.5 text-xs font-medium text-ink-500 hover:text-brand-600"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            Back to tickets
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="font-mono text-sm font-semibold text-brand-600">
              {ticket.ticketNumber}
            </span>
            <h2 className="text-xl font-semibold tracking-tight text-ink-900">{ticket.subject}</h2>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Badge tone={PRIORITY_TONE[ticket.priority]}>{PRIORITY_LABELS[ticket.priority]}</Badge>
          <Badge tone={STATUS_TONE[ticket.status]} withDot>
            {STATUS_LABELS[ticket.status]}
          </Badge>
        </div>
      </div>

      {actionError && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {actionError}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card title="Description">
            <p className="whitespace-pre-wrap text-sm leading-relaxed text-ink-700">
              {ticket.description}
            </p>
          </Card>

          <TicketConversation
            ticketId={ticket.id}
            organizationId={ticket.organization.id}
            externalDraft={insertedDraft}
            onExternalDraftApplied={() => setInsertedDraft("")}
          />

          {isStaff && (
            <AiReplyAssistant ticketId={ticket.id} onInsertDraft={(text) => setInsertedDraft(text)} />
          )}

          <Card title="Activity history" description="Audit log of ticket lifecycle events">
            {activities.length === 0 ? (
              <p className="text-sm text-ink-500">No activity recorded yet.</p>
            ) : (
              <ol className="space-y-4">
                {activities.map((item) => (
                  <li key={item.id} className="flex items-start gap-3 text-sm">
                    <span className="mt-1.5 size-2 shrink-0 rounded-full bg-brand-500" />
                    <div className="min-w-0 flex-1">
                      <p className="text-ink-800">{item.details}</p>
                      <p className="mt-0.5 text-xs text-ink-400">
                        {item.actor.name} · {new Date(item.createdAt).toLocaleString()}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>

        <div className="space-y-6">
          {isStaff && <AiInsightsPanel ticketId={ticket.id} onPriorityAccepted={loadTicket} />}

          <Card title="Ticket details">
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-ink-500">
                  <User className="size-4" aria-hidden="true" /> Customer
                </dt>
                <dd className="font-medium text-ink-900">{ticket.customer.name}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-ink-500">
                  <Building2 className="size-4" aria-hidden="true" /> Organization
                </dt>
                <dd className="font-medium text-ink-900">{ticket.organization.name}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-ink-500">
                  <Tag className="size-4" aria-hidden="true" /> Category
                </dt>
                <dd className="font-medium text-ink-900">{ticket.category?.name || "None"}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="flex items-center gap-1.5 text-ink-500">
                  <Clock className="size-4" aria-hidden="true" /> Created
                </dt>
                <dd className="text-ink-700">{new Date(ticket.createdAt).toLocaleString()}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-ink-500">Updated</dt>
                <dd className="text-ink-700">{new Date(ticket.updatedAt).toLocaleString()}</dd>
              </div>
              {ticket.resolvedAt && (
                <div className="flex items-center justify-between">
                  <dt className="text-ink-500">Resolved</dt>
                  <dd className="text-ink-700">{new Date(ticket.resolvedAt).toLocaleString()}</dd>
                </div>
              )}
            </dl>
          </Card>

          {(nextStatuses.length > 0 || isStaff) && (
            <Card title="Manage ticket">
              <div className="space-y-4">
                {nextStatuses.length > 0 && (
                  <div>
                    <label htmlFor="detail-status" className="mb-1.5 block text-xs font-medium text-ink-600">
                      Change status
                    </label>
                    <select
                      id="detail-status"
                      disabled={isUpdating}
                      value={ticket.status}
                      onChange={(e) =>
                        runUpdate(() => api.patch(`/tickets/${ticket.id}/status`, { status: e.target.value }))
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white/80 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
                    >
                      <option value={ticket.status}>{STATUS_LABELS[ticket.status]} (Current)</option>
                      {nextStatuses.map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABELS[s]}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {isStaff && (
                  <div>
                    <label htmlFor="detail-priority" className="mb-1.5 block text-xs font-medium text-ink-600">
                      Priority
                    </label>
                    <select
                      id="detail-priority"
                      disabled={isUpdating}
                      value={ticket.priority}
                      onChange={(e) =>
                        runUpdate(() =>
                          api.patch(`/tickets/${ticket.id}/priority`, { priority: e.target.value })
                        )
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white/80 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
                    >
                      {PRIORITY_OPTIONS.map((p) => (
                        <option key={p.value} value={p.value}>
                          {p.label}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {isStaff && (
                  <div>
                    <label htmlFor="detail-category" className="mb-1.5 block text-xs font-medium text-ink-600">
                      Category
                    </label>
                    <select
                      id="detail-category"
                      disabled={isUpdating}
                      value={ticket.categoryId || ""}
                      onChange={(e) =>
                        runUpdate(() =>
                          api.patch(`/tickets/${ticket.id}`, { categoryId: e.target.value || null })
                        )
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white/80 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
                    >
                      <option value="">None</option>
                      {categories.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                {isAdmin && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label htmlFor="detail-assign" className="text-xs font-medium text-ink-600">
                        Assigned agent
                      </label>
                      {ticket.assignedAgentId && (
                        <button
                          type="button"
                          disabled={isUpdating}
                          onClick={() => runUpdate(() => api.patch(`/tickets/${ticket.id}/unassign`))}
                          className="text-xs font-medium text-rose-600 hover:underline disabled:opacity-50"
                        >
                          Unassign
                        </button>
                      )}
                    </div>
                    <select
                      id="detail-assign"
                      disabled={isUpdating}
                      value={ticket.assignedAgentId || ""}
                      onChange={(e) =>
                        runUpdate(() =>
                          e.target.value
                            ? api.patch(`/tickets/${ticket.id}/assign`, {
                                assignedAgentId: e.target.value,
                              })
                            : api.patch(`/tickets/${ticket.id}/unassign`)
                        )
                      }
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white/80 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
                    >
                      <option value="">Unassigned</option>
                      {agents.map((m) => (
                        <option key={m.user.id} value={m.user.id}>
                          {m.user.name} ({m.role})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </div>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

export default TicketDetailPage;

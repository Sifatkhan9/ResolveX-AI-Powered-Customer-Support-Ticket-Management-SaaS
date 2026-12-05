import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import { Plus, Search, ChevronLeft, ChevronRight, Building2 } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage, getFieldErrors } from "../services/api.js";
import {
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  STATUS_TONE,
  PRIORITY_TONE,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from "../utils/ticketMeta.js";
import Card from "../components/ui/Card.jsx";
import Table from "../components/ui/Table.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";
import Modal from "../components/ui/Modal.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";

function TicketsPage() {
  const { currentOrg, effectiveRole, user } = useAuth();
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [categories, setCategories] = useState([]);
  const [agents, setAgents] = useState([]);

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [assignedFilter, setAssignedFilter] = useState("");
  const [sortOrder, setSortOrder] = useState("desc");
  const [page, setPage] = useState(1);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // Create ticket modal state
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [fieldErrors, setFieldErrors] = useState({});
  const [createError, setCreateError] = useState("");
  const [isCreating, setIsCreating] = useState(false);

  const isAdmin = effectiveRole === "ADMIN";
  const isAgent = effectiveRole === "AGENT";

  useEffect(() => {
    if (!currentOrg) return;
    api
      .get("/categories")
      .then((res) => setCategories(res.data.categories || []))
      .catch(() => {});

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
  }, [currentOrg, isAdmin]);

  const loadTickets = useCallback(async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const params = {
        page,
        limit: 10,
        sortBy: "createdAt",
        sortOrder,
        ...(search.trim() && { search: search.trim() }),
        ...(statusFilter && { status: statusFilter }),
        ...(priorityFilter && { priority: priorityFilter }),
        ...(categoryFilter && { categoryId: categoryFilter }),
        ...(assignedFilter && { assignedAgentId: assignedFilter }),
      };
      const res = await api.get("/tickets", { params });
      setTickets(res.data.tickets || []);
      setPagination(res.data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg, page, sortOrder, search, statusFilter, priorityFilter, categoryFilter, assignedFilter]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

  async function handleCreateTicket(event) {
    event.preventDefault();
    setCreateError("");
    setFieldErrors({});
    setIsCreating(true);
    try {
      await api.post("/tickets", {
        subject,
        description,
        categoryId: categoryId || undefined,
        priority,
      });
      setSubject("");
      setDescription("");
      setCategoryId("");
      setPriority("MEDIUM");
      setIsCreateOpen(false);
      setPage(1);
      await loadTickets();
    } catch (error) {
      setFieldErrors(getFieldErrors(error));
      setCreateError(getErrorMessage(error));
    } finally {
      setIsCreating(false);
    }
  }

  if (!currentOrg) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          title="No active organization"
          description="Create or join an organization before managing tickets."
          action={
            <Link to="/onboarding">
              <Button>Go to onboarding</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const columns = [
    {
      key: "ticketNumber",
      header: "Ticket",
      render: (t) => (
        <Link to={`/tickets/${t.id}`} className="group block">
          <span className="font-mono text-xs font-semibold text-brand-600 group-hover:underline">
            {t.ticketNumber}
          </span>
          <p className="font-medium text-ink-900 group-hover:text-brand-700">{t.subject}</p>
        </Link>
      ),
    },
    ...(effectiveRole !== "CUSTOMER"
      ? [
          {
            key: "customer",
            header: "Customer",
            render: (t) => (
              <div>
                <p className="text-sm text-ink-800">{t.customer.name}</p>
                <p className="text-xs text-ink-500">{t.customer.email}</p>
              </div>
            ),
          },
        ]
      : []),
    {
      key: "category",
      header: "Category",
      render: (t) => t.category?.name || <span className="text-ink-400">—</span>,
    },
    {
      key: "priority",
      header: "Priority",
      render: (t) => <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>,
    },
    {
      key: "status",
      header: "Status",
      render: (t) => (
        <Badge tone={STATUS_TONE[t.status]} withDot>
          {STATUS_LABELS[t.status]}
        </Badge>
      ),
    },
    {
      key: "assignedAgent",
      header: "Assigned",
      render: (t) => t.assignedAgent?.name || <span className="text-ink-400">Unassigned</span>,
    },
    {
      key: "createdAt",
      header: "Created",
      render: (t) => new Date(t.createdAt).toLocaleDateString(),
    },
  ];

  const heading =
    effectiveRole === "CUSTOMER"
      ? "My support tickets"
      : isAgent
      ? "Agent ticket queue"
      : "All organization tickets";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">{heading}</h2>
          <p className="mt-1 text-sm text-ink-500">
            {pagination.total} ticket{pagination.total === 1 ? "" : "s"} in{" "}
            <span className="font-medium text-ink-700">{currentOrg.name}</span>.
          </p>
        </div>
        <Button icon={Plus} onClick={() => setIsCreateOpen(true)}>
          New ticket
        </Button>
      </div>

      {/* Filters */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <Input
            placeholder="Search # or subject..."
            icon={Search}
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
          />

          <select
            aria-label="Filter by status"
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
          >
            <option value="">All statuses</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by priority"
            value={priorityFilter}
            onChange={(e) => {
              setPriorityFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
          >
            <option value="">All priorities</option>
            {PRIORITY_OPTIONS.map((p) => (
              <option key={p.value} value={p.value}>
                {p.label}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            aria-label="Sort order"
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
          >
            <option value="desc">Newest first</option>
            <option value="asc">Oldest first</option>
          </select>
        </div>

        {(isAdmin || isAgent) && (
          <div className="mt-3 flex flex-wrap items-center gap-2">
            <span className="text-xs font-medium text-ink-500">Assignment:</span>
            <select
              aria-label="Filter by assigned agent"
              value={assignedFilter}
              onChange={(e) => {
                setAssignedFilter(e.target.value);
                setPage(1);
              }}
              className="h-8 rounded-lg border border-slate-200 bg-white/70 px-2.5 text-xs text-ink-900 outline-none focus:border-brand-500"
            >
              <option value="">All accessible</option>
              <option value="unassigned">Unassigned only</option>
              {isAgent && user && <option value={user.id}>Assigned to me</option>}
              {isAdmin &&
                agents.map((m) => (
                  <option key={m.user.id} value={m.user.id}>
                    {m.user.name}
                  </option>
                ))}
            </select>
          </div>
        )}
      </Card>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      <Card padded={false}>
        <Table
          columns={columns}
          rows={tickets}
          isLoading={isLoading}
          emptyTitle="No tickets found"
          emptyDescription="Try adjusting your filters or create a new support ticket."
        />

        {pagination.total > 0 && (
          <div className="flex items-center justify-between border-t border-slate-200/60 px-5 py-3.5 text-xs text-ink-500">
            <span>
              Page {pagination.page} of {pagination.totalPages} ({pagination.total} total)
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

      <Modal isOpen={isCreateOpen} onClose={() => setIsCreateOpen(false)} title="Create support ticket">
        <form onSubmit={handleCreateTicket} noValidate className="space-y-4">
          {createError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
              {createError}
            </p>
          )}
          <Input
            label="Subject"
            placeholder="Brief summary of the issue"
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            error={fieldErrors.subject}
            required
          />
          <div>
            <label htmlFor="ticket-desc" className="mb-1.5 block text-sm font-medium text-ink-700">
              Description
            </label>
            <textarea
              id="ticket-desc"
              rows={4}
              placeholder="Explain what happened and any steps to reproduce..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white/70 p-3 text-sm text-ink-900 placeholder:text-ink-400 outline-none focus:border-brand-500 focus:bg-white focus:ring-4 focus:ring-brand-500/10"
              required
            />
            {fieldErrors.description && (
              <p className="mt-1 text-xs text-rose-600">{fieldErrors.description}</p>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="ticket-category" className="mb-1.5 block text-sm font-medium text-ink-700">
                Category (optional)
              </label>
              <select
                id="ticket-category"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
              >
                <option value="">None</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ticket-priority" className="mb-1.5 block text-sm font-medium text-ink-700">
                Priority
              </label>
              <select
                id="ticket-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
              >
                {PRIORITY_OPTIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsCreateOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isCreating}>
              Submit ticket
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default TicketsPage;

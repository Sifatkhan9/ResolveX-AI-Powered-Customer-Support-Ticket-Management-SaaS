import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  Ticket,
  Clock,
  CheckCircle2,
  Hourglass,
  Inbox,
  Search,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage } from "../services/api.js";
import {
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  STATUS_TONE,
  PRIORITY_TONE,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from "../utils/ticketMeta.js";
import Card from "../components/ui/Card.jsx";
import StatCard from "../components/ui/StatCard.jsx";
import Table from "../components/ui/Table.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";

const workloadTone = { LOW: "green", MEDIUM: "amber", HIGH: "rose" };

function AgentDashboardPage() {
  const { user, currentOrg } = useAuth();
  const [workload, setWorkload] = useState(null);
  const [queue, setQueue] = useState("assigned");
  const [tickets, setTickets] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, limit: 10, totalPages: 1 });
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [page, setPage] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  useEffect(() => {
    if (!currentOrg) return;
    api
      .get("/agents/me/workload")
      .then((res) => setWorkload(res.data.workload))
      .catch(() => {});
  }, [currentOrg]);

  const loadTickets = useCallback(async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const params = {
        page,
        limit: 10,
        ...(queue === "unassigned" && { queue: "unassigned" }),
        ...(search.trim() && { search: search.trim() }),
        ...(statusFilter && { status: statusFilter }),
        ...(priorityFilter && { priority: priorityFilter }),
      };
      const res = await api.get("/agents/me/tickets", { params });
      setTickets(res.data.tickets || []);
      setPagination(res.data.pagination || { total: 0, page: 1, limit: 10, totalPages: 1 });
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg, page, queue, search, statusFilter, priorityFilter]);

  useEffect(() => {
    loadTickets();
  }, [loadTickets]);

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
    {
      key: "customer",
      header: "Customer",
      render: (t) => t.customer?.name || "—",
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
      key: "updatedAt",
      header: "Updated",
      render: (t) => new Date(t.updatedAt).toLocaleDateString(),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Agent workspace — {user?.name}
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            Live workload and ticket queue for{" "}
            <span className="font-medium text-ink-700">{currentOrg?.name}</span>.
          </p>
        </div>
        {workload && (
          <Badge tone={workloadTone[workload.workloadLevel] || "neutral"} withDot>
            Workload: {workload.workloadLevel} ({workload.active} active)
          </Badge>
        )}
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard
          label="Total assigned"
          value={workload?.totalAssigned ?? 0}
          icon={Ticket}
          isLoading={!workload}
        />
        <StatCard
          label="Open"
          value={workload?.open ?? 0}
          icon={Inbox}
          tone="brand"
          isLoading={!workload}
        />
        <StatCard
          label="In progress"
          value={workload?.inProgress ?? 0}
          icon={Clock}
          tone="amber"
          isLoading={!workload}
        />
        <StatCard
          label="Waiting customer"
          value={workload?.waitingForCustomer ?? 0}
          icon={Hourglass}
          tone="amber"
          isLoading={!workload}
        />
        <StatCard
          label="Resolved"
          value={workload?.resolved ?? 0}
          icon={CheckCircle2}
          tone="green"
          isLoading={!workload}
        />
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      <Card
        title={queue === "assigned" ? "My assigned tickets" : "Unassigned ticket queue"}
        description={`${pagination.total} ticket${pagination.total === 1 ? "" : "s"}`}
        actions={
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant={queue === "assigned" ? "primary" : "secondary"}
              onClick={() => {
                setQueue("assigned");
                setPage(1);
              }}
            >
              Assigned to me
            </Button>
            <Button
              size="sm"
              variant={queue === "unassigned" ? "primary" : "secondary"}
              onClick={() => {
                setQueue("unassigned");
                setPage(1);
              }}
            >
              Unassigned queue
            </Button>
          </div>
        }
        padded={false}
      >
        <div className="grid gap-3 border-b border-slate-200/60 px-5 py-4 sm:grid-cols-3">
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
        </div>

        <Table
          columns={columns}
          rows={tickets}
          isLoading={isLoading}
          emptyTitle={queue === "assigned" ? "No assigned tickets" : "No unassigned tickets"}
          emptyDescription="Tickets matching your filters will appear here."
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
    </div>
  );
}

export default AgentDashboardPage;

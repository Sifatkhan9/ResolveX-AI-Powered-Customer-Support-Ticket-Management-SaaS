import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Ticket,
  CheckCircle2,
  Clock,
  Timer,
  Download,
  Building2,
  TrendingUp,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage } from "../services/api.js";
import {
  STATUS_OPTIONS,
  PRIORITY_OPTIONS,
  STATUS_LABELS,
  PRIORITY_LABELS,
} from "../utils/ticketMeta.js";
import Card from "../components/ui/Card.jsx";
import StatCard from "../components/ui/StatCard.jsx";
import Table from "../components/ui/Table.jsx";
import Button from "../components/ui/Button.jsx";
import EmptyState from "../components/ui/EmptyState.jsx";
import Spinner from "../components/ui/Spinner.jsx";

const STATUS_COLORS = {
  OPEN: "#6366f1",
  IN_PROGRESS: "#f59e0b",
  WAITING_FOR_CUSTOMER: "#a855f7",
  RESOLVED: "#10b981",
  CLOSED: "#64748b",
};

const PRIORITY_COLORS = {
  LOW: "#94a3b8",
  MEDIUM: "#6366f1",
  HIGH: "#f59e0b",
  CRITICAL: "#ef4444",
};

function formatMinutes(minutes) {
  if (minutes === null || minutes === undefined) return "N/A";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rem = Math.round(minutes % 60);
  return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
}

function ChartEmpty({ text = "No data for the selected filters." }) {
  return <p className="py-12 text-center text-xs text-ink-500">{text}</p>;
}

function AnalyticsPage() {
  const { currentOrg, effectiveRole } = useAuth();
  const isAdmin = effectiveRole === "ADMIN";
  const isStaff = effectiveRole === "ADMIN" || effectiveRole === "AGENT";

  const [range, setRange] = useState("30d");
  const [customFrom, setCustomFrom] = useState("");
  const [customTo, setCustomTo] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priorityFilter, setPriorityFilter] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [agentFilter, setAgentFilter] = useState("");

  const [categories, setCategories] = useState([]);
  const [orgAgents, setOrgAgents] = useState([]);

  const [overview, setOverview] = useState(null);
  const [overTime, setOverTime] = useState([]);
  const [byStatus, setByStatus] = useState([]);
  const [byPriority, setByPriority] = useState([]);
  const [byCategory, setByCategory] = useState([]);
  const [agentPerf, setAgentPerf] = useState([]);
  const [resolutionTimes, setResolutionTimes] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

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
            (m) => m.role === "AGENT" || m.role === "ADMIN"
          );
          setOrgAgents(staff);
        })
        .catch(() => {});
    }
  }, [currentOrg, isAdmin]);

  const buildParams = useCallback(() => {
    const params = { range };
    if (range === "custom") {
      if (customFrom) params.from = customFrom;
      if (customTo) params.to = customTo;
    }
    if (statusFilter) params.status = statusFilter;
    if (priorityFilter) params.priority = priorityFilter;
    if (categoryFilter) params.categoryId = categoryFilter;
    if (isAdmin && agentFilter) params.assignedAgentId = agentFilter;
    return params;
  }, [range, customFrom, customTo, statusFilter, priorityFilter, categoryFilter, isAdmin, agentFilter]);

  const loadAnalytics = useCallback(async () => {
    if (!currentOrg) return;
    if (range === "custom" && (!customFrom || !customTo)) return;

    setIsLoading(true);
    setErrorMessage("");
    const params = buildParams();

    try {
      const requests = [
        api.get("/analytics/overview", { params }),
        api.get("/analytics/tickets-over-time", { params }),
        api.get("/analytics/tickets-by-status", { params }),
        api.get("/analytics/tickets-by-priority", { params }),
        api.get("/analytics/tickets-by-category", { params }),
      ];
      if (isStaff) {
        requests.push(
          api.get("/analytics/agent-performance", { params }),
          api.get("/analytics/resolution-times", { params })
        );
      }

      const results = await Promise.all(requests);
      setOverview(results[0].data.overview);
      setOverTime(results[1].data.series || []);
      setByStatus(
        (results[2].data.items || []).map((i) => ({
          ...i,
          label: STATUS_LABELS[i.status] || i.status,
        }))
      );
      setByPriority(
        (results[3].data.items || []).map((i) => ({
          ...i,
          label: PRIORITY_LABELS[i.priority] || i.priority,
        }))
      );
      setByCategory(results[4].data.items || []);

      if (isStaff) {
        setAgentPerf(results[5].data.agents || []);
        setResolutionTimes(
          (results[6].data.items || []).map((i) => ({
            ...i,
            label: PRIORITY_LABELS[i.priority] || i.priority,
          }))
        );
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg, range, customFrom, customTo, buildParams, isStaff]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (!currentOrg) {
    return (
      <Card>
        <EmptyState
          icon={Building2}
          title="No active organization"
          description="Create or join an organization to view analytics."
          action={
            <Link to="/onboarding">
              <Button>Go to onboarding</Button>
            </Link>
          }
        />
      </Card>
    );
  }

  const exportQuery = new URLSearchParams(buildParams()).toString();

  const agentColumns = [
    {
      key: "agentName",
      header: "Agent",
      render: (a) => (
        <div>
          <p className="font-medium text-ink-900">{a.agentName}</p>
          <p className="text-xs text-ink-500">{a.agentEmail}</p>
        </div>
      ),
    },
    { key: "assigned", header: "Assigned" },
    { key: "open", header: "Open" },
    { key: "inProgress", header: "In Progress" },
    { key: "resolved", header: "Resolved" },
    {
      key: "avgFirstResponseMinutes",
      header: "Avg First Response",
      render: (a) => formatMinutes(a.avgFirstResponseMinutes),
    },
    {
      key: "avgResolutionMinutes",
      header: "Avg Resolution",
      render: (a) => formatMinutes(a.avgResolutionMinutes),
    },
  ];

  const subtitle = isAdmin
    ? `Organization-wide performance metrics for ${currentOrg.name}`
    : isStaff
    ? `Your personal agent performance metrics in ${currentOrg.name}`
    : `Your personal ticket statistics in ${currentOrg.name}`;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Analytics &amp; reporting</h2>
          <p className="mt-1 text-sm text-ink-500">{subtitle}</p>
        </div>
        {isStaff && (
          <a href={`/api/analytics/export?${exportQuery}`}>
            <Button variant="secondary" icon={Download}>
              Export CSV
            </Button>
          </a>
        )}
      </div>

      {/* Filters */}
      <Card>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <select
            aria-label="Date range"
            value={range}
            onChange={(e) => setRange(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
          >
            <option value="today">Today</option>
            <option value="7d">Last 7 days</option>
            <option value="30d">Last 30 days</option>
            <option value="90d">Last 90 days</option>
            <option value="all">All time</option>
            <option value="custom">Custom range</option>
          </select>

          <select
            aria-label="Status filter"
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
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
            aria-label="Priority filter"
            value={priorityFilter}
            onChange={(e) => setPriorityFilter(e.target.value)}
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
            aria-label="Category filter"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="h-10 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
          >
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>

          {isAdmin && (
            <select
              aria-label="Agent filter"
              value={agentFilter}
              onChange={(e) => setAgentFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
            >
              <option value="">All agents</option>
              {orgAgents.map((m) => (
                <option key={m.user.id} value={m.user.id}>
                  {m.user.name}
                </option>
              ))}
            </select>
          )}
        </div>

        {range === "custom" && (
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <label className="text-xs font-medium text-ink-600">
              From:
              <input
                type="date"
                value={customFrom}
                onChange={(e) => setCustomFrom(e.target.value)}
                className="ml-2 h-9 rounded-lg border border-slate-200 bg-white/80 px-2.5 text-xs text-ink-900"
              />
            </label>
            <label className="text-xs font-medium text-ink-600">
              To:
              <input
                type="date"
                value={customTo}
                onChange={(e) => setCustomTo(e.target.value)}
                className="ml-2 h-9 rounded-lg border border-slate-200 bg-white/80 px-2.5 text-xs text-ink-900"
              />
            </label>
          </div>
        )}
      </Card>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      {/* KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total tickets"
          value={overview?.total ?? 0}
          icon={Ticket}
          isLoading={isLoading}
          footer={`${overview?.open ?? 0} open · ${overview?.inProgress ?? 0} in progress`}
        />
        <StatCard
          label="Resolved & closed"
          value={(overview?.resolved ?? 0) + (overview?.closed ?? 0)}
          icon={CheckCircle2}
          tone="green"
          isLoading={isLoading}
          footer={`${overview?.resolutionRate ?? 0}% resolution rate`}
        />
        {isStaff ? (
          <>
            <StatCard
              label="Avg first response"
              value={formatMinutes(overview?.avgFirstResponseMinutes)}
              icon={Clock}
              tone="brand"
              isLoading={isLoading}
              footer="Creation to first public reply"
            />
            <StatCard
              label="Avg resolution time"
              value={formatMinutes(overview?.avgResolutionMinutes)}
              icon={Timer}
              tone="amber"
              isLoading={isLoading}
              footer="Resolved tickets only"
            />
          </>
        ) : (
          <>
            <StatCard
              label="Open tickets"
              value={overview?.open ?? 0}
              icon={TrendingUp}
              tone="brand"
              isLoading={isLoading}
            />
            <StatCard
              label="Closed tickets"
              value={overview?.closed ?? 0}
              icon={CheckCircle2}
              tone="amber"
              isLoading={isLoading}
            />
          </>
        )}
      </div>

      {isLoading ? (
        <div className="flex justify-center py-12">
          <Spinner label="Loading charts..." />
        </div>
      ) : (
        <>
          {/* Trend + Status */}
          <div className="grid gap-6 lg:grid-cols-3">
            <Card title="Ticket volume over time" description="Daily created vs resolved tickets" className="lg:col-span-2">
              {overTime.length === 0 ? (
                <ChartEmpty />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={overTime}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="date" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip />
                      <Legend />
                      <Line type="monotone" dataKey="created" name="Created" stroke="#4f46e5" strokeWidth={2} />
                      <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={2} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card title="Tickets by status" description="Distribution across lifecycle states">
              {byStatus.length === 0 ? (
                <ChartEmpty />
              ) : (
                <div className="h-72">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={byStatus}
                        dataKey="count"
                        nameKey="label"
                        innerRadius={52}
                        outerRadius={84}
                        paddingAngle={3}
                      >
                        {byStatus.map((entry) => (
                          <Cell key={entry.status} fill={STATUS_COLORS[entry.status] || "#6366f1"} />
                        ))}
                      </Pie>
                      <Tooltip />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Priority + Category */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Card title="Tickets by priority">
              {byPriority.length === 0 ? (
                <ChartEmpty />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byPriority}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Tickets" radius={[6, 6, 0, 0]}>
                        {byPriority.map((entry) => (
                          <Cell key={entry.priority} fill={PRIORITY_COLORS[entry.priority] || "#6366f1"} />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>

            <Card title="Tickets by category">
              {byCategory.length === 0 ? (
                <ChartEmpty />
              ) : (
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={byCategory}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                      <XAxis dataKey="categoryName" tick={{ fontSize: 11, fill: "#64748b" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                      <Tooltip />
                      <Bar dataKey="count" name="Tickets" fill="#6366f1" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </Card>
          </div>

          {/* Staff-only: Resolution Times + Agent Performance */}
          {isStaff && (
            <>
              <div className="grid gap-6 lg:grid-cols-2">
                <Card title="Average resolution time by priority (minutes)">
                  {resolutionTimes.length === 0 ? (
                    <ChartEmpty text="No resolved tickets in this period yet." />
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={resolutionTimes}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="label" tick={{ fontSize: 11, fill: "#64748b" }} />
                          <YAxis tick={{ fontSize: 11, fill: "#64748b" }} />
                          <Tooltip />
                          <Bar dataKey="avgResolutionMinutes" name="Avg Minutes" fill="#8b5cf6" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card>

                <Card title="Agent performance comparison">
                  {agentPerf.length === 0 ? (
                    <ChartEmpty text="No assigned agent tickets in this period." />
                  ) : (
                    <div className="h-64">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={agentPerf}>
                          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                          <XAxis dataKey="agentName" tick={{ fontSize: 11, fill: "#64748b" }} />
                          <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: "#64748b" }} />
                          <Tooltip />
                          <Legend />
                          <Bar dataKey="assigned" name="Assigned" fill="#6366f1" radius={[6, 6, 0, 0]} />
                          <Bar dataKey="resolved" name="Resolved" fill="#10b981" radius={[6, 6, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  )}
                </Card>
              </div>

              <Card title="Agent performance breakdown" padded={false}>
                <Table
                  columns={agentColumns}
                  rows={agentPerf.map((a) => ({ ...a, id: a.agentId }))}
                  emptyTitle="No agent metrics yet"
                  emptyDescription="Assign tickets to agents to track response and resolution metrics."
                />
              </Card>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default AnalyticsPage;

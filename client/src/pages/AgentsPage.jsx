import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router";
import {
  UserPlus,
  Mail,
  Copy,
  Check,
  XCircle,
  Search,
  Users,
  UserCheck,
  Clock,
  Flame,
  Eye,
  Trash2,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage, getFieldErrors } from "../services/api.js";
import { STATUS_TONE, PRIORITY_TONE, STATUS_LABELS, PRIORITY_LABELS } from "../utils/ticketMeta.js";
import Card from "../components/ui/Card.jsx";
import StatCard from "../components/ui/StatCard.jsx";
import Table from "../components/ui/Table.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";
import Modal from "../components/ui/Modal.jsx";
import Spinner from "../components/ui/Spinner.jsx";

const inviteTone = { PENDING: "amber", ACCEPTED: "green", REVOKED: "neutral" };
const workloadTone = { LOW: "green", MEDIUM: "amber", HIGH: "rose" };

function AgentsPage() {
  const { currentOrg } = useAuth();
  const [agents, setAgents] = useState([]);
  const [summary, setSummary] = useState({
    totalAgents: 0,
    activeAgents: 0,
    pendingInvitations: 0,
    highWorkloadAgents: 0,
  });
  const [invitations, setInvitations] = useState([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  // Invite modal state
  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("AGENT");
  const [inviteErrors, setInviteErrors] = useState({});
  const [inviteFormError, setInviteFormError] = useState("");
  const [isSending, setIsSending] = useState(false);
  const [latestDevLink, setLatestDevLink] = useState("");
  const [copiedLink, setCopiedLink] = useState(false);

  // Agent detail modal state
  const [selectedAgent, setSelectedAgent] = useState(null);
  const [isDetailOpen, setIsDetailOpen] = useState(false);
  const [isDetailLoading, setIsDetailLoading] = useState(false);

  const loadData = useCallback(async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [agentsRes, invitesRes] = await Promise.all([
        api.get("/organizations/current/agents", {
          params: {
            ...(search.trim() && { search: search.trim() }),
            ...(statusFilter && { status: statusFilter }),
          },
        }),
        api.get("/organizations/current/invitations"),
      ]);
      setAgents(agentsRes.data.agents || []);
      if (agentsRes.data.summary) setSummary(agentsRes.data.summary);
      setInvitations(invitesRes.data.invitations || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg, search, statusFilter]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleInviteSubmit(event) {
    event.preventDefault();
    setInviteFormError("");
    setInviteErrors({});
    setLatestDevLink("");
    setIsSending(true);

    try {
      const res = await api.post("/organizations/current/invitations", {
        email: inviteEmail,
        role: inviteRole,
      });
      setInviteEmail("");
      if (res.data.devInviteLink) {
        setLatestDevLink(`${window.location.origin}${res.data.devInviteLink}`);
      } else {
        setIsInviteOpen(false);
      }
      await loadData();
    } catch (error) {
      setInviteErrors(getFieldErrors(error));
      setInviteFormError(getErrorMessage(error));
    } finally {
      setIsSending(false);
    }
  }

  async function handleStatusToggle(agent) {
    setErrorMessage("");
    const nextStatus = agent.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      await api.patch(`/organizations/current/agents/${agent.userId}/status`, { status: nextStatus });
      await loadData();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  async function handleRemoveAgent(agent) {
    setErrorMessage("");
    try {
      await api.delete(`/organizations/current/agents/${agent.userId}`);
      await loadData();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  async function openAgentDetail(agent) {
    setIsDetailOpen(true);
    setIsDetailLoading(true);
    setSelectedAgent(null);
    try {
      const res = await api.get(`/organizations/current/agents/${agent.userId}`);
      setSelectedAgent(res.data.agent);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
      setIsDetailOpen(false);
    } finally {
      setIsDetailLoading(false);
    }
  }

  async function handleRevoke(invitationId) {
    setErrorMessage("");
    try {
      await api.post(`/organizations/current/invitations/${invitationId}/revoke`);
      await loadData();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  function copyDevLink() {
    navigator.clipboard.writeText(latestDevLink);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2000);
  }

  const agentColumns = [
    {
      key: "name",
      header: "Agent",
      render: (a) => (
        <div>
          <p className="font-medium text-ink-900">{a.user.name}</p>
          <p className="text-xs text-ink-500">{a.user.email}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (a) => (
        <Badge tone={a.status === "ACTIVE" ? "green" : "rose"} withDot>
          {a.status}
        </Badge>
      ),
    },
    {
      key: "assigned",
      header: "Assigned Tickets",
      render: (a) => (
        <span className="text-sm text-ink-800">
          <span className="font-semibold">{a.workload.active}</span> active /{" "}
          {a.workload.totalAssigned} total
        </span>
      ),
    },
    {
      key: "workload",
      header: "Workload",
      render: (a) => (
        <Badge tone={workloadTone[a.workload.workloadLevel] || "neutral"}>
          {a.workload.workloadLevel}
        </Badge>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      render: (a) => (
        <div className="flex items-center gap-1.5">
          <Button size="sm" variant="ghost" icon={Eye} onClick={() => openAgentDetail(a)}>
            Details
          </Button>
          <Button size="sm" variant="secondary" onClick={() => handleStatusToggle(a)}>
            {a.status === "ACTIVE" ? "Suspend" : "Activate"}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={Trash2}
            aria-label={`Remove ${a.user.name}`}
            onClick={() => handleRemoveAgent(a)}
          />
        </div>
      ),
    },
  ];

  const inviteColumns = [
    { key: "email", header: "Email" },
    {
      key: "role",
      header: "Role",
      render: (inv) => <Badge tone="brand">{inv.role}</Badge>,
    },
    {
      key: "status",
      header: "Status",
      render: (inv) => (
        <Badge tone={inviteTone[inv.status] || "neutral"} withDot>
          {inv.status}
        </Badge>
      ),
    },
    {
      key: "expiresAt",
      header: "Expires",
      render: (inv) => new Date(inv.expiresAt).toLocaleDateString(),
    },
    {
      key: "actions",
      header: "Actions",
      render: (inv) =>
        inv.status === "PENDING" ? (
          <Button size="sm" variant="ghost" icon={XCircle} onClick={() => handleRevoke(inv.id)}>
            Revoke
          </Button>
        ) : (
          <span className="text-xs text-ink-400">—</span>
        ),
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Agent management</h2>
          <p className="mt-1 text-sm text-ink-500">
            Monitor workloads, manage status, and invite support agents for{" "}
            <span className="font-medium text-ink-700">{currentOrg?.name}</span>.
          </p>
        </div>
        <Button
          icon={UserPlus}
          onClick={() => {
            setLatestDevLink("");
            setInviteFormError("");
            setIsInviteOpen(true);
          }}
        >
          Invite agent
        </Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total agents" value={summary.totalAgents} icon={Users} isLoading={isLoading} />
        <StatCard
          label="Active agents"
          value={summary.activeAgents}
          icon={UserCheck}
          tone="green"
          isLoading={isLoading}
        />
        <StatCard
          label="Pending invitations"
          value={summary.pendingInvitations}
          icon={Clock}
          tone="amber"
          isLoading={isLoading}
        />
        <StatCard
          label="High workload"
          value={summary.highWorkloadAgents}
          icon={Flame}
          tone="rose"
          footer="> 10 active tickets"
          isLoading={isLoading}
        />
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      <Card
        title="Support agents"
        description="Search or filter agents and inspect their live ticket workload"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            <Input
              placeholder="Search agents..."
              icon={Search}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-48"
            />
            <select
              aria-label="Filter agents by status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="h-10 rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
            >
              <option value="">All statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="SUSPENDED">Suspended</option>
            </select>
          </div>
        }
        padded={false}
      >
        <Table
          columns={agentColumns}
          rows={agents}
          isLoading={isLoading}
          emptyTitle="No agents found"
          emptyDescription="Invite your first support agent or clear your filters."
        />
      </Card>

      <Card
        title="Invitations"
        description="Invitation tokens are hashed in the database and never shown again after creation."
        padded={false}
      >
        <Table
          columns={inviteColumns}
          rows={invitations}
          isLoading={isLoading}
          emptyTitle="No invitations sent"
          emptyDescription="Invitations you create will appear here."
        />
      </Card>

      {/* Invite Agent Modal */}
      <Modal isOpen={isInviteOpen} onClose={() => setIsInviteOpen(false)} title="Invite support agent">
        <form onSubmit={handleInviteSubmit} noValidate className="space-y-4">
          {inviteFormError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
              {inviteFormError}
            </p>
          )}
          {latestDevLink && (
            <div className="space-y-2 rounded-xl border border-emerald-200 bg-emerald-50/90 p-3.5 text-xs text-emerald-800">
              <p className="font-semibold">Invitation created (development mode)</p>
              <p>Copy this one-time link now — it is hashed in the database and won&apos;t be shown again:</p>
              <div className="flex items-center gap-2">
                <input
                  readOnly
                  value={latestDevLink}
                  className="h-8 flex-1 rounded-md border border-emerald-200 bg-white px-2 font-mono text-[11px] text-ink-800"
                />
                <Button size="sm" variant="secondary" icon={copiedLink ? Check : Copy} onClick={copyDevLink}>
                  {copiedLink ? "Copied" : "Copy"}
                </Button>
              </div>
            </div>
          )}
          <Input
            label="Email address"
            type="email"
            placeholder="agent@company.com"
            icon={Mail}
            value={inviteEmail}
            onChange={(e) => setInviteEmail(e.target.value)}
            error={inviteErrors.email}
            required
          />
          <div>
            <label htmlFor="invite-role" className="mb-1.5 block text-sm font-medium text-ink-700">
              Role
            </label>
            <select
              id="invite-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white/70 px-3 text-sm text-ink-900 outline-none focus:border-brand-500"
            >
              <option value="AGENT">Support Agent</option>
              <option value="ADMIN">Company Admin</option>
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setIsInviteOpen(false)}>
              Close
            </Button>
            <Button type="submit" isLoading={isSending}>
              Send invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Agent Detail Modal */}
      <Modal
        isOpen={isDetailOpen}
        onClose={() => setIsDetailOpen(false)}
        title={selectedAgent ? `Agent: ${selectedAgent.user.name}` : "Agent details"}
        footer={<Button onClick={() => setIsDetailOpen(false)}>Close</Button>}
      >
        {isDetailLoading || !selectedAgent ? (
          <div className="flex justify-center py-8">
            <Spinner label="Loading agent details..." />
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between text-sm">
              <div>
                <p className="font-medium text-ink-900">{selectedAgent.user.email}</p>
                <p className="text-xs text-ink-500">
                  Joined {new Date(selectedAgent.joinedAt).toLocaleDateString()}
                </p>
              </div>
              <Badge tone={workloadTone[selectedAgent.workload.workloadLevel]}>
                {selectedAgent.workload.workloadLevel} WORKLOAD
              </Badge>
            </div>

            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl bg-white/70 p-2.5 text-center ring-1 ring-slate-200/70">
                <p className="text-[11px] text-ink-500">Open</p>
                <p className="text-lg font-semibold text-ink-900">{selectedAgent.workload.open}</p>
              </div>
              <div className="rounded-xl bg-white/70 p-2.5 text-center ring-1 ring-slate-200/70">
                <p className="text-[11px] text-ink-500">In Progress</p>
                <p className="text-lg font-semibold text-ink-900">{selectedAgent.workload.inProgress}</p>
              </div>
              <div className="rounded-xl bg-white/70 p-2.5 text-center ring-1 ring-slate-200/70">
                <p className="text-[11px] text-ink-500">Waiting</p>
                <p className="text-lg font-semibold text-ink-900">
                  {selectedAgent.workload.waitingForCustomer}
                </p>
              </div>
              <div className="rounded-xl bg-white/70 p-2.5 text-center ring-1 ring-slate-200/70">
                <p className="text-[11px] text-ink-500">Resolved</p>
                <p className="text-lg font-semibold text-ink-900">{selectedAgent.workload.resolved}</p>
              </div>
            </div>

            <div>
              <h3 className="mb-2 text-xs font-semibold tracking-wide text-ink-500 uppercase">
                Assigned tickets ({selectedAgent.assignedTickets.length})
              </h3>
              {selectedAgent.assignedTickets.length === 0 ? (
                <p className="text-sm text-ink-500">No tickets assigned yet.</p>
              ) : (
                <ul className="max-h-52 space-y-2 overflow-y-auto">
                  {selectedAgent.assignedTickets.map((t) => (
                    <li
                      key={t.id}
                      className="flex items-center justify-between rounded-lg bg-white/70 px-3 py-2 text-xs ring-1 ring-slate-200/60"
                    >
                      <Link
                        to={`/tickets/${t.id}`}
                        onClick={() => setIsDetailOpen(false)}
                        className="truncate font-medium text-brand-700 hover:underline"
                      >
                        <span className="mr-1.5 font-mono">{t.ticketNumber}</span>
                        {t.subject}
                      </Link>
                      <div className="ml-2 flex shrink-0 items-center gap-1.5">
                        <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>
                        <Badge tone={STATUS_TONE[t.status]}>{STATUS_LABELS[t.status]}</Badge>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default AgentsPage;

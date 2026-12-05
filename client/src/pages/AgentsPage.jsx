import { useCallback, useEffect, useState } from "react";
import { UserPlus, Mail, Copy, Check, XCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage, getFieldErrors } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import Table from "../components/ui/Table.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";
import Modal from "../components/ui/Modal.jsx";

const inviteTone = { PENDING: "amber", ACCEPTED: "green", REVOKED: "neutral" };

function AgentsPage() {
  const { currentOrg } = useAuth();
  const [agents, setAgents] = useState([]);
  const [invitations, setInvitations] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [copiedId, setCopiedId] = useState(null);

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteRole, setInviteRole] = useState("AGENT");
  const [inviteErrors, setInviteErrors] = useState({});
  const [inviteFormError, setInviteFormError] = useState("");
  const [isSending, setIsSending] = useState(false);

  const loadData = useCallback(async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [agentsRes, invitesRes] = await Promise.all([
        api.get("/organizations/current/members?role=AGENT"),
        api.get("/organizations/current/invitations"),
      ]);
      setAgents(agentsRes.data.members || []);
      setInvitations(invitesRes.data.invitations || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  async function handleInviteSubmit(event) {
    event.preventDefault();
    setInviteFormError("");
    setInviteErrors({});
    setIsSending(true);

    try {
      await api.post("/organizations/current/invitations", {
        email: inviteEmail,
        role: inviteRole,
      });
      setInviteEmail("");
      setIsInviteOpen(false);
      await loadData();
    } catch (error) {
      setInviteErrors(getFieldErrors(error));
      setInviteFormError(getErrorMessage(error));
    } finally {
      setIsSending(false);
    }
  }

  async function handleRevoke(invitationId) {
    setErrorMessage("");
    try {
      await api.delete(`/organizations/current/invitations/${invitationId}`);
      await loadData();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  function copyInviteLink(invitation) {
    const link = `${window.location.origin}/invitations/accept?token=${invitation.token}`;
    navigator.clipboard.writeText(link);
    setCopiedId(invitation.id);
    setTimeout(() => setCopiedId(null), 2000);
  }

  const agentColumns = [
    {
      key: "name",
      header: "Agent",
      render: (m) => (
        <div>
          <p className="font-medium text-ink-900">{m.user.name}</p>
          <p className="text-xs text-ink-500">{m.user.email}</p>
        </div>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (m) => (
        <Badge tone={m.status === "ACTIVE" ? "green" : "rose"} withDot>
          {m.status}
        </Badge>
      ),
    },
    {
      key: "joined",
      header: "Joined",
      render: (m) => new Date(m.createdAt).toLocaleDateString(),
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
      key: "actions",
      header: "Actions",
      render: (inv) =>
        inv.status === "PENDING" ? (
          <div className="flex items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              icon={copiedId === inv.id ? Check : Copy}
              onClick={() => copyInviteLink(inv)}
            >
              {copiedId === inv.id ? "Copied" : "Copy link"}
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={XCircle}
              onClick={() => handleRevoke(inv.id)}
            >
              Revoke
            </Button>
          </div>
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
            Invite support agents and manage invitations for <span className="font-medium text-ink-700">{currentOrg?.name}</span>.
          </p>
        </div>
        <Button icon={UserPlus} onClick={() => setIsInviteOpen(true)}>
          Invite agent
        </Button>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      <Card title="Support agents" description={`${agents.length} active or suspended agents`} padded={false}>
        <Table
          columns={agentColumns}
          rows={agents}
          isLoading={isLoading}
          emptyTitle="No agents yet"
          emptyDescription="Invite your first support agent using the button above."
        />
      </Card>

      <Card
        title="Invitations"
        description="Copy the invite link to share with your teammate (email sending arrives in Phase 8)."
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

      <Modal
        isOpen={isInviteOpen}
        onClose={() => setIsInviteOpen(false)}
        title="Invite team member"
      >
        <form onSubmit={handleInviteSubmit} noValidate className="space-y-4">
          {inviteFormError && (
            <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
              {inviteFormError}
            </p>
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
              Cancel
            </Button>
            <Button type="submit" isLoading={isSending}>
              Create invitation
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

export default AgentsPage;

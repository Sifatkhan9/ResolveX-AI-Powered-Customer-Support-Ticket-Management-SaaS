import { useCallback, useEffect, useState } from "react";
import { Trash2, ShieldAlert } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import Table from "../components/ui/Table.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";

const roleTone = { ADMIN: "brand", AGENT: "amber", CUSTOMER: "green" };

function MembersPage() {
  const { currentOrg, effectiveRole, user } = useAuth();
  const [members, setMembers] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");

  const isAdmin = effectiveRole === "ADMIN";

  const loadMembers = useCallback(async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const response = await api.get("/organizations/current/members");
      setMembers(response.data.members || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg]);

  useEffect(() => {
    loadMembers();
  }, [loadMembers]);

  async function handleRoleChange(memberId, role) {
    setErrorMessage("");
    try {
      await api.patch(`/organizations/current/members/${memberId}`, { role });
      await loadMembers();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  async function handleStatusToggle(member) {
    setErrorMessage("");
    const nextStatus = member.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    try {
      await api.patch(`/organizations/current/members/${member.id}`, { status: nextStatus });
      await loadMembers();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  async function handleRemove(memberId) {
    setErrorMessage("");
    try {
      await api.delete(`/organizations/current/members/${memberId}`);
      await loadMembers();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    }
  }

  const columns = [
    {
      key: "name",
      header: "Member",
      render: (m) => (
        <div>
          <p className="font-medium text-ink-900">
            {m.user.name} {m.user.id === user?.id && <span className="text-xs text-ink-400">(You)</span>}
          </p>
          <p className="text-xs text-ink-500">{m.user.email}</p>
        </div>
      ),
    },
    {
      key: "role",
      header: "Role",
      render: (m) =>
        isAdmin ? (
          <select
            aria-label={`Role for ${m.user.name}`}
            value={m.role}
            onChange={(e) => handleRoleChange(m.id, e.target.value)}
            className="rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1 text-xs font-medium text-ink-800 outline-none focus:border-brand-500"
          >
            <option value="ADMIN">ADMIN</option>
            <option value="AGENT">AGENT</option>
            <option value="CUSTOMER">CUSTOMER</option>
          </select>
        ) : (
          <Badge tone={roleTone[m.role] || "neutral"}>{m.role}</Badge>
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
    ...(isAdmin
      ? [
          {
            key: "actions",
            header: "Actions",
            render: (m) => (
              <div className="flex items-center gap-2">
                <Button size="sm" variant="secondary" onClick={() => handleStatusToggle(m)}>
                  {m.status === "ACTIVE" ? "Suspend" : "Activate"}
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={Trash2}
                  aria-label={`Remove ${m.user.name}`}
                  onClick={() => handleRemove(m.id)}
                />
              </div>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-2xl font-semibold tracking-tight">Organization members</h2>
        <p className="mt-1 text-sm text-ink-500">
          People with access to <span className="font-medium text-ink-700">{currentOrg?.name}</span>.
        </p>
      </div>

      {errorMessage && (
        <p role="alert" className="flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
          {errorMessage}
        </p>
      )}

      <Card title="Members" description={`${members.length} total`} padded={false}>
        <Table
          columns={columns}
          rows={members}
          isLoading={isLoading}
          emptyTitle="No members found"
          emptyDescription="Invite agents or customers to collaborate in this workspace."
        />
      </Card>
    </div>
  );
}

export default MembersPage;

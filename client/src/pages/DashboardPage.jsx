import { useEffect, useState } from "react";
import { Link } from "react-router";
import {
  Server,
  Database,
  Clock,
  Ticket,
  Palette,
  Mail,
  Building2,
  Flame,
  Frown,
  Sparkles,
} from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage } from "../services/api.js";
import { STATUS_TONE, PRIORITY_TONE, STATUS_LABELS, PRIORITY_LABELS } from "../utils/ticketMeta.js";
import Card from "../components/ui/Card.jsx";
import StatCard from "../components/ui/StatCard.jsx";
import Table from "../components/ui/Table.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Input from "../components/ui/Input.jsx";
import Modal from "../components/ui/Modal.jsx";

const ticketColumns = [
  {
    key: "ticketNumber",
    header: "Ticket",
    render: (t) => (
      <Link to={`/tickets/${t.id}`} className="font-medium text-brand-700 hover:underline">
        <span className="mr-2 font-mono text-xs">{t.ticketNumber}</span>
        {t.subject}
      </Link>
    ),
  },
  {
    key: "customer",
    header: "Customer",
    render: (t) => t.customer?.name || "—",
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
    key: "priority",
    header: "Priority",
    render: (t) => <Badge tone={PRIORITY_TONE[t.priority]}>{PRIORITY_LABELS[t.priority]}</Badge>,
  },
];

function formatUptime(totalSeconds) {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return hours > 0 ? `${hours}h ${minutes}m` : `${minutes}m ${totalSeconds % 60}s`;
}

function DashboardPage() {
  const { user, effectiveRole, currentOrg } = useAuth();
  const [health, setHealth] = useState(null);
  const [recentTickets, setRecentTickets] = useState([]);
  const [aiInsights, setAiInsights] = useState(null);
  const [isTicketsLoading, setIsTicketsLoading] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);

  const isStaff = effectiveRole === "ADMIN" || effectiveRole === "AGENT";

  useEffect(() => {
    if (!currentOrg) {
      setRecentTickets([]);
      setAiInsights(null);
      return;
    }
    setIsTicketsLoading(true);
    api
      .get("/tickets", { params: { limit: 5, page: 1 } })
      .then((res) => setRecentTickets(res.data.tickets || []))
      .catch(() => setRecentTickets([]))
      .finally(() => setIsTicketsLoading(false));

    if (isStaff) {
      api
        .get("/ai/insights")
        .then((res) => setAiInsights(res.data))
        .catch(() => setAiInsights(null));
    }
  }, [currentOrg, isStaff]);

  useEffect(() => {
    async function loadHealth() {
      try {
        const response = await api.get("/health");
        setHealth(response.data);
      } catch (error) {
        // A 503 still carries a useful body (API up, database down).
        if (error.response?.data?.status) {
          setHealth(error.response.data);
        } else {
          setErrorMessage(getErrorMessage(error));
        }
      } finally {
        setIsLoading(false);
      }
    }

    loadHealth();
  }, []);

  const isApiOnline = Boolean(health);
  const isDatabaseConnected = health?.database === "connected";

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">
            Welcome back, {user?.name || "there"}
          </h2>
          <p className="mt-1 text-sm text-ink-500">
            Signed in as <span className="font-medium text-ink-700">{effectiveRole}</span>
            {currentOrg ? ` in ${currentOrg.name}` : ` (${user?.email})`}.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!currentOrg && (
            <Link to="/onboarding">
              <Button icon={Building2}>Create or join organization</Button>
            </Link>
          )}
          <Button variant="secondary" icon={Palette} onClick={() => setIsPreviewOpen(true)}>
            Design system
          </Button>
        </div>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/80 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard
          label="API server"
          icon={Server}
          tone={isApiOnline ? "green" : "rose"}
          isLoading={isLoading}
          value={isApiOnline ? "Online" : "Offline"}
          footer="Express health check"
        />
        <StatCard
          label="Database"
          icon={Database}
          tone={isDatabaseConnected ? "green" : "amber"}
          isLoading={isLoading}
          value={isDatabaseConnected ? "Connected" : "Unavailable"}
          footer="PostgreSQL via Prisma"
        />
        <StatCard
          label="Server uptime"
          icon={Clock}
          isLoading={isLoading}
          value={isApiOnline ? formatUptime(health.uptimeSeconds) : "—"}
          footer={health ? `Checked ${new Date(health.timestamp).toLocaleTimeString()}` : "Not available"}
        />
      </div>

      {isStaff && aiInsights && (
        <div className="grid gap-4 sm:grid-cols-3">
          <StatCard
            label="AI critical recommended"
            icon={Flame}
            tone="rose"
            value={aiInsights.summary.criticalRecommended}
            footer="Tickets flagged CRITICAL by AI"
          />
          <StatCard
            label="Negative sentiment"
            icon={Frown}
            tone="amber"
            value={aiInsights.summary.negativeSentiment}
            footer="Customer messages needing care"
          />
          <StatCard
            label="Pending AI review"
            icon={Sparkles}
            tone="brand"
            value={aiInsights.summary.pendingReview}
            footer="Priority recommendations awaiting decision"
          />
        </div>
      )}

      <Card
        title="Recent tickets"
        description="The latest support requests across your workspace"
        actions={
          currentOrg && (
            <Link to="/tickets">
              <Button size="sm" variant="secondary">
                View all
              </Button>
            </Link>
          )
        }
        padded={false}
      >
        <Table
          columns={ticketColumns}
          rows={recentTickets}
          isLoading={isTicketsLoading}
          emptyTitle="No tickets yet"
          emptyDescription="When customers submit support requests, they will appear here."
        />
      </Card>

      <DesignSystemModal isOpen={isPreviewOpen} onClose={() => setIsPreviewOpen(false)} />
    </div>
  );
}

// Small preview of the shared UI components, useful while building the design system.
function DesignSystemModal({ isOpen, onClose }) {
  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Design system preview"
      footer={<Button onClick={onClose}>Done</Button>}
    >
      <div className="space-y-5">
        <div className="flex flex-wrap gap-2">
          <Button size="sm">Primary</Button>
          <Button size="sm" variant="secondary">Secondary</Button>
          <Button size="sm" variant="ghost">Ghost</Button>
          <Button size="sm" variant="danger">Danger</Button>
          <Button size="sm" isLoading>Saving</Button>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge tone="brand" withDot>Open</Badge>
          <Badge tone="amber" withDot>Pending</Badge>
          <Badge tone="green" withDot>Resolved</Badge>
          <Badge tone="rose">Urgent</Badge>
          <Badge>Closed</Badge>
        </div>
        <Input label="Email" type="email" placeholder="you@company.com" icon={Mail} hint="We never share your email." />
        <Input label="Ticket title" placeholder="Describe the issue" error="Title is required" icon={Ticket} />
      </div>
    </Modal>
  );
}

export default DashboardPage;

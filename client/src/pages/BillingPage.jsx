import { useCallback, useEffect, useState } from "react";
import { CreditCard, Check, Sparkles, AlertTriangle, XCircle } from "lucide-react";
import { useAuth } from "../context/AuthContext.jsx";
import api, { getErrorMessage } from "../services/api.js";
import Card from "../components/ui/Card.jsx";
import Badge from "../components/ui/Badge.jsx";
import Button from "../components/ui/Button.jsx";
import Table from "../components/ui/Table.jsx";
import Spinner from "../components/ui/Spinner.jsx";

const statusTone = {
  ACTIVE: "green",
  TRIALING: "brand",
  PAST_DUE: "amber",
  CANCELED: "neutral",
  EXPIRED: "rose",
};

const paymentTone = {
  SUCCEEDED: "green",
  PENDING: "amber",
  FAILED: "rose",
  REFUNDED: "neutral",
};

const FEATURE_LABELS = [
  { key: "basicTicketing", label: "Core ticket management" },
  { key: "basicAnalytics", label: "Basic analytics" },
  { key: "advancedAnalytics", label: "Advanced analytics & CSV export" },
  { key: "aiClassification", label: "AI ticket classification" },
  { key: "aiReplySuggestions", label: "AI response suggestions" },
  { key: "emailNotifications", label: "Email notifications" },
  { key: "prioritySupport", label: "Priority support" },
];

function UsageBar({ label, used, limit, remaining }) {
  const pct = limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 0;
  const barColor = pct >= 90 ? "bg-rose-500" : pct >= 75 ? "bg-amber-500" : "bg-brand-600";

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-xs">
        <span className="font-medium text-ink-800">{label}</span>
        <span className="text-ink-500">
          <strong className="text-ink-900">{used}</strong> / {limit} ({remaining} remaining)
        </span>
      </div>
      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80">
        <div className={`h-full rounded-full transition-all ${barColor}`} style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function BillingPage() {
  const { currentOrg } = useAuth();
  const [plans, setPlans] = useState([]);
  const [subscription, setSubscription] = useState(null);
  const [usage, setUsage] = useState(null);
  const [payments, setPayments] = useState([]);
  const [livePaymentsEnabled, setLivePaymentsEnabled] = useState(false);

  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [busyPlan, setBusyPlan] = useState(null);
  const [isCanceling, setIsCanceling] = useState(false);

  const loadBilling = useCallback(async () => {
    if (!currentOrg) return;
    setIsLoading(true);
    setErrorMessage("");
    try {
      const [plansRes, currentRes, usageRes, historyRes] = await Promise.all([
        api.get("/subscriptions/plans"),
        api.get("/subscriptions/current"),
        api.get("/subscriptions/usage"),
        api.get("/subscriptions/history"),
      ]);
      setPlans(plansRes.data.plans || []);
      setLivePaymentsEnabled(Boolean(plansRes.data.livePaymentsEnabled));
      setSubscription(currentRes.data.subscription);
      setUsage(usageRes.data.usage);
      setPayments(historyRes.data.payments || []);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [currentOrg]);

  useEffect(() => {
    loadBilling();
  }, [loadBilling]);

  async function handlePlanChange(planCode) {
    setErrorMessage("");
    setSuccessMessage("");
    setBusyPlan(planCode);
    try {
      const res = await api.post("/subscriptions/upgrade", { planCode });
      setSuccessMessage(
        `Switched to ${res.data.subscription.plan.name} plan.${
          res.data.payment?.isSimulated ? " (Simulated development payment recorded)" : ""
        }`
      );
      await loadBilling();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setBusyPlan(null);
    }
  }

  async function handleCancel() {
    setErrorMessage("");
    setSuccessMessage("");
    setIsCanceling(true);
    try {
      await api.post("/subscriptions/cancel");
      setSuccessMessage("Subscription canceled. Free plan limits will apply.");
      await loadBilling();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsCanceling(false);
    }
  }

  const paymentColumns = [
    {
      key: "createdAt",
      header: "Date",
      render: (p) => new Date(p.createdAt).toLocaleString(),
    },
    {
      key: "amount",
      header: "Amount",
      render: (p) => (
        <span className="font-semibold text-ink-900">
          ${p.amount.toFixed(2)} {p.currency}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (p) => (
        <Badge tone={paymentTone[p.status] || "neutral"} withDot>
          {p.status}
        </Badge>
      ),
    },
    {
      key: "paymentProvider",
      header: "Provider",
      render: (p) => (
        <span className="text-xs text-ink-600">
          {p.paymentProvider} {p.isSimulated && <Badge tone="amber">Simulated</Badge>}
        </span>
      ),
    },
    {
      key: "providerReference",
      header: "Reference",
      render: (p) => <span className="font-mono text-xs text-ink-500">{p.providerReference}</span>,
    },
  ];

  if (isLoading) {
    return (
      <div className="flex justify-center py-16">
        <Spinner size="lg" label="Loading billing details..." />
      </div>
    );
  }

  const currentCode = subscription?.plan?.code;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight">Subscription &amp; billing</h2>
          <p className="mt-1 text-sm text-ink-500">
            Manage plan limits, track usage, and view billing history for{" "}
            <span className="font-medium text-ink-700">{currentOrg?.name}</span>.
          </p>
        </div>
        {!livePaymentsEnabled && (
          <Badge tone="amber">Development mode · Simulated payments</Badge>
        )}
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-sm text-emerald-700">
          {successMessage}
        </p>
      )}

      {/* Current Subscription + Usage Dashboard */}
      <div className="grid gap-6 lg:grid-cols-2">
        <Card
          title="Current subscription"
          description="Active billing plan and renewal details"
          actions={
            subscription && (
              <Badge tone={statusTone[subscription.status] || "neutral"} withDot>
                {subscription.status}
              </Badge>
            )
          }
        >
          {subscription && (
            <div className="space-y-4">
              <div className="flex items-baseline justify-between">
                <div>
                  <p className="text-2xl font-bold text-ink-900">{subscription.plan.name} Plan</p>
                  <p className="mt-0.5 text-xs text-ink-500">{subscription.plan.description}</p>
                </div>
                <p className="text-xl font-semibold text-brand-700">
                  ${subscription.plan.price}
                  <span className="text-xs font-normal text-ink-500">/mo</span>
                </p>
              </div>

              <dl className="grid grid-cols-2 gap-3 rounded-xl border border-slate-200/70 bg-white/60 p-3.5 text-xs">
                <div>
                  <dt className="text-ink-500">Started</dt>
                  <dd className="mt-0.5 font-medium text-ink-900">
                    {new Date(subscription.startDate).toLocaleDateString()}
                  </dd>
                </div>
                <div>
                  <dt className="text-ink-500">Renews / Ends</dt>
                  <dd className="mt-0.5 font-medium text-ink-900">
                    {subscription.endDate
                      ? new Date(subscription.endDate).toLocaleDateString()
                      : "No expiry"}
                  </dd>
                </div>
              </dl>

              {subscription.plan.code !== "FREE" && subscription.status !== "CANCELED" && (
                <Button
                  size="sm"
                  variant="ghost"
                  icon={XCircle}
                  isLoading={isCanceling}
                  onClick={handleCancel}
                  className="text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                >
                  Cancel subscription
                </Button>
              )}
            </div>
          )}
        </Card>

        <Card title="Usage overview" description="Live usage against your current plan limits">
          {usage && (
            <div className="space-y-4">
              <UsageBar
                label="Active agents"
                used={usage.metrics.activeAgents.used}
                limit={usage.metrics.activeAgents.limit}
                remaining={usage.metrics.activeAgents.remaining}
              />
              <UsageBar
                label="Tickets this billing period"
                used={usage.metrics.ticketsThisMonth.used}
                limit={usage.metrics.ticketsThisMonth.limit}
                remaining={usage.metrics.ticketsThisMonth.remaining}
              />
              <UsageBar
                label="AI analyses this period"
                used={usage.metrics.aiAnalysesThisMonth.used}
                limit={usage.metrics.aiAnalysesThisMonth.limit}
                remaining={usage.metrics.aiAnalysesThisMonth.remaining}
              />

              {(usage.metrics.activeAgents.remaining === 0 ||
                usage.metrics.ticketsThisMonth.remaining === 0) && (
                <p className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50/90 px-3 py-2 text-xs text-amber-800">
                  <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                  You have reached a plan limit. Upgrade below to unlock higher quotas.
                </p>
              )}
            </div>
          )}
        </Card>
      </div>

      {/* Pricing & Plan Comparison */}
      <div>
        <h3 className="mb-3 text-base font-semibold text-ink-900">Available plans</h3>
        <div className="grid gap-4 lg:grid-cols-3">
          {plans.map((plan) => {
            const isCurrent = plan.code === currentCode && subscription?.status === "ACTIVE";
            const isPro = plan.code === "PRO";
            return (
              <div
                key={plan.id}
                className={`glass flex flex-col rounded-2xl p-5 ${
                  isPro ? "ring-2 ring-brand-500/60" : ""
                }`}
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-base font-semibold text-ink-900">{plan.name}</h4>
                  {isPro && (
                    <Badge tone="brand">
                      <Sparkles className="size-3" aria-hidden="true" /> Popular
                    </Badge>
                  )}
                </div>

                <p className="mt-1 text-xs text-ink-500">{plan.description}</p>

                <p className="mt-4 text-3xl font-bold tracking-tight text-ink-900">
                  ${plan.price}
                  <span className="text-sm font-normal text-ink-500">/month</span>
                </p>

                <ul className="mt-4 flex-1 space-y-2 text-xs text-ink-700">
                  <li className="flex items-center gap-2">
                    <Check className="size-4 text-emerald-600" aria-hidden="true" />
                    Up to <strong>{plan.maxAgents}</strong> active agents
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="size-4 text-emerald-600" aria-hidden="true" />
                    Up to <strong>{plan.monthlyTicketLimit.toLocaleString()}</strong> tickets / month
                  </li>
                  {FEATURE_LABELS.filter((f) => plan.features?.[f.key]).map((f) => (
                    <li key={f.key} className="flex items-center gap-2">
                      <Check className="size-4 text-emerald-600" aria-hidden="true" />
                      {f.label}
                    </li>
                  ))}
                </ul>

                <div className="mt-5">
                  <Button
                    variant={isCurrent ? "secondary" : isPro ? "primary" : "secondary"}
                    icon={CreditCard}
                    disabled={isCurrent}
                    isLoading={busyPlan === plan.code}
                    onClick={() => handlePlanChange(plan.code)}
                    className="w-full"
                  >
                    {isCurrent
                      ? "Current plan"
                      : plan.price > (subscription?.plan?.price ?? 0)
                      ? `Upgrade to ${plan.name}`
                      : `Switch to ${plan.name}`}
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Billing History */}
      <Card
        title="Billing history"
        description="Recorded subscription payment transactions for your organization"
        padded={false}
      >
        <Table
          columns={paymentColumns}
          rows={payments}
          emptyTitle="No payment records yet"
          emptyDescription="Completed or attempted plan payments will appear here."
        />
      </Card>
    </div>
  );
}

export default BillingPage;

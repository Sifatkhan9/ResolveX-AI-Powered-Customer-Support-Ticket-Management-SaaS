import { useCallback, useEffect, useState } from "react";
import { Sparkles, RefreshCw, Check, X, AlertTriangle } from "lucide-react";
import api, { getErrorMessage } from "../../services/api.js";
import { PRIORITY_TONE, PRIORITY_LABELS } from "../../utils/ticketMeta.js";
import Card from "../ui/Card.jsx";
import Badge from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";
import Spinner from "../ui/Spinner.jsx";

const sentimentTone = { POSITIVE: "green", NEUTRAL: "neutral", NEGATIVE: "rose" };
const frustrationTone = { LOW: "neutral", MEDIUM: "amber", HIGH: "rose" };
const decisionTone = { PENDING: "amber", ACCEPTED: "green", REJECTED: "neutral" };

function AiInsightsPanel({ ticketId, onPriorityAccepted }) {
  const [analysis, setAnalysis] = useState(null);
  const [isConfigured, setIsConfigured] = useState(true);
  const [isLoading, setIsLoading] = useState(true);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isDeciding, setIsDeciding] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const loadAnalysis = useCallback(async () => {
    setIsLoading(true);
    setErrorMessage("");
    try {
      const res = await api.get(`/ai/tickets/${ticketId}/analysis`);
      setAnalysis(res.data.analysis || null);
      setIsConfigured(Boolean(res.data.configured));
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsLoading(false);
    }
  }, [ticketId]);

  useEffect(() => {
    loadAnalysis();
  }, [loadAnalysis]);

  async function handleAnalyze(force = false) {
    setErrorMessage("");
    setIsAnalyzing(true);
    try {
      const res = await api.post(`/ai/tickets/${ticketId}/analyze`, { force });
      setAnalysis(res.data.analysis);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsAnalyzing(false);
    }
  }

  async function handleDecision(action) {
    setErrorMessage("");
    setIsDeciding(true);
    try {
      const res = await api.post(`/ai/tickets/${ticketId}/priority-recommendation/${action}`);
      setAnalysis(res.data.analysis);
      if (action === "accept" && onPriorityAccepted) onPriorityAccepted();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsDeciding(false);
    }
  }

  return (
    <Card
      title="AI Ticket Insights"
      description="Advisory triage for staff — requires human review"
      actions={
        <Button
          size="sm"
          variant="secondary"
          icon={analysis ? RefreshCw : Sparkles}
          isLoading={isAnalyzing}
          disabled={!isConfigured}
          onClick={() => handleAnalyze(Boolean(analysis))}
        >
          {analysis ? "Analyze again" : "Analyze"}
        </Button>
      }
    >
      {!isConfigured && (
        <div className="mb-3 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-800">
          <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>AI provider is not configured. Set AI_API_KEY in server/.env to enable live analysis.</p>
        </div>
      )}

      {errorMessage && (
        <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs text-rose-700">
          {errorMessage}
        </p>
      )}

      {isLoading ? (
        <div className="flex justify-center py-4">
          <Spinner size="sm" label="Loading AI insights..." />
        </div>
      ) : !analysis ? (
        <p className="text-xs text-ink-500">
          No AI analysis yet. Click <strong>Analyze</strong> to classify category, priority, and sentiment.
        </p>
      ) : (
        <div className="space-y-4 text-xs">
          {/* Category */}
          <div className="flex items-center justify-between">
            <span className="text-ink-500">Suggested category</span>
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-ink-900">
                {analysis.suggestedCategoryName || "Uncertain / None"}
              </span>
              {analysis.categoryConfidence !== null && analysis.categoryConfidence !== undefined && (
                <Badge tone="brand">{Math.round(analysis.categoryConfidence * 100)}%</Badge>
              )}
            </div>
          </div>

          {/* Priority Recommendation */}
          <div className="space-y-2 rounded-xl border border-slate-200/70 bg-white/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="text-ink-500">Recommended priority</span>
              <div className="flex items-center gap-1.5">
                {analysis.recommendedPriority && (
                  <Badge tone={PRIORITY_TONE[analysis.recommendedPriority]}>
                    {PRIORITY_LABELS[analysis.recommendedPriority]}
                  </Badge>
                )}
                <Badge tone={decisionTone[analysis.priorityDecision] || "neutral"}>
                  {analysis.priorityDecision}
                </Badge>
              </div>
            </div>

            {analysis.priorityReason && (
              <p className="text-ink-600 leading-relaxed">{analysis.priorityReason}</p>
            )}

            {analysis.priorityDecision === "PENDING" && analysis.recommendedPriority && (
              <div className="flex items-center gap-2 pt-1">
                <Button
                  size="sm"
                  icon={Check}
                  isLoading={isDeciding}
                  onClick={() => handleDecision("accept")}
                >
                  Accept
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  icon={X}
                  isLoading={isDeciding}
                  onClick={() => handleDecision("reject")}
                >
                  Reject
                </Button>
              </div>
            )}
          </div>

          {/* Sentiment */}
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <span className="text-ink-500">Message sentiment</span>
              <div className="flex items-center gap-1.5">
                {analysis.sentiment && (
                  <Badge tone={sentimentTone[analysis.sentiment] || "neutral"}>
                    {analysis.sentiment}
                  </Badge>
                )}
                {analysis.frustrationLevel && (
                  <Badge tone={frustrationTone[analysis.frustrationLevel] || "neutral"}>
                    Frustration: {analysis.frustrationLevel}
                  </Badge>
                )}
              </div>
            </div>
            {analysis.sentimentReason && <p className="text-ink-500">{analysis.sentimentReason}</p>}
          </div>

          <p className="text-[11px] text-ink-400">
            Analyzed {new Date(analysis.analyzedAt).toLocaleString()}
            {analysis.providerModel ? ` · ${analysis.providerModel}` : ""}
          </p>
        </div>
      )}
    </Card>
  );
}

export default AiInsightsPanel;

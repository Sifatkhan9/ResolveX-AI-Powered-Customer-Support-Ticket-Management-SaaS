import { useState } from "react";
import { Sparkles, Copy, Check, ArrowDownToLine, RefreshCw } from "lucide-react";
import api, { getErrorMessage } from "../../services/api.js";
import Card from "../ui/Card.jsx";
import Button from "../ui/Button.jsx";

function AiReplyAssistant({ ticketId, onInsertDraft }) {
  const [draft, setDraft] = useState("");
  const [isGenerating, setIsGenerating] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [copied, setCopied] = useState(false);

  async function handleGenerate() {
    setErrorMessage("");
    setIsGenerating(true);
    try {
      const res = await api.post(`/ai/tickets/${ticketId}/suggest-reply`);
      setDraft(res.data.draft?.draftText || "");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setIsGenerating(false);
    }
  }

  function handleCopy() {
    navigator.clipboard.writeText(draft);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  }

  return (
    <Card
      title="AI Reply Assistant"
      description="Drafts a suggested reply for you to review and edit — never sent automatically"
      actions={
        <Button
          size="sm"
          variant="secondary"
          icon={draft ? RefreshCw : Sparkles}
          isLoading={isGenerating}
          onClick={handleGenerate}
        >
          {draft ? "Regenerate" : "Generate AI Reply"}
        </Button>
      }
    >
      {errorMessage && (
        <p role="alert" className="mb-3 rounded-xl border border-rose-200 bg-rose-50/90 px-3 py-2 text-xs text-rose-700">
          {errorMessage}
        </p>
      )}

      {!draft ? (
        <p className="text-xs text-ink-500">
          Click <strong>Generate AI Reply</strong> to draft a response based on the ticket and public conversation.
        </p>
      ) : (
        <div className="space-y-3">
          <textarea
            rows={5}
            aria-label="AI suggested reply draft"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            className="w-full rounded-xl border border-brand-200/80 bg-white/85 p-3 text-sm text-ink-900 outline-none focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
          />
          <div className="flex flex-wrap items-center justify-end gap-2">
            <Button size="sm" variant="secondary" icon={copied ? Check : Copy} onClick={handleCopy}>
              {copied ? "Copied" : "Copy"}
            </Button>
            <Button
              size="sm"
              icon={ArrowDownToLine}
              onClick={() => onInsertDraft?.(draft)}
            >
              Insert into reply composer
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

export default AiReplyAssistant;

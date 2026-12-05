import { useEffect, useRef, useState } from "react";
import { Paperclip, Send, Lock, Download, X, Wifi } from "lucide-react";
import { useAuth } from "../../context/AuthContext.jsx";
import api, { getErrorMessage } from "../../services/api.js";
import { createSocket } from "../../services/socket.js";
import Card from "../ui/Card.jsx";
import Badge from "../ui/Badge.jsx";
import Button from "../ui/Button.jsx";
import Spinner from "../ui/Spinner.jsx";

function formatFileSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function TicketConversation({ ticketId, organizationId, externalDraft, onExternalDraftApplied }) {
  const { user, effectiveRole } = useAuth();
  const [messages, setMessages] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState("");
  const [isLive, setIsLive] = useState(false);

  const [body, setBody] = useState("");
  const [isInternal, setIsInternal] = useState(false);
  const [files, setFiles] = useState([]);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState("");

  const fileInputRef = useRef(null);
  const isStaff = effectiveRole === "ADMIN" || effectiveRole === "AGENT";

  useEffect(() => {
    if (externalDraft) {
      setBody(externalDraft);
      setIsInternal(false);
      onExternalDraftApplied?.();
    }
  }, [externalDraft, onExternalDraftApplied]);

  useEffect(() => {
    let ignore = false;
    setIsLoading(true);
    setErrorMessage("");

    api
      .get(`/tickets/${ticketId}/messages`)
      .then((res) => {
        if (!ignore) setMessages(res.data.messages || []);
      })
      .catch((error) => {
        if (!ignore) setErrorMessage(getErrorMessage(error));
      })
      .finally(() => {
        if (!ignore) setIsLoading(false);
      });

    return () => {
      ignore = true;
    };
  }, [ticketId]);

  useEffect(() => {
    const socket = createSocket();

    socket.on("connect", () => {
      socket.emit("ticket:join", { ticketId, organizationId }, (ack) => {
        setIsLive(Boolean(ack?.ok));
      });
    });

    socket.on("disconnect", () => setIsLive(false));

    socket.on("message:created", (payload) => {
      if (payload?.ticketId !== ticketId || !payload.message) return;
      setMessages((prev) =>
        prev.some((m) => m.id === payload.message.id) ? prev : [...prev, payload.message]
      );
    });

    return () => {
      socket.emit("ticket:leave", { ticketId });
      socket.disconnect();
    };
  }, [ticketId, organizationId]);

  function handleFileSelect(event) {
    const picked = Array.from(event.target.files || []);
    setFiles((prev) => [...prev, ...picked].slice(0, 3));
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeFile(index) {
    setFiles((prev) => prev.filter((_, idx) => idx !== index));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSendError("");

    if (!body.trim() && files.length === 0) {
      setSendError("Write a message or attach a file.");
      return;
    }

    setIsSending(true);
    try {
      let response;
      if (files.length > 0) {
        const formData = new FormData();
        formData.append("body", body.trim());
        if (isStaff && isInternal) formData.append("isInternal", "true");
        for (const file of files) formData.append("files", file);

        response = await api.post(`/tickets/${ticketId}/messages`, formData, {
          headers: { "Content-Type": "multipart/form-data" },
        });
      } else {
        response = await api.post(`/tickets/${ticketId}/messages`, {
          body: body.trim(),
          ...(isStaff && { isInternal }),
        });
      }

      const created = response.data.message;
      setMessages((prev) => (prev.some((m) => m.id === created.id) ? prev : [...prev, created]));
      setBody("");
      setFiles([]);
      setIsInternal(false);
    } catch (error) {
      setSendError(getErrorMessage(error));
    } finally {
      setIsSending(false);
    }
  }

  return (
    <Card
      title="Conversation"
      description="Real-time replies between customer and support team"
      actions={
        <Badge tone={isLive ? "green" : "neutral"} withDot>
          <Wifi className="size-3" aria-hidden="true" />
          {isLive ? "Live" : "Connecting"}
        </Badge>
      }
    >
      {errorMessage && (
        <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-sm text-rose-700">
          {errorMessage}
        </p>
      )}

      {isLoading ? (
        <div className="flex justify-center py-8">
          <Spinner label="Loading conversation..." />
        </div>
      ) : messages.length === 0 ? (
        <p className="py-6 text-center text-sm text-ink-500">
          No messages yet. Start the conversation below.
        </p>
      ) : (
        <div className="mb-5 max-h-[28rem] space-y-3 overflow-y-auto pr-1">
          {messages.map((msg) => {
            const isMine = msg.sender?.id === user?.id;
            return (
              <div
                key={msg.id}
                className={`rounded-xl border p-3.5 text-sm ${
                  msg.isInternal
                    ? "border-amber-200/80 bg-amber-50/70"
                    : isMine
                    ? "border-brand-200/70 bg-brand-50/60"
                    : "border-slate-200/70 bg-white/75"
                }`}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-ink-900">{msg.sender?.name}</span>
                    {msg.isInternal && (
                      <Badge tone="amber">
                        <Lock className="size-3" aria-hidden="true" />
                        Internal note
                      </Badge>
                    )}
                  </div>
                  <time className="text-xs text-ink-400">
                    {new Date(msg.createdAt).toLocaleString()}
                  </time>
                </div>

                <p className="whitespace-pre-wrap text-ink-800">{msg.body}</p>

                {msg.attachments?.length > 0 && (
                  <div className="mt-2.5 flex flex-wrap gap-2">
                    {msg.attachments.map((att) => (
                      <a
                        key={att.id}
                        href={`/api/tickets/${ticketId}/attachments/${att.id}`}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/90 px-2.5 py-1 text-xs font-medium text-brand-700 transition-colors hover:bg-brand-50"
                      >
                        <Download className="size-3.5" aria-hidden="true" />
                        <span className="max-w-[180px] truncate">{att.originalName}</span>
                        <span className="text-ink-400">({formatFileSize(att.sizeBytes)})</span>
                      </a>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-3 border-t border-slate-200/60 pt-4">
        {sendError && (
          <p role="alert" className="rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2 text-xs text-rose-700">
            {sendError}
          </p>
        )}

        <textarea
          rows={3}
          placeholder={
            isInternal
              ? "Write a private internal note (hidden from customer)..."
              : "Write a reply..."
          }
          value={body}
          onChange={(e) => setBody(e.target.value)}
          className={`w-full rounded-xl border p-3 text-sm text-ink-900 placeholder:text-ink-400 outline-none focus:ring-4 ${
            isInternal
              ? "border-amber-300 bg-amber-50/50 focus:border-amber-500 focus:ring-amber-500/10"
              : "border-slate-200 bg-white/80 focus:border-brand-500 focus:bg-white focus:ring-brand-500/10"
          }`}
        />

        {files.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {files.map((file, index) => (
              <span
                key={`${file.name}-${index}`}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white/80 px-2.5 py-1 text-xs text-ink-700"
              >
                <span className="max-w-[180px] truncate">{file.name}</span>
                <button
                  type="button"
                  onClick={() => removeFile(index)}
                  aria-label={`Remove ${file.name}`}
                  className="text-ink-400 hover:text-rose-600"
                >
                  <X className="size-3.5" aria-hidden="true" />
                </button>
              </span>
            ))}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInputRef}
              type="file"
              multiple
              accept=".png,.jpg,.jpeg,.webp,.gif,.pdf,.txt,.csv"
              onChange={handleFileSelect}
              className="hidden"
            />
            <Button
              size="sm"
              variant="secondary"
              icon={Paperclip}
              onClick={() => fileInputRef.current?.click()}
              disabled={files.length >= 3}
            >
              Attach ({files.length}/3)
            </Button>

            {isStaff && (
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-ink-700">
                <input
                  type="checkbox"
                  checked={isInternal}
                  onChange={(e) => setIsInternal(e.target.checked)}
                  className="size-4 rounded border-slate-300 text-amber-600 focus:ring-amber-500"
                />
                Internal note (staff only)
              </label>
            )}
          </div>

          <Button type="submit" size="sm" icon={Send} isLoading={isSending}>
            {isInternal ? "Add internal note" : "Send reply"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export default TicketConversation;

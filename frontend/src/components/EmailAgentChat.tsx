"use client";

import { useEffect, useRef, useState, type Ref } from "react";
import { Check, Copy, ThumbsDown, ThumbsUp, X } from "lucide-react";
import { formatMs, plural } from "@/lib/format";
import type { ChatMessage, EmailItem, SuggestedDraft } from "@/types";
import { MarkdownContent } from "./MarkdownContent";
import { ToolRow } from "./ToolRow";

type SaveResult = void | boolean;

interface EmailAgentChatProps {
  selectedEmail: EmailItem | null;
  messages: ChatMessage[];
  activeConversationId: string | null;
  busy: boolean;
  onSendChat: (payload: {
    query: string;
    scope: "email" | "inbox";
    email_id?: string | null;
    conversation_id?: string | null;
    tone?: string;
  }) => Promise<SaveResult>;
  onNewConversation: () => void;
  onRateMessage: (messageId: string, rating: 1 | -1) => Promise<SaveResult>;
  /** "Save as draft": saves and stays here. Resolves true only when the save succeeded. */
  onSaveSuggestedDraft: (draft: SuggestedDraft, emailId: string | null) => Promise<SaveResult>;
  /** "Save and edit": saves, then opens the draft in Drafts. */
  onSaveAndEditSuggestedDraft?: (draft: SuggestedDraft, emailId: string | null) => Promise<SaveResult>;
  onClearHistory: () => Promise<SaveResult>;
  /** Optional lifted tone so the reading pane's ask bar uses the same choice. */
  tone?: string;
  onToneChange?: (tone: string) => void;
  /** Drawer close control; omitted when the chat is embedded without a drawer. */
  onClose?: () => void;
  closeRef?: Ref<HTMLButtonElement>;
  closeClassName?: string;
}

const QUICK_EMAIL_PROMPTS = ["Summarize this email", "What tasks do I need to do?", "Draft a reply based on my tone"];
const QUICK_INBOX_PROMPTS = ["Show me all urgent emails", "What tasks do I need to do?", "Summarize my inbox"];

type CardState = "idle" | "saving" | "saved";

function SuggestedReplyCard({
  draft,
  emailId,
  busy,
  onSave,
  onSaveAndEdit,
}: {
  draft: SuggestedDraft;
  emailId: string | null;
  busy: boolean;
  onSave: EmailAgentChatProps["onSaveSuggestedDraft"];
  onSaveAndEdit?: EmailAgentChatProps["onSaveAndEditSuggestedDraft"];
}) {
  const [state, setState] = useState<CardState>("idle");
  const wordCount = draft.body.trim() ? draft.body.trim().split(/\s+/).length : 0;

  // Decision state maps to real saves only (plan §6): "Saved" appears after the request succeeds.
  const run = async (fn: EmailAgentChatProps["onSaveSuggestedDraft"]) => {
    setState("saving");
    const ok = await fn(draft, emailId);
    setState(ok === true ? "saved" : "idle");
  };

  return (
    <div className="rounded-lg border border-line-2 bg-surface-card">
      <p className="flex justify-between gap-2 px-3 pt-3 text-small">
        <span className="text-ink-3">Suggested reply</span>
        <span className="font-mono text-meta text-ink-2">{plural(wordCount, "word")}</span>
      </p>
      <p className="px-3 pt-1 text-small text-ink">{draft.subject}</p>
      <div className="px-3 pb-3 pt-1">
        <p className="line-clamp-4 text-small text-ink-2">{draft.body}</p>
      </div>
      <div className="flex flex-wrap items-center gap-2 border-t border-line px-3 py-2">
        <span role="status" className="mr-auto text-meta text-ink-3">
          {state === "saving" ? "Saving" : state === "saved" ? "Saved as a draft, not sent" : "Not saved yet"}
        </span>
        {state !== "saved" && (
          <>
            {onSaveAndEdit && (
              <button type="button" disabled={busy || state === "saving"} onClick={() => void run(onSaveAndEdit)} className="btn btn-quiet">
                Save and edit
              </button>
            )}
            <button type="button" disabled={busy || state === "saving"} onClick={() => void run(onSave)} className="btn">
              Save as draft
            </button>
          </>
        )}
      </div>
    </div>
  );
}

export function EmailAgentChat({
  selectedEmail,
  messages,
  activeConversationId,
  busy,
  onSendChat,
  onNewConversation,
  onRateMessage,
  onSaveSuggestedDraft,
  onSaveAndEditSuggestedDraft,
  onClearHistory,
  tone: toneProp,
  onToneChange,
  onClose,
  closeRef,
  closeClassName = "",
}: EmailAgentChatProps) {
  const [scope, setScope] = useState<"email" | "inbox">("email");
  const [localTone, setLocalTone] = useState("polite and professional");
  const tone = toneProp ?? localTone;
  const setTone = onToneChange ?? setLocalTone;
  const [query, setQuery] = useState("");
  const [copiedConv, setCopiedConv] = useState(false);
  // F8: after "New" the parent clears the conversation id; without this flag a null id
  // means "show all history", so the old transcript stayed on screen.
  const [freshConversation, setFreshConversation] = useState(false);
  const scrollEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);

  const effectiveScope: "email" | "inbox" = scope === "email" && selectedEmail ? "email" : "inbox";
  const quickChips = effectiveScope === "email" ? QUICK_EMAIL_PROMPTS : QUICK_INBOX_PROMPTS;

  const visibleMessages = activeConversationId
    ? messages.filter((m) => m.conversation_id === activeConversationId)
    : freshConversation
      ? []
      : messages;

  const handleNewConversation = () => {
    setFreshConversation(true);
    onNewConversation();
  };

  useEffect(() => {
    if (typeof scrollEndRef.current?.scrollIntoView === "function") {
      scrollEndRef.current.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [visibleMessages.length, busy]);

  // Autosize the composer up to 240px.
  useEffect(() => {
    const el = inputRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(240, el.scrollHeight)}px`;
  }, [query]);

  const submitQuery = async (text: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    setQuery("");
    await onSendChat({
      query: trimmed,
      scope: effectiveScope,
      email_id: effectiveScope === "email" ? selectedEmail?.id ?? null : null,
      conversation_id: activeConversationId,
      tone,
    });
  };

  const handleCopyConvId = async () => {
    if (!activeConversationId) return;
    try {
      await navigator.clipboard.writeText(activeConversationId);
      setCopiedConv(true);
      setTimeout(() => setCopiedConv(false), 1800);
    } catch {
      // Ignore if clipboard unavailable
    }
  };

  return (
    <section className="flex h-full min-h-0 flex-col">
      <div className="flex flex-col gap-3 border-b border-line p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-title">Agent</h2>
          <div className="flex items-center gap-1">
            <button type="button" disabled={busy} onClick={handleNewConversation} title="Start a fresh conversation ID" className="btn btn-quiet">
              New
            </button>
            {messages.length > 0 && (
              <button type="button" disabled={busy} onClick={() => void onClearHistory()} className="btn btn-quiet">
                Clear
              </button>
            )}
            {onClose && (
              <button ref={closeRef} type="button" onClick={onClose} aria-label="Close chat" className={`btn btn-quiet btn-icon ${closeClassName}`}>
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div role="group" aria-label="Context" className="seg">
            <button type="button" disabled={!selectedEmail} aria-pressed={effectiveScope === "email"} onClick={() => setScope("email")}>
              This email
            </button>
            <button type="button" aria-pressed={effectiveScope === "inbox"} onClick={() => setScope("inbox")}>
              Whole inbox
            </button>
          </div>
          <select aria-label="Reply tone" value={tone} onChange={(e) => setTone(e.target.value)} className="select">
            <option value="polite and professional">Polite and professional</option>
            <option value="concise">Concise</option>
            <option value="friendly">Friendly</option>
            <option value="executive">Executive</option>
          </select>
        </div>
        <div className="flex items-center justify-between gap-2 text-meta text-ink-3">
          <p className="min-w-0 truncate">
            {effectiveScope === "email" && selectedEmail ? (
              <>
                About <span className="font-mono">{selectedEmail.id}</span> {selectedEmail.subject}
              </>
            ) : (
              "About every loaded email"
            )}
          </p>
          {activeConversationId && (
            <button type="button" onClick={() => void handleCopyConvId()} title="Copy conversation ID" className="inline-flex shrink-0 items-center gap-1 hover:text-ink">
              <span className="font-mono">{activeConversationId}</span>
              {copiedConv ? <Check aria-hidden="true" className="h-3 w-3" /> : <Copy aria-hidden="true" className="h-3 w-3" />}
            </button>
          )}
        </div>
      </div>

      <div className="scroll flex min-h-0 flex-1 flex-col gap-4 p-4" aria-live="polite">
        {visibleMessages.length === 0 ? (
          <p className="m-auto max-w-[280px] text-center text-small text-ink-3">
            Ask about the selected email or the whole inbox. Replies are drafted here and saved only when you choose.
          </p>
        ) : (
          visibleMessages.map((msg) => {
            if (msg.role === "user") {
              return (
                <div key={msg.id} className="max-w-[85%] shrink-0 self-end whitespace-pre-wrap break-words rounded-lg bg-surface-raised px-3 py-2">
                  {msg.content}
                </div>
              );
            }
            const suggested = msg.metadata?.suggested_draft as SuggestedDraft | undefined;
            const promptsUsed = (msg.metadata?.prompts_used as string[] | undefined) ?? [];
            const subjectText = msg.scope === "email" && msg.email_id ? "Read 1 email" : "Read the inbox";
            return (
              <div key={msg.id} className="flex shrink-0 flex-col gap-2">
                <ToolRow
                  status="done"
                  title={subjectText}
                  detail={promptsUsed.length ? ` with ${plural(promptsUsed.length, "prompt")}` : undefined}
                  meta={msg.latency_ms != null ? formatMs(msg.latency_ms) : undefined}
                  flush
                >
                  <p className="flex flex-wrap gap-x-3 text-meta text-ink-3">
                    {promptsUsed.map((p) => (
                      <span key={p} className="font-mono">
                        {p}
                      </span>
                    ))}
                    {msg.model_name && <span className="font-mono">{msg.model_name}</span>}
                    {msg.email_id && <span className="font-mono">{msg.email_id}</span>}
                  </p>
                </ToolRow>
                <MarkdownContent content={msg.content} />
                {suggested && (
                  <SuggestedReplyCard
                    draft={suggested}
                    emailId={msg.email_id ?? null}
                    busy={busy}
                    onSave={onSaveSuggestedDraft}
                    onSaveAndEdit={onSaveAndEditSuggestedDraft}
                  />
                )}
                <div className="flex gap-1">
                  {([1, -1] as const).map((rating) => (
                    <button
                      key={rating}
                      type="button"
                      disabled={busy}
                      aria-label={rating === 1 ? "Rate response helpful" : "Rate response unhelpful"}
                      aria-pressed={msg.quality_rating === rating}
                      onClick={() => void onRateMessage(msg.id, rating)}
                      className={`btn btn-quiet btn-icon ${msg.quality_rating === rating ? "bg-surface-raised text-ink" : ""}`}
                    >
                      {rating === 1 ? <ThumbsUp aria-hidden="true" className="h-[14px] w-[14px]" /> : <ThumbsDown aria-hidden="true" className="h-[14px] w-[14px]" />}
                    </button>
                  ))}
                </div>
              </div>
            );
          })
        )}

        {busy && (
          <ToolRow status="running" title={effectiveScope === "email" && selectedEmail ? "Reading 1 email" : "Reading the inbox"} flush />
        )}
        <div ref={scrollEndRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuery(query);
        }}
        className="flex flex-col gap-2 px-4 pb-4"
      >
        <div className="flex flex-wrap gap-1">
          {quickChips.map((chip) => (
            <button key={chip} type="button" disabled={busy} onClick={() => void submitQuery(chip)} className="chip">
              {chip}
            </button>
          ))}
        </div>
        <div className="flex items-end gap-2 rounded-lg border border-edge bg-surface-card py-2 pl-3 pr-2 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus">
          <textarea
            ref={inputRef}
            rows={2}
            aria-label="Ask Email Agent"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                e.preventDefault();
                void submitQuery(query);
              }
            }}
            placeholder="Ask about this email or the whole inbox"
            className="min-h-10 min-w-0 flex-1 resize-none bg-transparent pt-1 outline-none placeholder:text-ink-3"
          />
          <button type="submit" disabled={busy || !query.trim()} aria-label="Send chat message" className="btn">
            Send
          </button>
        </div>
      </form>
    </section>
  );
}

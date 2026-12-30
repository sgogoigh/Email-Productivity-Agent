"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import { Check, Copy, FilePlus2, Loader2, ThumbsDown, ThumbsUp } from "lucide-react";
import type { ChatMessage, EmailItem, SuggestedDraft } from "@/types";
import { MarkdownContent } from "./MarkdownContent";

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
  }) => Promise<void>;
  onNewConversation: () => void;
  onRateMessage: (messageId: string, rating: 1 | -1) => Promise<void>;
  onSaveSuggestedDraft: (
    draft: SuggestedDraft,
    emailId: string | null,
  ) => Promise<void>;
  onClearHistory: () => Promise<void>;
  /** Optional lifted tone so the reading pane's ask bar uses the same choice. */
  tone?: string;
  onToneChange?: (tone: string) => void;
}

const QUICK_EMAIL_PROMPTS = [
  "Summarize this email",
  "What tasks do I need to do?",
  "Draft a reply based on my tone",
];

const QUICK_INBOX_PROMPTS = [
  "Show me all urgent emails",
  "What tasks do I need to do?",
  "Summarize my inbox",
];

export function EmailAgentChat({
  selectedEmail,
  messages,
  activeConversationId,
  busy,
  onSendChat,
  onNewConversation,
  onRateMessage,
  onSaveSuggestedDraft,
  onClearHistory,
  tone: toneProp,
  onToneChange,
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

  const effectiveScope: "email" | "inbox" =
    scope === "email" && selectedEmail ? "email" : "inbox";
  const quickChips =
    effectiveScope === "email" ? QUICK_EMAIL_PROMPTS : QUICK_INBOX_PROMPTS;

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

  const scopeClass = (active: boolean) =>
    `rounded-[9px] px-2.5 py-0.5 text-xs disabled:opacity-40 ${
      active ? "bg-glass-2 text-ink ring-1 ring-inset ring-line-2" : "text-ink-2 hover:text-ink"
    }`;

  return (
    <section className="glass flex h-full min-h-0 flex-col overflow-hidden">
      <div className="space-y-2.5 px-5 pb-3 pt-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="kicker !font-normal">Email Agent Copilot</h2>
          <div className="flex gap-1.5">
            <button type="button" disabled={busy} onClick={handleNewConversation} title="Start a fresh conversation ID" className="btn btn-sm">
              New
            </button>
            {messages.length > 0 && (
              <button type="button" disabled={busy} onClick={() => void onClearHistory()} className="btn btn-sm">
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex gap-1 rounded-xl border border-line p-1">
            <button type="button" disabled={!selectedEmail} aria-pressed={effectiveScope === "email"} onClick={() => setScope("email")} className={scopeClass(effectiveScope === "email")}>
              Selected Email
            </button>
            <button type="button" aria-pressed={effectiveScope === "inbox"} onClick={() => setScope("inbox")} className={scopeClass(effectiveScope === "inbox")}>
              Entire Inbox
            </button>
          </div>
          <select aria-label="Reply tone" value={tone} onChange={(e) => setTone(e.target.value)} className="input !w-auto !py-1 !text-xs">
            <option value="polite and professional">Tone: Polite &amp; Professional</option>
            <option value="concise">Tone: Concise</option>
            <option value="friendly">Tone: Friendly</option>
            <option value="executive">Tone: Executive</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-2 font-mono text-xs text-ink-3">
          <p className="min-w-0 truncate">
            context:{" "}
            {effectiveScope === "email" && selectedEmail ? (
              <span className="text-teal">{selectedEmail.id} &middot; {selectedEmail.subject}</span>
            ) : (
              <span className="text-ink-2">all loaded inbox emails</span>
            )}
          </p>
          {activeConversationId && (
            <button type="button" onClick={() => void handleCopyConvId()} title="Copy conversation ID" className="inline-flex shrink-0 items-center gap-1 hover:text-ink">
              <span>{activeConversationId}</span>
              {copiedConv ? <Check className="h-3 w-3 text-lime" /> : <Copy className="h-3 w-3" />}
            </button>
          )}
        </div>

        <div className="flex flex-wrap gap-1.5">
          {quickChips.map((chip) => (
            <button key={chip} type="button" disabled={busy} onClick={() => void submitQuery(chip)} className="rounded-full border border-teal/30 bg-teal/[0.07] px-2.5 py-0.5 text-xs text-teal hover:bg-teal/[0.14] disabled:opacity-50">
              {chip}
            </button>
          ))}
        </div>
      </div>

      <div className="sleek-scroll flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto border-t border-line px-5 py-4" aria-live="polite">
        {visibleMessages.length === 0 ? (
          <div className="m-auto max-w-[280px] text-center">
            <p>Ready to assist with your inbox</p>
            <p className="mt-1 text-[13px] text-ink-3">
              Click a quick prompt above or ask a question about the selected email or entire inbox.
            </p>
          </div>
        ) : (
          visibleMessages.map((msg) => {
            const isUser = msg.role === "user";
            const suggested = msg.metadata?.suggested_draft as SuggestedDraft | undefined;
            const promptsUsed = (msg.metadata?.prompts_used as string[] | undefined) ?? [];
            const trace = [
              ...(promptsUsed.length ? ["prompts"] : []),
              ...promptsUsed,
              ...(msg.latency_ms != null ? [`${msg.latency_ms.toFixed(0)} ms`] : []),
            ];

            return (
              <Fragment key={msg.id}>
                {!isUser && trace.length > 0 && (
                  <div className="flex flex-wrap items-center gap-2 self-start rounded-full border border-dashed border-line-2 px-2.5 py-1 font-mono text-xs text-ink-3">
                    <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-violet" />
                    {trace.map((part, idx) => (
                      <span key={`${part}-${idx}`}>{idx > 0 ? `· ${part}` : part}</span>
                    ))}
                  </div>
                )}
                <div
                  className={`max-w-[88%] shrink-0 rounded-2xl border px-4 py-3 text-sm ${
                    isUser
                      ? "self-end rounded-br-md border-line-2 bg-glass-2"
                      : "self-start rounded-bl-md border-teal/20 bg-teal/[0.07]"
                  }`}
                >
                  <p className="mb-1 font-mono text-xs tracking-[0.08em] text-ink-2">{isUser ? "YOU" : "AGENT"}</p>
                  {isUser ? (
                    <div className="whitespace-pre-wrap break-words">{msg.content}</div>
                  ) : (
                    <MarkdownContent content={msg.content} />
                  )}

                  {!isUser && suggested && (
                    <div className="mt-3 rounded-xl border border-lime/25 bg-lime/[0.06] p-3">
                      <p className="text-[13px] font-medium text-lime">Draft Ready: {suggested.subject}</p>
                      <p className="mt-1 line-clamp-2 text-[13px] text-ink-2">{suggested.body}</p>
                      <button type="button" disabled={busy} onClick={() => void onSaveSuggestedDraft(suggested, msg.email_id ?? null)} className="btn btn-sm mt-2.5">
                        <FilePlus2 aria-hidden="true" className="h-3.5 w-3.5" />
                        Save as Draft (Not Sent)
                      </button>
                    </div>
                  )}

                  {!isUser && (
                    <div className="mt-2 flex justify-end gap-1">
                      {([1, -1] as const).map((rating) => (
                        <button
                          key={rating}
                          type="button"
                          disabled={busy}
                          aria-label={rating === 1 ? "Rate response helpful" : "Rate response unhelpful"}
                          aria-pressed={msg.quality_rating === rating}
                          onClick={() => void onRateMessage(msg.id, rating)}
                          className={`rounded-md p-1.5 ${
                            msg.quality_rating !== rating
                              ? "text-ink-3 hover:bg-glass-2 hover:text-ink"
                              : rating === 1
                                ? "bg-lime/15 text-lime"
                                : "bg-coral/15 text-coral"
                          }`}
                        >
                          {rating === 1 ? <ThumbsUp className="h-3.5 w-3.5" /> : <ThumbsDown className="h-3.5 w-3.5" />}
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </Fragment>
            );
          })
        )}

        {busy && (
          <div className="flex items-center gap-2 self-start rounded-full border border-dashed border-line-2 px-2.5 py-1 font-mono text-xs text-ink-3">
            <Loader2 aria-hidden="true" className="h-3.5 w-3.5 animate-spin text-violet" />
            <span>Analyzing with Prompt Brain...</span>
          </div>
        )}
        <div ref={scrollEndRef} />
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void submitQuery(query);
        }}
        className="m-4 mt-0 flex items-center gap-2 rounded-2xl border border-line-2 bg-field p-2"
      >
        <input
          type="text"
          aria-label="Ask Email Agent"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Ask about this email or your entire inbox..."
          className="min-w-0 flex-1 rounded-lg bg-transparent px-2.5 py-1.5 text-sm"
        />
        <button type="submit" disabled={busy || !query.trim()} aria-label="Send chat message" className="btn btn-primary !h-[38px]">
          Send
        </button>
      </form>
    </section>
  );
}

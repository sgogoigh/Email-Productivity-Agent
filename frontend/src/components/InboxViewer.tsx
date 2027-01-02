"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, Check, Copy, FileEdit, MessageCircle, Search, Upload, X } from "lucide-react";
import type { EmailDetail, EmailItem } from "@/types";
import { CategoryBadge } from "./CategoryBadge";
import { MarkdownContent } from "./MarkdownContent";

interface InboxViewerProps {
  emails: EmailItem[];
  selectedEmailId: string | null;
  selectedDetail: EmailDetail | null;
  categoryFilter: string;
  searchQuery: string;
  busy: boolean;
  onSelectEmail: (id: string) => void;
  onCategoryFilterChange: (cat: string) => void;
  onSearchChange: (q: string) => void;
  onGenerateReplyDraft: (emailId: string) => Promise<void>;
  onUploadJson: (rawJson: string) => Promise<void>;
  onOpenChat: () => void;
  onAskAgent: (query: string) => Promise<void>;
}

const AVATAR_TONES = ["#FDA4AF", "#C4B5FD", "#FDE68A", "#99F6E4", "#BAE6FD", "#D9F99D"];
const DAY_MS = 86_400_000;

function formatWhen(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (d.toDateString() === now.toDateString()) {
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
  }
  const age = now.getTime() - d.getTime();
  if (age > 0 && age < 6 * DAY_MS) return d.toLocaleDateString(undefined, { weekday: "short" });
  return d.toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function getAvatarTone(seed: string): string {
  let hash = 0;
  for (let i = 0; i < seed.length; i += 1) {
    hash = (hash * 31 + seed.charCodeAt(i)) | 0;
  }
  return AVATAR_TONES[Math.abs(hash) % AVATAR_TONES.length];
}

export function InboxViewer({
  emails,
  selectedEmailId,
  selectedDetail,
  categoryFilter,
  searchQuery,
  busy,
  onSelectEmail,
  onCategoryFilterChange,
  onSearchChange,
  onGenerateReplyDraft,
  onUploadJson,
  onOpenChat,
  onAskAgent,
}: InboxViewerProps) {
  const [ask, setAsk] = useState("");
  const [showUpload, setShowUpload] = useState(false);
  const [uploadText, setUploadText] = useState("");
  const [showRawActionJson, setShowRawActionJson] = useState(false);
  const [copiedJson, setCopiedJson] = useState(false);

  const { categories, categoryCounts } = useMemo(() => {
    const counts: Record<string, number> = { All: emails.length };
    const dynamic = new Set<string>(["All"]);
    let unprocessedCount = 0;
    for (const email of emails) {
      if (email.category) {
        dynamic.add(email.category);
        counts[email.category] = (counts[email.category] ?? 0) + 1;
      } else {
        unprocessedCount += 1;
      }
    }
    if (unprocessedCount > 0) {
      dynamic.add("Unprocessed");
      counts.Unprocessed = unprocessedCount;
    }
    return { categories: Array.from(dynamic), categoryCounts: counts };
  }, [emails]);

  const filteredEmails = useMemo(() => {
    return emails.filter((email) => {
      if (categoryFilter !== "All") {
        if (categoryFilter === "Unprocessed" && email.category !== null) return false;
        if (
          categoryFilter !== "Unprocessed" &&
          (email.category ?? "").toLowerCase() !== categoryFilter.toLowerCase()
        ) {
          return false;
        }
      }
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const hay = `${email.sender} ${email.sender_email} ${email.subject} ${email.body}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [emails, categoryFilter, searchQuery]);

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadText.trim()) return;
    await onUploadJson(uploadText);
    setUploadText("");
    setShowUpload(false);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setUploadText(text);
  };

  const handleCopyActionJson = async () => {
    if (!selectedDetail) return;
    try {
      await navigator.clipboard.writeText(
        JSON.stringify(selectedDetail.action_items, null, 2),
      );
      setCopiedJson(true);
      setTimeout(() => setCopiedJson(false), 2000);
    } catch {
      // Clipboard API may be unavailable in non-HTTPS test environments
    }
  };

  const submitAsk = async (e: React.FormEvent) => {
    e.preventDefault();
    const query = ask.trim();
    if (!query) {
      onOpenChat();
      return;
    }
    setAsk("");
    await onAskAgent(query);
  };

  return (
    <div className="grid gap-4 lg:h-full lg:grid-cols-[minmax(300px,440px)_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
      {/* Email list */}
      <section aria-label="Email list" className="glass flex min-h-0 flex-col overflow-hidden p-2">
        <div className="space-y-2.5 px-3 pb-2.5 pt-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="kicker !font-normal">Inbox &middot; {filteredEmails.length} shown</h2>
            <button type="button" onClick={() => setShowUpload((prev) => !prev)} className="btn btn-sm">
              <Upload aria-hidden="true" className="h-3 w-3" />
              Import JSON
            </button>
          </div>

          {showUpload && (
            <form onSubmit={(e) => void handleUploadSubmit(e)} className="space-y-2 rounded-2xl border border-line-2 bg-field p-3">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="text-ink-2">Paste JSON or select a .json file</span>
                <label className="cursor-pointer text-teal hover:underline">
                  Choose file
                  <input type="file" accept=".json,application/json" onChange={(e) => void handleFileChange(e)} className="sr-only" />
                </label>
              </div>
              <textarea
                rows={4}
                aria-label="Email JSON"
                value={uploadText}
                onChange={(e) => setUploadText(e.target.value)}
                placeholder='[{"sender":"...","sender_email":"...","subject":"...","body":"...","timestamp":"2026-11-15T12:00:00Z"}]'
                className="input font-mono !text-xs"
              />
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowUpload(false)} className="btn btn-sm">Cancel</button>
                <button type="submit" disabled={busy || !uploadText.trim()} className="btn btn-sm btn-primary">Ingest JSON</button>
              </div>
            </form>
          )}

          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-ink-3" />
            <input
              type="search"
              aria-label="Search inbox"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search sender, subject, or keywords..."
              className="input !py-1.5 !pl-9 !pr-8 !text-[13px]"
            />
            {searchQuery && (
              <button type="button" aria-label="Clear search" onClick={() => onSearchChange("")} className="absolute right-2.5 top-2 rounded-full p-0.5 text-ink-3 hover:text-ink">
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap gap-1.5">
            {categories.map((cat) => {
              const active = categoryFilter === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onCategoryFilterChange(cat)}
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs ${
                    active ? "border-line-2 bg-glass-2 text-ink" : "border-line text-ink-2 hover:text-ink"
                  }`}
                >
                  <span>{cat}</span>
                  <span className={`font-mono ${active ? "text-ink-2" : "text-ink-3"}`}>{categoryCounts[cat] ?? 0}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className={`sleek-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto max-lg:max-h-[560px] ${busy ? "rows-in" : ""}`}>
          {filteredEmails.length === 0 ? (
            <div className="px-6 py-14 text-center">
              <p className="text-ink">{emails.length === 0 ? "Your inbox is empty" : "No matching emails"}</p>
              <p className="mx-auto mt-1 max-w-[240px] text-[13px] text-ink-3">
                {emails.length === 0
                  ? "Click Load mock inbox above or import custom JSON emails."
                  : "Try clearing the search query or switching the category pill."}
              </p>
            </div>
          ) : (
            filteredEmails.map((email) => {
              const selected = email.id === selectedEmailId;
              const tasks = email.action_items.length;
              return (
                <button
                  key={email.id}
                  type="button"
                  aria-current={selected ? "true" : undefined}
                  onClick={() => onSelectEmail(email.id)}
                  className={`grid w-full grid-cols-[34px_minmax(0,1fr)_auto] items-start gap-3 rounded-[14px] px-3 py-3 text-left ${
                    selected
                      ? "bg-gradient-to-r from-teal/[0.14] to-violet/[0.08] ring-1 ring-inset ring-teal/30"
                      : "hover:bg-glass"
                  }`}
                >
                  <span aria-hidden="true" style={{ background: getAvatarTone(email.sender_email || email.sender) }} className="grid h-[34px] w-[34px] place-items-center rounded-[11px] text-xs font-medium text-[#0A0F1F]">
                    {getInitials(email.sender)}
                  </span>
                  <span className="min-w-0">
                    <span className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-1">
                      {!email.is_read && <span title="Unread" className="h-1.5 w-1.5 shrink-0 rounded-full bg-teal" />}
                      <span className="truncate text-[13.5px] font-medium">{email.sender}</span>
                      <CategoryBadge category={email.category} urgency={email.urgency} />
                    </span>
                    <span className="mt-0.5 block truncate text-[13px] text-ink-2">{email.subject}</span>
                  </span>
                  <span className="flex flex-col items-end gap-1 font-mono text-xs text-ink-3">
                    <time dateTime={email.timestamp}>{formatWhen(email.timestamp)}</time>
                    {tasks > 0 && <span className="text-amber">{tasks} task{tasks > 1 ? "s" : ""}</span>}
                    {email.processing_error && (
                      <span className="inline-flex items-center gap-1 text-coral">
                        <AlertTriangle aria-hidden="true" className="h-3 w-3" />
                        LLM Error
                      </span>
                    )}
                  </span>
                </button>
              );
            })
          )}
        </div>
      </section>

      {/* Reading pane */}
      <section aria-label="Reading pane" className="glass flex min-h-0 flex-col overflow-hidden">
        {!selectedDetail ? (
          <div className="flex min-h-[420px] flex-1 flex-col items-center justify-center p-10 text-center">
            <h3 className="text-base">Select an email to inspect</h3>
            <p className="mt-1.5 max-w-sm text-[13px] text-ink-3">
              Review multi-message threads, inspect extracted JSON action items, and generate safe
              auto-reply drafts powered by your Prompt Brain.
            </p>
          </div>
        ) : (
          <>
            <div className="sleek-scroll min-h-0 flex-1 space-y-[18px] overflow-y-auto px-5 pb-4 pt-6 md:px-[30px]">
              <header>
                <p className="kicker break-words">From {selectedDetail.sender} &middot; to {selectedDetail.recipient}</p>
                <h2 className="mt-2 text-[26px] !font-normal leading-tight tracking-[-0.02em]">{selectedDetail.subject}</h2>
                <div className="mt-2.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[13px] text-ink-2">
                  <CategoryBadge category={selectedDetail.category} urgency={selectedDetail.urgency} />
                  {selectedDetail.urgency && <span>urgency: {selectedDetail.urgency}</span>}
                  <span className="font-mono text-xs text-ink-3">
                    {selectedDetail.sender_email} &middot; {new Date(selectedDetail.timestamp).toLocaleString()} &middot; {selectedDetail.id}
                  </span>
                </div>
              </header>

              {selectedDetail.category_reason && (
                <div className="rounded-2xl border border-teal/25 bg-gradient-to-br from-teal/10 to-violet/[0.08] px-5 py-4">
                  <p className="kicker !text-teal">&#10022; Agent brief</p>
                  <div className="mt-1.5">
                    <MarkdownContent content={selectedDetail.category_reason} />
                  </div>
                </div>
              )}

              {selectedDetail.processing_error && (
                <div className="flex items-center gap-2 rounded-2xl border border-coral/35 bg-coral/[0.08] px-4 py-3 text-[13px] text-coral">
                  <AlertTriangle aria-hidden="true" className="h-4 w-4 shrink-0" />
                  <span>{selectedDetail.processing_error}</span>
                </div>
              )}

              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="kicker !font-normal">{`Extracted ${selectedDetail.action_items.length} ${selectedDetail.action_items.length === 1 ? "task" : "tasks"}`}</h3>
                  <div className="flex gap-2">
                    {selectedDetail.action_items.length > 0 && (
                      <button type="button" onClick={() => void handleCopyActionJson()} className="btn btn-sm">
                        {copiedJson ? <Check className="h-3 w-3 text-lime" /> : <Copy className="h-3 w-3" />}
                        {copiedJson ? "Copied" : "Copy JSON"}
                      </button>
                    )}
                    <button type="button" onClick={() => setShowRawActionJson((prev) => !prev)} className="btn btn-sm">
                      {showRawActionJson ? "Checklist View" : "View JSON"}
                    </button>
                  </div>
                </div>
                {showRawActionJson ? (
                  <pre className="sleek-scroll overflow-x-auto rounded-2xl border border-line bg-field p-3.5 font-mono text-xs text-lime">
                    {JSON.stringify(selectedDetail.action_items, null, 2)}
                  </pre>
                ) : selectedDetail.action_items.length === 0 ? (
                  <p className="text-[13px] text-ink-3">
                    {selectedDetail.processed_at
                      ? "No actionable tasks extracted for this email."
                      : "Run Process inbox to extract action items using your Action Item Prompt."}
                  </p>
                ) : (
                  <ul className="grid gap-3 xl:grid-cols-2">
                    {selectedDetail.action_items.map((item, idx) => (
                      <li key={`${item.task}-${idx}`} className="flex gap-3 rounded-[14px] border border-line bg-glass px-4 py-3">
                        <span aria-hidden="true" className="mt-0.5 h-[18px] w-[18px] shrink-0 rounded-md border-[1.5px] border-lime" />
                        <span className="min-w-0">
                          <span className="block text-[13.5px] font-medium">{item.task}</span>
                          <span className="block font-mono text-xs text-ink-3">due {item.deadline}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="whitespace-pre-wrap break-words text-sm leading-7 text-ink-2">{selectedDetail.body}</div>

              {selectedDetail.thread_emails.length > 1 && (
                <div>
                  <h3 className="kicker mb-2 !font-normal">Conversation Thread ({selectedDetail.thread_emails.length} messages)</h3>
                  <ol className="space-y-2 border-l border-line-2 pl-3">
                    {selectedDetail.thread_emails.map((msg) => (
                      <li key={msg.id} className={`rounded-[14px] border p-3 text-[13px] ${msg.id === selectedDetail.id ? "border-teal/30 bg-teal/[0.06]" : "border-line bg-glass"}`}>
                        <div className="flex flex-wrap justify-between gap-2">
                          <span className="font-medium">
                            {msg.sender}
                            {msg.id === selectedDetail.id && <span className="ml-2 font-mono text-xs text-teal">selected</span>}
                          </span>
                          <span className="font-mono text-xs text-ink-3">{new Date(msg.timestamp).toLocaleString()}</span>
                        </div>
                        <p className="mt-1.5 whitespace-pre-wrap text-ink-2">{msg.body}</p>
                      </li>
                    ))}
                  </ol>
                </div>
              )}
            </div>

            {/* Pinned ask bar */}
            <form onSubmit={(e) => void submitAsk(e)} className="mx-3 mb-3 flex shrink-0 flex-wrap items-center gap-2 rounded-2xl border border-line-2 bg-field p-2 md:mx-[30px] md:mb-[26px]">
              <input
                type="text"
                aria-label="Ask the agent about this email"
                value={ask}
                onChange={(e) => setAsk(e.target.value)}
                placeholder="Ask the agent about this email…"
                className="min-w-[160px] flex-1 rounded-lg bg-transparent px-2.5 py-1.5 text-sm"
              />
              <button type="button" onClick={onOpenChat} aria-label="Open agent chat" title="Open agent chat" className="btn !h-[38px] !px-3">
                <MessageCircle className="h-4 w-4" />
              </button>
              <button type="button" disabled={busy} onClick={() => void onGenerateReplyDraft(selectedDetail.id)} className="btn !h-[38px]">
                <FileEdit aria-hidden="true" className="h-4 w-4" />
                Generate Reply Draft
              </button>
              <button type="submit" disabled={busy} className="btn btn-primary !h-[38px]">Ask</button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

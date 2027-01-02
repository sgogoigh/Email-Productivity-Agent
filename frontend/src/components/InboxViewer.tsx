"use client";

import { useMemo, useState, type RefObject } from "react";
import { MessageSquare, Search, Upload, X } from "lucide-react";
import { matchesCategory, needsReply } from "@/lib/categories";
import { formatClock, formatCount, formatMs, formatStamp, formatWhen, plural } from "@/lib/format";
import type { EmailDetail, EmailItem, LLMExecutionLog, ProcessInboxResponse } from "@/types";
import { categoryTone } from "./CategoryBadge";
import { MarkdownContent } from "./MarkdownContent";
import { ToolRow } from "./ToolRow";
import { EmptyRack, Kbd } from "./ui";

interface InboxViewerProps {
  emails: EmailItem[];
  selectedEmailId: string | null;
  selectedDetail: EmailDetail | null;
  categoryFilter: string;
  searchQuery: string;
  busy: boolean;
  /** LLM calls logged for the selected email (categorize, extract_actions). */
  emailLogs: LLMExecutionLog[];
  lastRun: ProcessInboxResponse | null;
  /** Set while a sort request is in flight. */
  sortingCount: number | null;
  searchRef?: RefObject<HTMLInputElement | null>;
  onSelectEmail: (id: string) => void;
  onSearchChange: (q: string) => void;
  onClearFilter: () => void;
  onGenerateReplyDraft: (emailId: string) => Promise<void | boolean>;
  onUploadJson: (rawJson: string) => Promise<void | boolean>;
  onOpenChat: () => void;
  onAskAgent: (query: string) => Promise<void | boolean>;
  onLoadMockInbox: () => Promise<void | boolean>;
  onProcessInbox: () => Promise<void | boolean>;
}

const rowId = (id: string) => `email-row-${id}`;

function ImportForm({ busy, onUploadJson, onDone }: { busy: boolean; onUploadJson: (raw: string) => Promise<void | boolean>; onDone: () => void }) {
  const [text, setText] = useState("");
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    await onUploadJson(text);
    setText("");
    onDone();
  };
  const pickFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) setText(await file.text());
  };
  return (
    <form onSubmit={(e) => void submit(e)} className="flex flex-col gap-2 rounded-lg border border-line bg-surface-card p-3">
      <div className="flex items-center justify-between gap-2 text-meta text-ink-2">
        <span>Paste a JSON array of emails, or choose a file</span>
        <label className="cursor-pointer text-accent-text underline underline-offset-2">
          Choose file
          <input type="file" accept=".json,application/json" onChange={(e) => void pickFile(e)} className="sr-only" />
        </label>
      </div>
      <textarea
        rows={4}
        aria-label="Email JSON"
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder='[{"sender":"…","sender_email":"…","subject":"…","body":"…","timestamp":"2026-11-15T12:00:00Z"}]'
        className="input font-mono text-meta"
      />
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onDone} className="btn btn-quiet">
          Cancel
        </button>
        <button type="submit" disabled={busy || !text.trim()} className="btn">
          Import emails
        </button>
      </div>
    </form>
  );
}

function RunRow({ emails, lastRun, sortingCount }: { emails: EmailItem[]; lastRun: ProcessInboxResponse | null; sortingCount: number | null }) {
  const sorted = emails.filter((e) => e.processed_at).length;
  const failed = emails.filter((e) => e.processing_error);
  const toReply = emails.filter(needsReply).length;

  let row: React.ReactNode;
  if (sortingCount != null) {
    row = <ToolRow status="running" title={`Sorting ${plural(sortingCount, "email")}`} detail=" with your prompts" />;
  } else if (sorted === 0 && failed.length === 0) {
    return (
      <p className="px-4 pb-3 text-small text-ink-3">{plural(emails.length, "email")}, none sorted.</p>
    );
  } else {
    const total = lastRun?.total_requested ?? emails.length;
    const done = lastRun?.processed_count ?? sorted;
    const errors = lastRun?.error_count ?? failed.length;
    row = (
      <ToolRow
        status={done === 0 && errors > 0 ? "failed" : "done"}
        title={`Sorted ${done} of ${total}`}
        detail={
          <>
            , {toReply} to reply
            {errors > 0 && (
              <>
                , <span className="text-negative">{errors} failed</span>
              </>
            )}
          </>
        }
        meta={lastRun ? formatMs(lastRun.duration_ms) : undefined}
      >
        <ul className="flex flex-col gap-1">
          {lastRun &&
            Object.entries(lastRun.prompts_used).map(([key, value]) => (
              <li key={key} className="flex justify-between gap-3">
                <span>Prompt {key}</span>
                <span className="font-mono text-meta text-ink-3">{value}</span>
              </li>
            ))}
          {failed.map((e) => (
            <li key={e.id} className="text-negative">
              <span className="font-mono text-meta">{e.id}</span> {e.processing_error}
            </li>
          ))}
          {failed.length === 0 && !lastRun && <li>{plural(sorted, "email")} carry a category from an earlier sort.</li>}
        </ul>
      </ToolRow>
    );
  }
  return (
    <div aria-live="polite" className="mx-4 mb-2 rounded-md border border-line bg-surface-card">
      {row}
    </div>
  );
}

function AgentBlock({ detail, logs }: { detail: EmailDetail; logs: LLMExecutionLog[] }) {
  const [showJson, setShowJson] = useState(false);
  const [copied, setCopied] = useState(false);
  const catLog = logs.find((l) => l.operation === "categorize");
  const actLog = logs.find((l) => l.operation === "extract_actions");
  const sortLogs = logs.filter((l) => l.operation === "categorize" || l.operation === "extract_actions");
  const tasks = detail.action_items;

  const copyJson = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(tasks, null, 2));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API may be unavailable outside HTTPS
    }
  };

  if (!detail.processed_at && !detail.processing_error) {
    return (
      <p className="rounded-lg border border-line bg-surface-page px-4 py-3 text-small text-ink-3">
        Not sorted yet. Sort the inbox to categorize this email and extract its tasks.
      </p>
    );
  }

  const evidence = (log: LLMExecutionLog | undefined) =>
    log && (
      <p className="mt-2 flex flex-wrap gap-x-3 text-meta text-ink-3">
        <span>
          Prompt <span className="font-mono">{log.prompt_key} {log.prompt_hash ?? ""}</span>
        </span>
        <span className="font-mono">{log.model}</span>
        <span>
          <span className="font-mono">{formatCount(log.total_tokens)}</span> tokens
        </span>
      </p>
    );

  return (
    <div className="rounded-lg border border-line bg-surface-page p-1">
      {detail.processing_error ? (
        <ToolRow status="failed" title="Sort failed" detail={`: ${detail.processing_error}. Re-sort to retry.`} meta={catLog ? formatMs(catLog.latency_ms) : undefined} />
      ) : (
        <ToolRow
          status="done"
          title={`Sorted as ${detail.category ?? "Unprocessed"}`}
          detail={detail.urgency ? `, urgency ${detail.urgency}` : undefined}
          meta={catLog ? formatMs(catLog.latency_ms) : undefined}
        >
          {detail.category_reason ? <MarkdownContent content={detail.category_reason} compact /> : <p>No reason recorded.</p>}
          {evidence(catLog)}
        </ToolRow>
      )}
      <ToolRow
        status="done"
        title={`Extracted ${plural(tasks.length, "task")}`}
        meta={actLog ? formatMs(actLog.latency_ms) : undefined}
        defaultOpen={tasks.length > 0}
      >
        {tasks.length === 0 ? (
          <p>No tasks in this email.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {tasks.map((item, idx) => (
              <li key={`${item.task}-${idx}`} className="grid grid-cols-[16px_minmax(0,1fr)_auto] items-baseline gap-2 text-ink">
                <span aria-hidden="true" className="h-[14px] w-[14px] translate-y-0.5 rounded-xs border-[1.5px] border-edge" />
                <span>{item.task}</span>
                <span className="font-mono text-meta text-ink-3">{item.deadline}</span>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-2 flex flex-wrap items-center gap-2 text-meta text-ink-3">
          <button type="button" onClick={() => setShowJson((v) => !v)} className="underline underline-offset-2 hover:text-ink">
            {showJson ? "Hide JSON" : "View JSON"}
          </button>
          {tasks.length > 0 && (
            <button type="button" onClick={() => void copyJson()} className="underline underline-offset-2 hover:text-ink">
              {copied ? "Copied" : "Copy JSON"}
            </button>
          )}
          {actLog && <span className="font-mono">{actLog.prompt_key} {actLog.prompt_hash}</span>}
        </div>
        {showJson && (
          <pre className="scroll mt-2 max-h-48 overflow-x-auto rounded-md border border-line bg-surface-card p-3 font-mono text-meta text-ink-2">
            {JSON.stringify(tasks, null, 2)}
          </pre>
        )}
      </ToolRow>
      {detail.processed_at && (
        <p className="mx-3 mt-1 flex flex-wrap gap-x-3 border-t border-dashed border-line-2 py-2 text-meta text-ink-3">
          <span>
            Sorted <time className="font-mono" dateTime={detail.processed_at}>{formatClock(detail.processed_at)}</time>
          </span>
          {sortLogs.length > 0 && (
            <>
              <span>
                <span className="font-mono">{sortLogs.length}</span> {sortLogs.length === 1 ? "call" : "calls"}
              </span>
              <span className="font-mono">{formatMs(sortLogs.reduce((a, l) => a + l.latency_ms, 0))}</span>
              <span>
                <span className="font-mono">{formatCount(sortLogs.reduce((a, l) => a + l.total_tokens, 0))}</span> tokens
              </span>
            </>
          )}
        </p>
      )}
    </div>
  );
}

export function InboxViewer({
  emails,
  selectedEmailId,
  selectedDetail,
  categoryFilter,
  searchQuery,
  busy,
  emailLogs,
  lastRun,
  sortingCount,
  searchRef,
  onSelectEmail,
  onSearchChange,
  onClearFilter,
  onGenerateReplyDraft,
  onUploadJson,
  onOpenChat,
  onAskAgent,
  onLoadMockInbox,
  onProcessInbox,
}: InboxViewerProps) {
  const [ask, setAsk] = useState("");
  const [showImport, setShowImport] = useState(false);

  const filteredEmails = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return emails.filter((email) => {
      if (!matchesCategory(email, categoryFilter)) return false;
      if (!q) return true;
      return `${email.sender} ${email.sender_email} ${email.subject} ${email.body}`.toLowerCase().includes(q);
    });
  }, [emails, categoryFilter, searchQuery]);

  const sortedCount = emails.filter((e) => e.processed_at).length;

  const moveSelection = (delta: number) => {
    if (filteredEmails.length === 0) return;
    const idx = filteredEmails.findIndex((e) => e.id === selectedEmailId);
    const next = filteredEmails[Math.min(filteredEmails.length - 1, Math.max(0, idx + delta))];
    if (next) {
      onSelectEmail(next.id);
      document.getElementById(rowId(next.id))?.scrollIntoView?.({ block: "nearest" });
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

  if (emails.length === 0) {
    return (
      <section aria-label="Email list" className="flex h-full flex-col items-center justify-center gap-6 p-8 text-center">
        <EmptyRack />
        <div className="flex max-w-[400px] flex-col gap-2">
          <h1 className="text-title">Inbox</h1>
          <p className="text-read text-ink-2">
            Sort the inbox with your own prompts, then draft replies you approve. Nothing is sent.
          </p>
        </div>
        <div className="flex gap-2">
          <button type="button" disabled={busy} onClick={() => void onLoadMockInbox()} className="btn btn-primary">
            {busy ? "Loading" : "Load mock inbox"}
          </button>
          <button type="button" onClick={() => setShowImport((v) => !v)} className="btn btn-quiet">
            <Upload aria-hidden="true" className="h-4 w-4" />
            Import JSON
          </button>
        </div>
        {showImport && (
          <div className="w-full max-w-[480px] text-left">
            <ImportForm busy={busy} onUploadJson={onUploadJson} onDone={() => setShowImport(false)} />
          </div>
        )}
      </section>
    );
  }

  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[minmax(0,1fr)] lg:grid-cols-[384px_minmax(0,1fr)]">
      {/* List pane */}
      <section aria-label="Email list" className="flex min-h-0 flex-col border-line bg-surface-page max-lg:max-h-[55vh] max-lg:border-b lg:border-r">
        <div className="flex flex-col gap-3 px-4 pb-3 pt-5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-title">Inbox</h1>
            <div className="flex items-center gap-1">
              <button type="button" onClick={() => setShowImport((v) => !v)} aria-expanded={showImport} className="btn btn-quiet">
                Import
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void onProcessInbox()}
                className={sortedCount === 0 ? "btn btn-primary" : "btn btn-quiet"}
              >
                {sortingCount != null ? "Sorting" : sortedCount === 0 ? `Sort ${plural(emails.length, "email")}` : "Re-sort"}
                <Kbd>R</Kbd>
              </button>
            </div>
          </div>
          {showImport && <ImportForm busy={busy} onUploadJson={onUploadJson} onDone={() => setShowImport(false)} />}
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-2 h-4 w-4 text-ink-3" />
            <input
              ref={searchRef}
              type="search"
              aria-label="Search inbox"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Search"
              className="input pl-8 pr-8"
            />
            {searchQuery && (
              <button type="button" aria-label="Clear search" onClick={() => onSearchChange("")} className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-sm text-ink-3 hover:text-ink">
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            )}
          </div>
          {categoryFilter !== "All" && (
            <p className="flex items-center justify-between text-meta text-ink-3">
              <span>
                {filteredEmails.length} in {categoryFilter}
              </span>
              <button type="button" onClick={onClearFilter} className="underline underline-offset-2 hover:text-ink">
                Show all
              </button>
            </p>
          )}
        </div>

        <RunRow emails={emails} lastRun={lastRun} sortingCount={sortingCount} />

        {filteredEmails.length === 0 ? (
          <p className="px-4 py-8 text-center text-small text-ink-3">No emails match. Clear the search or pick another category.</p>
        ) : (
          <ul
            role="listbox"
            aria-label="Emails"
            tabIndex={0}
            aria-activedescendant={selectedEmailId ? rowId(selectedEmailId) : undefined}
            onKeyDown={(e) => {
              if (e.key === "ArrowDown" || e.key === "j") {
                e.preventDefault();
                moveSelection(1);
              } else if (e.key === "ArrowUp" || e.key === "k") {
                e.preventDefault();
                moveSelection(-1);
              }
            }}
            className="scroll min-h-0 flex-1 border-t border-line focus-visible:outline-offset-[-2px]"
          >
            {filteredEmails.map((email) => {
              const selected = email.id === selectedEmailId;
              const tasks = email.action_items.length;
              const spam = (email.category ?? "").toLowerCase() === "spam";
              return (
                <li
                  key={email.id}
                  id={rowId(email.id)}
                  role="option"
                  aria-selected={selected}
                  onClick={() => onSelectEmail(email.id)}
                  className={`grid cursor-pointer grid-cols-[8px_minmax(0,1fr)_auto] gap-x-2 gap-y-0.5 border-b border-line py-3 pl-3 pr-4 transition-colors hover:bg-surface-card active:bg-surface-raised ${
                    selected ? "bg-surface-raised shadow-bar" : ""
                  }`}
                >
                  <span className="self-center">
                    {!email.is_read && <span className="block h-[6px] w-[6px] rounded-full bg-accent" title="Unread" />}
                    {!email.is_read && <span className="sr-only">Unread. </span>}
                  </span>
                  <span className={`truncate ${!email.is_read ? "font-medium text-ink" : spam ? "text-ink-3" : "text-ink-2"}`}>{email.sender}</span>
                  <time dateTime={email.timestamp} className="font-mono text-meta text-ink-3">
                    {formatWhen(email.timestamp)}
                  </time>
                  <span className={`col-span-2 col-start-2 truncate text-small ${spam ? "text-ink-3" : "text-ink-2"}`}>{email.subject}</span>
                  <span className="col-span-2 col-start-2 flex items-baseline gap-2 text-meta text-ink-3">
                    {email.processing_error ? (
                      <span className="text-negative">Not sorted: {email.processing_error}</span>
                    ) : (
                      <>
                        <span className={categoryTone(email.category)}>{email.category ?? "Unprocessed"}</span>
                        {email.urgency === "high" && <span className="text-negative">Urgent</span>}
                        {tasks > 0 && <span>{plural(tasks, "task")}</span>}
                      </>
                    )}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Reading pane */}
      <section aria-label="Reading pane" className="flex min-h-0 flex-col bg-surface-card">
        {!selectedDetail ? (
          <p className="m-auto p-8 text-small text-ink-3">Pick an email, or press J.</p>
        ) : (
          <>
            <div className="scroll flex min-h-0 flex-1 flex-col gap-5 px-6 pb-4 pt-6 lg:px-10">
              <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
                <div className="min-w-0 flex-1 basis-[320px]">
                  <h2 className="max-w-[30ch] text-subject">{selectedDetail.subject}</h2>
                  <p className="mt-2 flex flex-wrap gap-x-2 gap-y-1 text-small text-ink-2">
                    <span>{selectedDetail.sender}</span>
                    <span className="text-ink-3">{selectedDetail.sender_email}</span>
                    <span className="text-ink-3">to {selectedDetail.recipient}</span>
                    <time dateTime={selectedDetail.timestamp} className="text-ink-3">
                      {formatStamp(selectedDetail.timestamp)}
                    </time>
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button type="button" disabled={busy} onClick={() => void onAskAgent("Summarize this email")} className="btn btn-quiet">
                    Summarize
                  </button>
                  <button type="button" disabled={busy} onClick={() => void onGenerateReplyDraft(selectedDetail.id)} className="btn btn-primary">
                    Draft reply
                    <Kbd>D</Kbd>
                  </button>
                </div>
              </header>

              <AgentBlock key={selectedDetail.id} detail={selectedDetail} logs={emailLogs} />

              <div className="max-w-[68ch] whitespace-pre-wrap break-words text-read text-ink">{selectedDetail.body}</div>

              {selectedDetail.thread_emails.length > 1 && (
                <section aria-label="Thread" className="max-w-[68ch]">
                  <h3 className="mb-2 text-small text-ink-2">Thread, {plural(selectedDetail.thread_emails.length, "message")}</h3>
                  <ol className="flex flex-col border-l border-line-2">
                    {selectedDetail.thread_emails.map((msg) => (
                      <li key={msg.id} className={`py-2 pl-4 text-small ${msg.id === selectedDetail.id ? "shadow-bar" : ""}`}>
                        <p className="flex flex-wrap justify-between gap-2">
                          <span className="text-ink">{msg.sender}</span>
                          <time dateTime={msg.timestamp} className="font-mono text-meta text-ink-3">
                            {formatStamp(msg.timestamp)}
                          </time>
                        </p>
                        {msg.id !== selectedDetail.id && <p className="mt-1 line-clamp-3 whitespace-pre-wrap text-ink-2">{msg.body}</p>}
                      </li>
                    ))}
                  </ol>
                </section>
              )}
            </div>

            <form
              onSubmit={(e) => void submitAsk(e)}
              className="mx-6 mb-6 flex shrink-0 items-center gap-2 rounded-lg border border-edge bg-surface-page py-1 pl-3 pr-1 focus-within:outline focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-focus lg:mx-10"
            >
              <input
                type="text"
                aria-label="Ask the agent about this email"
                value={ask}
                onChange={(e) => setAsk(e.target.value)}
                placeholder="Ask about this email"
                className="h-8 min-w-0 flex-1 bg-transparent outline-none placeholder:text-ink-3"
              />
              <button type="button" onClick={onOpenChat} aria-label="Open agent chat" title="Open agent chat" className="btn btn-quiet btn-icon">
                <MessageSquare aria-hidden="true" className="h-4 w-4" />
              </button>
              <button type="submit" disabled={busy} className="btn">
                Ask
              </button>
            </form>
          </>
        )}
      </section>
    </div>
  );
}

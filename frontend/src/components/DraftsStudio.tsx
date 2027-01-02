"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronRight, MessageSquare } from "lucide-react";
import { formatClock, formatMs, formatWhen, plural } from "@/lib/format";
import type { DraftItem, EmailItem } from "@/types";
import { LineDiff } from "./LineDiff";
import { ToolRow } from "./ToolRow";
import { Kbd } from "./ui";

interface DraftsStudioProps {
  drafts: DraftItem[];
  emails: EmailItem[];
  selectedDraftId: string | null;
  busy: boolean;
  onSelectDraft: (id: string) => void;
  onGenerateDraft: (payload: {
    email_id?: string | null;
    instruction?: string;
    tone?: string;
    recipient?: string;
    subject_hint?: string;
  }) => Promise<void | boolean>;
  onCreateManualDraft: (payload: {
    subject: string;
    body: string;
    email_id?: string | null;
    suggested_followups?: string[];
  }) => Promise<void | boolean>;
  onUpdateDraft: (
    draftId: string,
    payload: {
      subject: string;
      body: string;
      suggested_followups: string[];
    },
  ) => Promise<void | boolean>;
  onDeleteDraft: (draftId: string) => Promise<void | boolean>;
  /** Shown below 1024px, where the agent drawer is not docked. */
  onOpenChat?: () => void;
}

const words = (s: string) => (s.trim() ? s.trim().split(/\s+/).length : 0);

function recipientFor(draft: DraftItem | null, emails: EmailItem[]): string {
  if (!draft) return "";
  const linked = emails.find((e) => e.id === draft.email_id);
  if (linked) return `${linked.sender} <${linked.sender_email}>`;
  return typeof draft.metadata?.recipient === "string" ? draft.metadata.recipient : "Not set";
}

function Provenance({ draft }: { draft: DraftItem }) {
  const m = draft.metadata ?? {};
  const latency = typeof m.generation_latency_ms === "number" ? m.generation_latency_ms : null;
  const hash = typeof m.prompt_hash === "string" ? m.prompt_hash : null;
  const threadCount = typeof m.thread_email_count === "number" ? m.thread_email_count : 0;
  const tasks = Array.isArray(m.action_items) ? m.action_items.length : 0;
  if (latency != null || hash) {
    return (
      <ToolRow
        status="done"
        title={threadCount > 0 ? "Drafted from the thread" : "Drafted with auto_reply"}
        detail={tasks > 0 ? `, answers ${plural(tasks, "task")}` : undefined}
        meta={formatMs(latency)}
        flush
      >
        <p className="flex flex-wrap gap-x-3 text-meta text-ink-3">
          {hash && (
            <span>
              Prompt <span className="font-mono">auto_reply {hash}</span>
            </span>
          )}
          {typeof m.tone === "string" && <span>Tone {m.tone}</span>}
          {threadCount > 0 && <span>{plural(threadCount, "message")} in the thread</span>}
        </p>
      </ToolRow>
    );
  }
  if (m.source === "email_agent_chat") return <ToolRow status="done" title="Saved from the agent chat" flush />;
  return null;
}

export function DraftsStudio({
  drafts,
  emails,
  selectedDraftId,
  busy,
  onSelectDraft,
  onGenerateDraft,
  onCreateManualDraft,
  onUpdateDraft,
  onDeleteDraft,
  onOpenChat,
}: DraftsStudioProps) {
  const activeDraft = drafts.find((d) => d.id === selectedDraftId) ?? drafts[0] ?? null;

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [followupsText, setFollowupsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const [showComposer, setShowComposer] = useState(false);
  const [newRecipient, setNewRecipient] = useState("");
  const [newSubjectHint, setNewSubjectHint] = useState("");
  const [newInstruction, setNewInstruction] = useState("");
  const [newEmailRef, setNewEmailRef] = useState<string>("");

  // F8: the parent rebuilds the drafts array after every save/generate, so the draft object
  // identity changes even when the open draft did not. Reload the editor only when a different
  // draft is selected or the open draft changed on the server (id / updated_at).
  const activeDraftRef = useRef(activeDraft);
  activeDraftRef.current = activeDraft;
  const activeDraftId = activeDraft?.id ?? null;
  const activeDraftUpdatedAt = activeDraft?.updated_at ?? null;

  useEffect(() => {
    const draft = activeDraftRef.current;
    setSubject(draft?.subject ?? "");
    setBody(draft?.body ?? "");
    setFollowupsText(draft?.suggested_followups.join("\n") ?? "");
    setConfirmDelete(false);
  }, [activeDraftId, activeDraftUpdatedAt]);

  const followups = followupsText
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);
  const dirty =
    activeDraft != null &&
    (subject !== activeDraft.subject || body !== activeDraft.body || followups.join("\n") !== activeDraft.suggested_followups.join("\n"));

  // Unsaved edits: warn before the tab closes.
  useEffect(() => {
    if (!dirty) return;
    const guard = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", guard);
    return () => window.removeEventListener("beforeunload", guard);
  }, [dirty]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDraft || saving) return;
    setSaving(true);
    try {
      await onUpdateDraft(activeDraft.id, { subject: subject.trim(), body, suggested_followups: followups });
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const resetComposer = () => {
    setNewRecipient("");
    setNewSubjectHint("");
    setNewInstruction("");
    setNewEmailRef("");
    setShowComposer(false);
  };

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    await onGenerateDraft({
      email_id: newEmailRef || null,
      recipient: newRecipient.trim() || undefined,
      subject_hint: newSubjectHint.trim() || undefined,
      instruction: newInstruction.trim() || undefined,
      tone: "polite and professional",
    });
    resetComposer();
  };

  const handleBlank = async () => {
    await onCreateManualDraft({
      subject: newSubjectHint.trim() || "New email draft",
      body: newInstruction.trim() || "Hi,\n\n\n\nBest regards,\nAlex",
      email_id: newEmailRef || null,
      suggested_followups: [],
    });
    resetComposer();
  };

  const field = "grid min-h-9 grid-cols-[64px_minmax(0,1fr)] items-center border-b border-line text-small";

  return (
    <div className="grid h-full min-h-0 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] md:grid-cols-[256px_minmax(0,1fr)] md:grid-rows-[minmax(0,1fr)]">
      {/* Draft list */}
      <section aria-label="Saved drafts" className="flex min-h-0 flex-col border-line bg-surface-page max-md:max-h-[40vh] max-md:border-b md:border-r">
        <div className="flex flex-col gap-1 px-4 pb-3 pt-5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="text-title">Drafts</h1>
            <div className="flex items-center gap-1">
              {onOpenChat && (
                <button type="button" onClick={onOpenChat} aria-label="Open agent chat" className="btn btn-quiet btn-icon lg:hidden">
                  <MessageSquare aria-hidden="true" className="h-4 w-4" />
                </button>
              )}
              <button type="button" aria-expanded={showComposer} onClick={() => setShowComposer((v) => !v)} className="btn btn-quiet">
                New draft
              </button>
            </div>
          </div>
          <p className="text-meta text-ink-3">{drafts.length} saved, none sent</p>
        </div>
        {drafts.length === 0 ? (
          <p className="px-4 py-6 text-small text-ink-3">No drafts yet. Open an email and press D.</p>
        ) : (
          <ul className="scroll min-h-0 flex-1 border-t border-line">
            {drafts.map((draft) => {
              const selected = activeDraft?.id === draft.id;
              const to = recipientFor(draft, emails).replace(/\s*<.*>$/, "");
              const edited = draft.updated_at !== draft.created_at;
              return (
                <li key={draft.id}>
                  <button
                    type="button"
                    aria-current={selected ? "true" : undefined}
                    onClick={() => onSelectDraft(draft.id)}
                    className={`flex w-full flex-col gap-0.5 border-b border-line px-4 py-3 text-left text-small text-ink-2 transition-colors hover:bg-surface-card active:bg-surface-raised ${
                      selected ? "bg-surface-raised shadow-bar" : ""
                    }`}
                  >
                    <span className="truncate text-body text-ink">{draft.subject}</span>
                    <span className="truncate">to {to}</span>
                    <span className="flex justify-between gap-2 text-meta text-ink-3">
                      <span>{edited ? "edited" : "saved"}</span>
                      <span>
                        <time className="font-mono" dateTime={draft.updated_at}>{formatWhen(draft.updated_at)}</time>, {plural(words(draft.body), "word")}
                      </span>
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      {/* Editor, or the new-draft composer */}
      <section aria-label="Draft editor" className="flex min-h-0 flex-col bg-surface-card">
        {showComposer ? (
          <form onSubmit={(e) => void handleGenerate(e)} className="scroll flex min-h-0 flex-1 flex-col gap-4 px-6 pb-6 pt-6 lg:px-8">
            <h2 className="text-title">New draft</h2>
            <label className="flex flex-col gap-1 text-small text-ink-2">
              Reply to
              <select value={newEmailRef} onChange={(e) => setNewEmailRef(e.target.value)} className="select h-8 text-body">
                <option value="">Nothing, a new email</option>
                {emails.map((em) => (
                  <option key={em.id} value={em.id}>
                    {em.sender}: {em.subject}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1 text-small text-ink-2">
              Recipient
              <input type="text" value={newRecipient} onChange={(e) => setNewRecipient(e.target.value)} placeholder="name@example.com" className="input" />
            </label>
            <label className="flex flex-col gap-1 text-small text-ink-2">
              Subject hint
              <input type="text" value={newSubjectHint} onChange={(e) => setNewSubjectHint(e.target.value)} placeholder="Q4 cloud budget" className="input" />
            </label>
            <label className="flex flex-col gap-1 text-small text-ink-2">
              Instructions
              <textarea rows={3} value={newInstruction} onChange={(e) => setNewInstruction(e.target.value)} placeholder="Ask for an agenda and propose Thursday 2 PM" className="input" />
            </label>
            <div className="mt-auto flex flex-wrap items-center justify-end gap-2 border-t border-line pt-3">
              <span className="mr-auto text-small text-ink-3">Drafts are saved, never sent</span>
              <button type="button" onClick={resetComposer} className="btn btn-quiet">
                Cancel
              </button>
              <button type="button" disabled={busy} onClick={() => void handleBlank()} className="btn btn-quiet">
                Blank draft
              </button>
              <button type="submit" disabled={busy} className="btn btn-primary">
                Draft with auto_reply
              </button>
            </div>
          </form>
        ) : !activeDraft ? (
          <p className="m-auto p-8 text-small text-ink-3">Nothing to edit. Draft a reply from the inbox, or start a new draft.</p>
        ) : (
          <form onSubmit={(e) => void handleSave(e)} className="flex min-h-0 flex-1 flex-col">
            <div className="scroll flex min-h-0 flex-1 flex-col gap-4 px-6 pb-4 pt-6 lg:px-8">
              <div className="flex flex-col">
                <p className={field}>
                  <span className="text-ink-3">To</span>
                  <span className="truncate text-ink">{recipientFor(activeDraft, emails)}</span>
                </p>
                <label className={field}>
                  <span className="text-ink-3">Subject</span>
                  <input type="text" required value={subject} onChange={(e) => setSubject(e.target.value)} className="h-8 w-full rounded-sm bg-transparent px-1 text-ink" />
                </label>
              </div>

              <Provenance draft={activeDraft} />

              <textarea
                aria-label="Email body"
                rows={10}
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                className="min-h-[220px] w-full max-w-[64ch] flex-1 resize-none rounded-md bg-transparent py-1 text-read text-ink"
              />

              {dirty && <LineDiff before={activeDraft.body} after={body} />}

              <details className="tool rounded-lg border border-line">
                <summary className="tool-line">
                  <span aria-hidden="true" />
                  <span>Follow-ups, {followups.length}</span>
                  <span />
                  <ChevronRight aria-hidden="true" className="chev h-[14px] w-[14px] text-ink-3" />
                </summary>
                <label className="flex flex-col gap-1 px-3 pb-3 text-meta text-ink-3">
                  One per line
                  <textarea rows={2} value={followupsText} onChange={(e) => setFollowupsText(e.target.value)} className="input text-small" />
                </label>
              </details>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-t border-line px-6 pb-5 pt-3 lg:px-8">
              {confirmDelete ? (
                <>
                  <span className="mr-auto text-small text-negative">Delete this draft?</span>
                  <button type="button" onClick={() => setConfirmDelete(false)} className="btn btn-quiet">
                    Keep it
                  </button>
                  <button type="button" disabled={busy} onClick={() => void onDeleteDraft(activeDraft.id)} className="btn btn-danger">
                    Delete draft
                  </button>
                </>
              ) : (
                <>
                  <span role="status" className="mr-auto text-small text-ink-3">
                    {saving ? "Saving" : dirty ? "Unsaved edits" : `Saved ${formatClock(activeDraft.updated_at, false)}, not sent`}
                  </span>
                  <button type="button" disabled={busy} onClick={() => setConfirmDelete(true)} className="btn btn-quiet">
                    Delete
                  </button>
                  <button type="button" onClick={() => void handleCopy()} className="btn">
                    {copied ? "Copied" : "Copy to mail client"}
                  </button>
                  <button id="save-draft" type="submit" disabled={busy || saving} className="btn btn-primary">
                    {saving ? "Saving" : "Save draft"}
                    <Kbd>S</Kbd>
                  </button>
                </>
              )}
            </div>
          </form>
        )}
      </section>
    </div>
  );
}

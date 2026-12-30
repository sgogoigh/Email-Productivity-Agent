"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Copy, Plus, Save, Sparkles, Trash2 } from "lucide-react";
import type { DraftItem, EmailItem } from "@/types";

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
  }) => Promise<void>;
  onCreateManualDraft: (payload: {
    subject: string;
    body: string;
    email_id?: string | null;
    suggested_followups?: string[];
  }) => Promise<void>;
  onUpdateDraft: (
    draftId: string,
    payload: {
      subject: string;
      body: string;
      suggested_followups: string[];
    },
  ) => Promise<void>;
  onDeleteDraft: (draftId: string) => Promise<void>;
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
}: DraftsStudioProps) {
  const activeDraft =
    drafts.find((d) => d.id === selectedDraftId) ?? drafts[0] ?? null;

  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [followupsText, setFollowupsText] = useState("");
  const [savedFlag, setSavedFlag] = useState(false);
  const [copiedBody, setCopiedBody] = useState(false);

  const [showNewComposer, setShowNewComposer] = useState(false);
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
    if (draft) {
      setSubject(draft.subject);
      setBody(draft.body);
      setFollowupsText(draft.suggested_followups.join("\n"));
    } else {
      setSubject("");
      setBody("");
      setFollowupsText("");
    }
  }, [activeDraftId, activeDraftUpdatedAt]);

  const handleSaveChanges = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeDraft) return;
    const followups = followupsText
      .split("\n")
      .map((line) => line.trim())
      .filter(Boolean);
    await onUpdateDraft(activeDraft.id, {
      subject: subject.trim(),
      body,
      suggested_followups: followups,
    });
    setSavedFlag(true);
    setTimeout(() => setSavedFlag(false), 2500);
  };

  const handleCopyDraft = async () => {
    if (!activeDraft) return;
    try {
      await navigator.clipboard.writeText(`Subject: ${subject}\n\n${body}`);
      setCopiedBody(true);
      setTimeout(() => setCopiedBody(false), 2000);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleAiGenerateNew = async (e: React.FormEvent) => {
    e.preventDefault();
    await onGenerateDraft({
      email_id: newEmailRef || null,
      recipient: newRecipient.trim() || undefined,
      subject_hint: newSubjectHint.trim() || undefined,
      instruction: newInstruction.trim() || undefined,
      tone: "polite and professional",
    });
    setNewRecipient("");
    setNewSubjectHint("");
    setNewInstruction("");
    setNewEmailRef("");
    setShowNewComposer(false);
  };

  const handleCreateBlank = async () => {
    await onCreateManualDraft({
      subject: newSubjectHint.trim() || "New Email Draft",
      body:
        newInstruction.trim() ||
        "Hi,\n\n[Write your draft here]\n\nBest regards,\nAlex",
      email_id: newEmailRef || null,
      suggested_followups: [],
    });
    setShowNewComposer(false);
  };

  const wordCount = body.trim() ? body.trim().split(/\s+/).length : 0;

  const linkedEmail = emails.find((e) => e.id === activeDraft?.email_id) ?? null;
  const recipient = linkedEmail
    ? `${linkedEmail.sender} <${linkedEmail.sender_email}>`
    : typeof activeDraft?.metadata?.recipient === "string"
      ? activeDraft.metadata.recipient
      : "Not set";

  const fieldRow = "grid grid-cols-[72px_minmax(0,1fr)] items-center border-b border-line py-2";
  const fieldLabel = "font-mono text-xs text-ink-3";

  return (
    <section className="glass sleek-scroll flex h-full min-h-0 flex-col gap-3.5 overflow-y-auto px-6 py-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="kicker !font-normal">Drafts &middot; Safe Storage Mode</h2>
        <button type="button" onClick={() => setShowNewComposer((prev) => !prev)} className="btn btn-sm">
          <Plus aria-hidden="true" className="h-3.5 w-3.5" />
          New Draft
        </button>
      </div>

      {showNewComposer && (
        <form onSubmit={(e) => void handleAiGenerateNew(e)} className="space-y-2.5 rounded-2xl border border-line-2 bg-field p-3.5">
          <h3 className="text-sm">Generate AI Draft or Blank Draft</h3>
          <label className="block">
            <span className={fieldLabel}>reply to email (optional)</span>
            <select value={newEmailRef} onChange={(e) => setNewEmailRef(e.target.value)} className="input mt-1 !text-[13px]">
              <option value="">Standalone New Email</option>
              {emails.map((em) => (
                <option key={em.id} value={em.id}>{em.sender}: {em.subject}</option>
              ))}
            </select>
          </label>
          <label className="block">
            <span className={fieldLabel}>recipient</span>
            <input type="text" value={newRecipient} onChange={(e) => setNewRecipient(e.target.value)} placeholder="maya.lin@acme-corp.io" className="input mt-1 !text-[13px]" />
          </label>
          <label className="block">
            <span className={fieldLabel}>subject hint</span>
            <input type="text" value={newSubjectHint} onChange={(e) => setNewSubjectHint(e.target.value)} placeholder="Q4 Cloud Budget Alignment" className="input mt-1 !text-[13px]" />
          </label>
          <label className="block">
            <span className={fieldLabel}>instructions / key points</span>
            <textarea rows={2} value={newInstruction} onChange={(e) => setNewInstruction(e.target.value)} placeholder="e.g., Ask for an agenda and propose Thursday 2 PM..." className="input mt-1 !text-[13px]" />
          </label>
          <div className="flex flex-wrap justify-end gap-2">
            <button type="button" onClick={() => setShowNewComposer(false)} className="btn btn-sm">Cancel</button>
            <button type="button" disabled={busy} onClick={() => void handleCreateBlank()} className="btn btn-sm">Create Blank Draft</button>
            <button type="submit" disabled={busy} className="btn btn-sm btn-primary">
              <Sparkles aria-hidden="true" className="h-3.5 w-3.5" />
              Generate with Auto-Reply Prompt
            </button>
          </div>
        </form>
      )}

      {drafts.length === 0 ? (
        <div className="m-auto text-center">
          <p>No drafts saved yet</p>
          <p className="mt-1 text-[13px] text-ink-3">Generate a reply from any email or click New Draft.</p>
        </div>
      ) : (
        <ul aria-label="Saved drafts" className="sleek-scroll flex shrink-0 gap-2 overflow-x-auto pb-1">
          {drafts.map((draft) => {
            const isSelected = activeDraft?.id === draft.id;
            return (
              <li key={draft.id} className="shrink-0">
                <button
                  type="button"
                  aria-current={isSelected ? "true" : undefined}
                  onClick={() => onSelectDraft(draft.id)}
                  className={`w-[180px] rounded-[14px] border px-3 py-2 text-left ${
                    isSelected ? "border-teal/30 bg-teal/[0.08]" : "border-line bg-glass hover:bg-glass-2"
                  }`}
                >
                  <span className="block truncate text-[13px]">{draft.subject}</span>
                  <span className="block font-mono text-xs text-ink-2">
                    {draft.status} &middot; {new Date(draft.updated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {activeDraft && (
        <form onSubmit={(e) => void handleSaveChanges(e)} className="flex flex-1 flex-col gap-3">
          <div>
            <div className={fieldRow}>
              <span className={fieldLabel}>to</span>
              <span className="truncate text-[13px] text-ink-2">{recipient}</span>
            </div>
            <label className={fieldRow}>
              <span className={fieldLabel}>subject</span>
              <input type="text" required value={subject} onChange={(e) => setSubject(e.target.value)} className="w-full rounded-md bg-transparent px-1 py-0.5 text-[13px]" />
            </label>
          </div>

          <textarea
            aria-label="Email body"
            rows={7}
            required
            value={body}
            onChange={(e) => setBody(e.target.value)}
            className="sleek-scroll min-h-[150px] w-full flex-1 resize-none rounded-xl border border-transparent bg-transparent py-1 text-sm leading-7 hover:border-line focus:border-line-2 focus:px-2"
          />
          <p className="-mt-2 text-right font-mono text-xs text-ink-3">
            {wordCount} words{activeDraft.email_id ? ` · linked ${activeDraft.email_id}` : ""}
          </p>

          <p className="flex items-center gap-2.5 rounded-xl border border-lime/25 bg-lime/[0.06] px-3 py-2.5 text-[13px] text-lime">
            <span aria-hidden="true">&#9679;</span>
            Saved as a {activeDraft.status}. Nothing is sent without your review.
          </p>

          <details className="rounded-xl border border-line px-3 py-2">
            <summary className="cursor-pointer select-none font-mono text-xs text-ink-3">
              follow-ups ({followupsText.split("\n").filter((l) => l.trim()).length}) and JSON metadata
            </summary>
            <label className="mt-2 block">
              <span className={fieldLabel}>follow-ups (one per line)</span>
              <textarea rows={2} value={followupsText} onChange={(e) => setFollowupsText(e.target.value)} className="input mt-1 !text-[13px]" />
            </label>
            <pre className="sleek-scroll mt-2 max-h-40 overflow-auto font-mono text-xs text-sky">
              {JSON.stringify({ status: activeDraft.status, ...activeDraft.metadata }, null, 2)}
            </pre>
          </details>

          <div className="sticky -bottom-5 mt-auto flex flex-wrap items-center gap-2 pb-5 pt-1">
            <button type="button" disabled={busy} onClick={() => void onDeleteDraft(activeDraft.id)} className="btn btn-danger">
              <Trash2 aria-hidden="true" className="h-4 w-4" />
              Delete
            </button>
            <button type="submit" disabled={busy} className="btn">
              <Save aria-hidden="true" className="h-4 w-4" />
              Save Draft
            </button>
            {savedFlag && <span role="status" className="text-[13px] text-lime">Draft saved</span>}
            <button type="button" onClick={() => void handleCopyDraft()} className="btn btn-primary ml-auto">
              {copiedBody ? <Check aria-hidden="true" className="h-4 w-4" /> : <Copy aria-hidden="true" className="h-4 w-4" />}
              {copiedBody ? "Copied" : "Copy to mail client"}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

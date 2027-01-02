"use client";

import { useEffect, useRef, useState } from "react";
import { Trash2 } from "lucide-react";
import { formatWhen } from "@/lib/format";
import type { PromptConfig } from "@/types";
import { ToolRow } from "./ToolRow";

interface PromptBrainPanelProps {
  prompts: PromptConfig[];
  busy: boolean;
  onSavePrompt: (key: string, template: string, name?: string) => Promise<void | boolean>;
  onCreatePrompt: (payload: {
    key: string;
    name: string;
    description: string;
    template: string;
  }) => Promise<void | boolean>;
  onDeletePrompt: (key: string) => Promise<void | boolean>;
  onResetPrompts: () => Promise<void | boolean>;
  onProcessInbox: () => Promise<void | boolean>;
}

/** Same fingerprint as the backend's compute_prompt_hash (sha256, hex), shortened for display. */
async function shortHash(text: string): Promise<string | null> {
  try {
    const subtle = globalThis.crypto?.subtle;
    if (!subtle) return null;
    const digest = await subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("")
      .slice(0, 7);
  } catch {
    return null;
  }
}

interface SaveReceipt {
  key: string;
  name: string;
  before: string | null;
  after: string | null;
}

export function PromptBrainPanel({
  prompts,
  busy,
  onSavePrompt,
  onCreatePrompt,
  onDeletePrompt,
  onResetPrompts,
  onProcessInbox,
}: PromptBrainPanelProps) {
  const [draftTemplates, setDraftTemplates] = useState<Record<string, string>>({});
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [receipt, setReceipt] = useState<SaveReceipt | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newTemplate, setNewTemplate] = useState("");

  // Last templates received from the server, used to tell unsaved local edits apart (F8).
  const lastServerTemplatesRef = useRef<Record<string, string>>({});
  // Set by "Reset defaults" so the next server list replaces every editor, edited or not.
  const resyncAllRef = useRef(false);

  useEffect(() => {
    const prevServer = lastServerTemplatesRef.current;
    const resyncAll = resyncAllRef.current;
    resyncAllRef.current = false;
    setDraftTemplates((current) => {
      const next: Record<string, string> = {};
      for (const p of prompts) {
        const local = current[p.key];
        const isDirty =
          !resyncAll && local !== undefined && prevServer[p.key] !== undefined && local !== prevServer[p.key];
        next[p.key] = isDirty ? local : p.template;
      }
      return next;
    });
    lastServerTemplatesRef.current = Object.fromEntries(prompts.map((p) => [p.key, p.template]));
  }, [prompts]);

  const selected = prompts.find((p) => p.key === selectedKey) ?? prompts[0] ?? null;
  const isDirty = (p: PromptConfig) => draftTemplates[p.key] !== undefined && draftTemplates[p.key] !== p.template;
  const selectedDirty = selected ? isDirty(selected) : false;

  const handleReset = () => {
    resyncAllRef.current = true;
    setReceipt(null);
    void onResetPrompts();
  };

  const handleSave = async (prompt: PromptConfig) => {
    const template = draftTemplates[prompt.key] ?? "";
    if (template.trim().length < 5) return;
    const ok = await onSavePrompt(prompt.key, template);
    if (ok === false) return;
    const [before, after] = await Promise.all([shortHash(prompt.template), shortHash(template)]);
    setReceipt({ key: prompt.key, name: prompt.name, before, after });
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newName.trim() || newTemplate.trim().length < 5) return;
    const key = newKey.trim().toLowerCase().replace(/\s+/g, "_");
    const ok = await onCreatePrompt({
      key,
      name: newName.trim(),
      description: newDescription.trim(),
      template: newTemplate.trim(),
    });
    if (ok === false) return;
    setNewKey("");
    setNewName("");
    setNewDescription("");
    setNewTemplate("");
    setShowNewForm(false);
    setSelectedKey(key);
  };

  return (
    <section className="mx-auto flex max-w-[1120px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-col gap-1">
          <h1 className="text-title">Prompt brain</h1>
          <p className="max-w-[64ch] text-small text-ink-2">
            The templates the agent reads when it sorts email, extracts tasks and drafts replies. Saving changes the
            next run, not past results.
          </p>
        </div>
        <button type="button" disabled={busy} onClick={() => setShowNewForm((prev) => !prev)} aria-expanded={showNewForm} className="btn btn-quiet">
          New prompt
        </button>
      </header>

      <div className="grid gap-6 md:grid-cols-[240px_minmax(0,1fr)]">
        <nav aria-label="Prompts" className="flex flex-col border-t border-line">
          {prompts.map((p) => {
            const active = selected?.key === p.key;
            return (
              <button
                key={p.key}
                type="button"
                aria-current={active ? "true" : undefined}
                onClick={() => setSelectedKey(p.key)}
                className={`flex flex-col items-start gap-0.5 border-b border-line px-3 py-3 text-left transition-colors duration-150 hover:bg-surface-card ${
                  active ? "bg-surface-card shadow-bar" : ""
                }`}
              >
                <span className="text-ink">{p.name}</span>
                <span className="flex flex-wrap gap-x-2 text-meta text-ink-3">
                  {p.is_default && <span>Built-in</span>}
                  <span>edited {formatWhen(p.updated_at)}</span>
                  {isDirty(p) && <span className="text-accent-text">unsaved</span>}
                </span>
              </button>
            );
          })}
        </nav>

        <div className="flex min-w-0 flex-col gap-4">
          {showNewForm && (
            <form onSubmit={handleCreate} className="flex flex-col gap-3 rounded-lg border border-line-2 bg-surface-card p-4">
              <h2 className="text-body font-medium">New prompt</h2>
              <div className="grid gap-3 md:grid-cols-2">
                <label className="flex flex-col gap-1 text-meta text-ink-3">
                  Key, used by the agent
                  <input type="text" required value={newKey} onChange={(e) => setNewKey(e.target.value)} placeholder="tone_guide" className="input font-mono" />
                </label>
                <label className="flex flex-col gap-1 text-meta text-ink-3">
                  Name
                  <input type="text" required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Executive tone guide" className="input" />
                </label>
              </div>
              <label className="flex flex-col gap-1 text-meta text-ink-3">
                Description
                <input
                  type="text"
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  placeholder="When this prompt applies"
                  className="input"
                />
              </label>
              <label className="flex flex-col gap-1 text-meta text-ink-3">
                Template
                <textarea
                  rows={4}
                  required
                  minLength={5}
                  value={newTemplate}
                  onChange={(e) => setNewTemplate(e.target.value)}
                  placeholder="Instructions for the model"
                  className="input font-mono text-small"
                />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={() => setShowNewForm(false)} className="btn btn-quiet">
                  Cancel
                </button>
                <button type="submit" disabled={busy} className="btn btn-primary">
                  Create prompt
                </button>
              </div>
            </form>
          )}

          {prompts.length === 0 && !showNewForm && (
            <p className="text-small text-ink-3">No prompts stored. Reset defaults to restore the built-in three.</p>
          )}

          {/* Every editor stays mounted so unsaved edits survive switching prompts (F8). */}
          {prompts.map((p) => (
            <div key={p.key} hidden={selected?.key !== p.key} className={`${selected?.key === p.key ? "flex" : "hidden"} flex-col gap-3`}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <h2 className="text-subject">{p.name}</h2>
                  <p className="text-small text-ink-2">
                    {p.description || "No description."} <span className="font-mono text-meta text-ink-3">{p.key}</span>
                  </p>
                </div>
                {!p.is_default && (
                  <button type="button" disabled={busy} onClick={() => void onDeletePrompt(p.key)} aria-label={`Delete ${p.name}`} className="btn btn-danger">
                    <Trash2 aria-hidden="true" className="h-[14px] w-[14px]" />
                    Delete
                  </button>
                )}
              </div>
              <textarea
                aria-label={`${p.name} template`}
                value={draftTemplates[p.key] ?? p.template}
                onChange={(e) => setDraftTemplates((prev) => ({ ...prev, [p.key]: e.target.value }))}
                rows={16}
                spellCheck={false}
                className="input min-h-[320px] font-mono text-body leading-relaxed"
              />
            </div>
          ))}

          {receipt && (
            <div className="flex flex-col gap-2 rounded-lg border border-line bg-surface-card px-3 py-2">
              <ToolRow
                status="done"
                title={`Saved ${receipt.name}`}
                detail={receipt.before && receipt.after ? `, prompt hash ${receipt.before} → ${receipt.after}` : undefined}
                flush
              />
              <div className="flex flex-wrap items-center gap-2">
                <p className="mr-auto text-small text-ink-2">Past results keep the old prompt until you re-sort.</p>
                <button type="button" disabled={busy} onClick={() => void onProcessInbox()} className="btn btn-quiet whitespace-nowrap">
                  Re-sort inbox with these prompts
                </button>
              </div>
            </div>
          )}

          {selected && !showNewForm && (
            <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3">
              <span role="status" className="mr-auto text-meta text-ink-3">
                {selectedDirty ? "Unsaved edits" : `Saved ${formatWhen(selected.updated_at)}`}
              </span>
              {selectedDirty && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => setDraftTemplates((prev) => ({ ...prev, [selected.key]: selected.template }))}
                  className="btn btn-quiet"
                >
                  Revert
                </button>
              )}
              <button type="button" disabled={busy} onClick={handleReset} className="btn btn-quiet">
                Reset defaults
              </button>
              <button type="button" disabled={busy || !selectedDirty} onClick={() => void handleSave(selected)} className="btn btn-primary">
                Save prompt
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import {
  Check,
  ListChecks,
  Plus,
  Reply,
  RotateCcw,
  Save,
  Sparkles,
  Tags,
  Trash2,
  Undo2,
  Wand2,
} from "lucide-react";
import type { PromptConfig } from "@/types";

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

function getPromptIcon(key: string) {
  if (key.includes("categor")) {
    return <Tags className="h-4 w-4 text-violet" />;
  }
  if (key.includes("action")) {
    return <ListChecks className="h-4 w-4 text-amber" />;
  }
  if (key.includes("reply") || key.includes("draft")) {
    return <Reply className="h-4 w-4 text-lime" />;
  }
  return <Wand2 className="h-4 w-4 text-violet" />;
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
  const [savedKey, setSavedKey] = useState<string | null>(null);
  const [showNewForm, setShowNewForm] = useState(false);
  const [newKey, setNewKey] = useState("");
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newTemplate, setNewTemplate] = useState("");

  // Last templates received from the server, used to tell unsaved local edits apart (F8).
  const lastServerTemplatesRef = useRef<Record<string, string>>({});
  // Set by "Reset to defaults" so the next server list replaces every card, edited or not.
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
          !resyncAll &&
          local !== undefined &&
          prevServer[p.key] !== undefined &&
          local !== prevServer[p.key];
        next[p.key] = isDirty ? local : p.template;
      }
      return next;
    });
    lastServerTemplatesRef.current = Object.fromEntries(
      prompts.map((p) => [p.key, p.template]),
    );
  }, [prompts]);

  const handleReset = () => {
    resyncAllRef.current = true;
    void onResetPrompts();
  };

  const handleSave = async (key: string) => {
    const template = draftTemplates[key] ?? "";
    if (template.trim().length < 5) return;
    await onSavePrompt(key, template);
    setSavedKey(key);
    setTimeout(() => setSavedKey((curr) => (curr === key ? null : curr)), 2500);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKey.trim() || !newName.trim() || newTemplate.trim().length < 5) {
      return;
    }
    await onCreatePrompt({
      key: newKey.trim().toLowerCase().replace(/\s+/g, "_"),
      name: newName.trim(),
      description: newDescription.trim(),
      template: newTemplate.trim(),
    });
    setNewKey("");
    setNewName("");
    setNewDescription("");
    setNewTemplate("");
    setShowNewForm(false);
  };

  return (
    <section className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="kicker !font-normal">Prompt Brain &middot; the agent&apos;s instructions</h2>
          <p className="mt-1 text-[13px] text-ink-2">
            Edit the templates below to reshape how emails are categorized, how action-item JSON is
            extracted, and how auto-replies are drafted.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" disabled={busy} onClick={() => setShowNewForm((prev) => !prev)} className="btn">
            <Plus aria-hidden="true" className="h-4 w-4 text-violet" />
            New Prompt
          </button>
          <button type="button" disabled={busy} onClick={handleReset} className="btn">
            <RotateCcw aria-hidden="true" className="h-4 w-4 text-ink-3" />
            Reset Defaults
          </button>
          <button type="button" disabled={busy} onClick={() => void onProcessInbox()} className="btn btn-primary">
            <Sparkles aria-hidden="true" className="h-4 w-4" />
            Re-Process Inbox with Current Prompts
          </button>
        </div>
      </div>

      {showNewForm && (
        <form
          onSubmit={(e) => void handleCreate(e)}
          className="space-y-4 glass border border-violet/30 p-5"
        >
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-medium text-ink">
              Create Custom Prompt
            </h3>
            <span className="rounded-full bg-violet/[0.08] px-2.5 py-0.5 text-xs font-medium text-violet">
              Stored in Prompt Brain DB
            </span>
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">
                Prompt Key (slug, e.g. <code>tone_guide</code>)
              </label>
              <input
                type="text"
                required
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                placeholder="tone_guide"
                className="input"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-ink-2">
                Display Name
              </label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="Executive Tone Guide"
                className="input"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">
              Description
            </label>
            <input
              type="text"
              value={newDescription}
              onChange={(e) => setNewDescription(e.target.value)}
              placeholder="Optional summary of when this prompt applies"
              className="input"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-ink-2">
              Prompt Template
            </label>
            <textarea
              rows={3}
              required
              minLength={5}
              value={newTemplate}
              onChange={(e) => setNewTemplate(e.target.value)}
              placeholder="Write instructions for the LLM..."
              className="input font-mono !text-xs"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="rounded-xl border border-line px-3.5 py-1.5 text-xs font-medium text-ink-2 hover:bg-glass"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={busy}
              className="btn btn-sm btn-primary"
            >
              Create Prompt
            </button>
          </div>
        </form>
      )}

      {/* Prompt Cards Grid */}
      <div className="grid gap-4 lg:grid-cols-2">
        {prompts.map((prompt) => {
          const currentVal = draftTemplates[prompt.key] ?? prompt.template;
          const isDirty = currentVal !== prompt.template;
          return (
            <div
              key={prompt.key}
              className={`flex flex-col justify-between glass border p-5 transition${
                isDirty
                  ? "border-amber/30 ring-2 ring-amber/30"
                  : "border-line ring-1"
              }`}
            >
              <div>
                <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-2.5">
                    <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-glass">
                      {getPromptIcon(prompt.key)}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-medium text-ink">
                          {prompt.name}
                        </h3>
                        <span className="rounded-md bg-glass px-2 py-0.5 font-mono text-xs text-ink-2">
                          {prompt.key}
                        </span>
                        {prompt.is_default && (
                          <span className="rounded-full bg-violet/[0.08] px-2 py-0.5 text-xs font-medium uppercase tracking-wide text-violet">
                            Core
                          </span>
                        )}
                      </div>
                      {prompt.description && (
                        <p className="mt-1 text-xs leading-relaxed text-ink-3">
                          {prompt.description}
                        </p>
                      )}
                    </div>
                  </div>
                </div>

                <textarea
                  aria-label={`${prompt.name} template`}
                  rows={5}
                  value={currentVal}
                  onChange={(e) =>
                    setDraftTemplates((prev) => ({
                      ...prev,
                      [prompt.key]: e.target.value,
                    }))
                  }
                  className="input sleek-scroll font-mono !text-xs leading-relaxed"
                />
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-ink-3">
                  <span className="tabular-nums">{currentVal.length} chars</span>
                  <span>&middot;</span>
                  <span>Updated {new Date(prompt.updated_at).toLocaleDateString()}</span>
                  {isDirty && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-amber/[0.08] px-2 py-0.5 text-xs font-medium text-amber ring-1 ring-amber/30">
                      Unsaved edits
                    </span>
                  )}
                  {savedKey === prompt.key && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-lime/[0.08] px-2 py-0.5 text-xs font-medium text-lime">
                      <Check className="h-3 w-3" />
                      Saved
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  {isDirty && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        setDraftTemplates((prev) => ({
                          ...prev,
                          [prompt.key]: prompt.template,
                        }))
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-glass-2 px-2.5 py-1.5 text-xs font-medium text-ink-2 hover:bg-glass"
                    >
                      <Undo2 className="h-3 w-3" />
                      Revert
                    </button>
                  )}
                  {!prompt.is_default && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void onDeletePrompt(prompt.key)}
                      aria-label={`Delete ${prompt.name}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-coral/30 bg-coral/[0.08] px-2.5 py-1.5 text-xs font-medium text-coral hover:bg-coral/[0.08] disabled:opacity-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={busy || !isDirty}
                    onClick={() => void handleSave(prompt.key)}
                    className="btn btn-sm"
                  >
                    <Save className="h-3.5 w-3.5" />
                    Save Prompt
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
}

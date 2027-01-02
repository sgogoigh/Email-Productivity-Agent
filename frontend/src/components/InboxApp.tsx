"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { DraftsStudio } from "@/components/DraftsStudio";
import { EmailAgentChat } from "@/components/EmailAgentChat";
import { InboxViewer } from "@/components/InboxViewer";
import { ObservabilityPanel } from "@/components/ObservabilityPanel";
import { PromptBrainPanel } from "@/components/PromptBrainPanel";
import { Sidebar, type ActiveTab } from "@/components/Shell";
import { rackEntries, visibleEmails } from "@/lib/categories";
import { SHORTCUTS, shortcutFor } from "@/lib/shortcuts";
import { formatMs, plural } from "@/lib/format";
import { api } from "@/lib/api";
import type {
  ChatMessage,
  ConversationSummary,
  DatabaseStatus,
  DraftItem,
  EmailDetail,
  EmailItem,
  HealthStatus,
  LLMExecutionLog,
  ObservabilityMetrics,
  ProcessInboxResponse,
  PromptConfig,
  SuggestedDraft,
} from "@/types";

/** The inbox workspace: the whole client app, rendered under the server page at `/`. */
export default function InboxApp() {
  const [activeTab, setActiveTab] = useState<ActiveTab>("inbox");
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [emails, setEmails] = useState<EmailItem[]>([]);
  const [selectedEmailId, setSelectedEmailId] = useState<string | null>(null);
  const [selectedDetail, setSelectedDetail] = useState<EmailDetail | null>(null);
  const [prompts, setPrompts] = useState<PromptConfig[]>([]);
  const [drafts, setDrafts] = useState<DraftItem[]>([]);
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(null);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);

  const [dbStatus, setDbStatus] = useState<DatabaseStatus | null>(null);
  const [obsMetrics, setObsMetrics] = useState<ObservabilityMetrics | null>(null);
  const [conversations, setConversations] = useState<ConversationSummary[]>([]);
  const [execLogs, setExecLogs] = useState<LLMExecutionLog[]>([]);

  const [categoryFilter, setCategoryFilter] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [lastRun, setLastRun] = useState<ProcessInboxResponse | null>(null);
  const [sortingCount, setSortingCount] = useState<number | null>(null);
  const [initialLoading, setInitialLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [statusAction, setStatusAction] = useState<{ label: string; run: () => void } | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [chatOpen, setChatOpen] = useState(false);
  const [tone, setTone] = useState("polite and professional");
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const closeChatRef = useRef<HTMLButtonElement | null>(null);
  const closeShortcutsRef = useRef<HTMLButtonElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  // Move focus into the drawer when it opens, so Escape and Tab start there.
  useEffect(() => {
    if (chatOpen) closeChatRef.current?.focus();
  }, [chatOpen]);

  useEffect(() => {
    if (shortcutsOpen) closeShortcutsRef.current?.focus();
  }, [shortcutsOpen]);

  useEffect(() => {
    setTheme(document.documentElement.classList.contains("dark") ? "dark" : "light");
  }, []);

  const toggleTheme = () => {
    const next: "light" | "dark" = theme === "dark" ? "light" : "dark";
    setTheme(next);
    document.documentElement.classList.toggle("dark", next === "dark");
    document.documentElement.setAttribute("data-theme", next);
    try {
      window.localStorage.setItem("theme", next);
    } catch {
      // Ignore storage failures
    }
  };

  const notifyStatus = (msg: string, action?: { label: string; run: () => void }) => {
    setStatusBanner(msg);
    setStatusAction(action ?? null);
    setTimeout(
      () =>
        setStatusBanner((prev) => {
          if (prev !== msg) return prev;
          setStatusAction(null);
          return null;
        }),
      action ? 8000 : 4000,
    );
  };

  const dismissStatus = () => {
    setStatusBanner(null);
    setStatusAction(null);
  };

  const refreshDetail = useCallback(async (emailId: string | null) => {
    if (!emailId) {
      setSelectedDetail(null);
      return;
    }
    try {
      const detail = await api.getEmailDetail(emailId);
      setSelectedDetail(detail);
    } catch {
      setSelectedDetail(null);
    }
  }, []);

  const refreshObservability = useCallback(async () => {
    const [db, met, convs, logs] = await Promise.all([
      api.getDbStatus(),
      api.getObservabilityMetrics(),
      api.listConversations(),
      api.listExecutionLogs({ limit: 150 }),
    ]);
    setDbStatus(db);
    setObsMetrics(met);
    setConversations(convs);
    setExecLogs(logs);
  }, []);

  const refreshAll = useCallback(async () => {
    const [h, ems, prs, drs, msgs] = await Promise.all([
      api.getHealth(),
      api.listEmails(),
      api.listPrompts(),
      api.listDrafts(),
      api.getChatHistory(),
    ]);
    setHealth(h);
    setEmails(ems);
    setPrompts(prs);
    setDrafts(drs);
    setChatMessages(msgs);

    setSelectedEmailId((prev) => {
      if (prev && ems.some((e) => e.id === prev)) return prev;
      return ems[0]?.id ?? null;
    });
  }, []);

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        await refreshAll();
        await refreshObservability();
      } catch (err) {
        if (active) {
          setErrorBanner(
            err instanceof Error
              ? `Backend connection error: ${err.message}`
              : "Failed to connect to FastAPI backend.",
          );
        }
      } finally {
        if (active) setInitialLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshAll, refreshObservability]);

  useEffect(() => {
    void refreshDetail(selectedEmailId);
  }, [selectedEmailId, refreshDetail]);

  // Resolves true only when the action succeeded, so callers can show receipts
  // ("Saved, not sent") that reflect a real save rather than a click.
  const runAction = async (fn: () => Promise<void>): Promise<boolean> => {
    setBusy(true);
    setErrorBanner(null);
    try {
      await fn();
      return true;
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Operation failed.");
      return false;
    } finally {
      setBusy(false);
    }
  };

  const handleLoadMockInbox = () =>
    runAction(async () => {
      const res = await api.loadMockInbox();
      await Promise.all([refreshAll(), refreshObservability()]);
      if (res.emails[0]) {
        setSelectedEmailId(res.emails[0].id);
        await refreshDetail(res.emails[0].id);
      }
      notifyStatus(`Loaded ${plural(res.loaded_count, "email")} from the mock inbox.`);
    });

  const handleProcessInbox = () =>
    runAction(async () => {
      setSortingCount(emails.length);
      try {
        const res = await api.processInbox();
        setLastRun(res);
        await Promise.all([refreshAll(), refreshObservability()]);
        await refreshDetail(selectedEmailId);
        setActiveTab("inbox");
        if (res.error_count > 0) {
          setErrorBanner(
            `Sorted ${res.processed_count} of ${res.total_requested}; ${plural(res.error_count, "LLM call")} failed. Open the run row for details, then Re-sort.`,
          );
        } else {
          notifyStatus(`Sorted ${res.processed_count} of ${res.total_requested} in ${formatMs(res.duration_ms)}.`);
        }
      } finally {
        setSortingCount(null);
      }
    });

  const handleUploadJson = (rawJson: string) =>
    runAction(async () => {
      const parsed = JSON.parse(rawJson) as unknown;
      if (!Array.isArray(parsed)) {
        throw new Error("Uploaded JSON must be an array of email objects.");
      }
      const res = await api.uploadEmails(parsed, false);
      await Promise.all([refreshAll(), refreshObservability()]);
      notifyStatus(`Imported ${plural(res.loaded_count, "email")}.`);
    });

  const handleSavePrompt = (key: string, template: string, name?: string) =>
    runAction(async () => {
      await api.updatePrompt(key, { template, name });
      setPrompts(await api.listPrompts());
      notifyStatus(`Saved prompt ${key}. Re-sort to apply it.`);
    });

  const handleCreatePrompt = (payload: {
    key: string;
    name: string;
    description: string;
    template: string;
  }) =>
    runAction(async () => {
      await api.createPrompt(payload);
      setPrompts(await api.listPrompts());
      notifyStatus(`Created prompt ${payload.name}.`);
    });

  const handleDeletePrompt = (key: string) =>
    runAction(async () => {
      await api.deletePrompt(key);
      setPrompts(await api.listPrompts());
      notifyStatus(`Deleted prompt ${key}.`);
    });

  const handleResetPrompts = () =>
    runAction(async () => {
      const reset = await api.resetPrompts();
      setPrompts(reset);
      notifyStatus("Restored the built-in prompts.");
    });

  const handleSendChat = (payload: {
    query: string;
    scope: "email" | "inbox";
    email_id?: string | null;
    conversation_id?: string | null;
    tone?: string;
  }) =>
    runAction(async () => {
      setChatOpen(true);
      const resp = await api.sendChat(payload);
      setActiveConversationId(resp.conversation_id);
      setChatMessages((prev) => [...prev, resp.user_message, resp.assistant_message]);
      await refreshObservability();
      if (resp.error) {
        setErrorBanner(`Agent encountered an LLM error: ${resp.error}`);
      }
    });

  const handleRateMessage = (messageId: string, rating: 1 | -1) =>
    runAction(async () => {
      const updated = await api.submitMessageFeedback(messageId, { rating });
      setChatMessages((prev) => prev.map((m) => (m.id === updated.id ? updated : m)));
      await refreshObservability();
    });

  const saveSuggestedDraft = (draft: SuggestedDraft, emailId: string | null, openEditor: boolean) =>
    runAction(async () => {
      const created = await api.createDraft({
        email_id: emailId,
        subject: draft.subject,
        body: draft.body,
        suggested_followups: draft.suggested_followups ?? [],
        metadata: { source: "email_agent_chat" },
      });
      setDrafts(await api.listDrafts());
      setSelectedDraftId(created.id);
      if (openEditor) {
        setActiveTab("drafts");
        notifyStatus("Saved as a draft, not sent. Edit it here.");
      } else {
        notifyStatus("Saved as a draft, not sent.");
      }
    });

  // "Save as draft": save and stay in the conversation.
  const handleSaveSuggestedDraft = (draft: SuggestedDraft, emailId: string | null) =>
    saveSuggestedDraft(draft, emailId, false);

  // "Save and edit": save, then open the draft in Drafts.
  const handleSaveAndEditSuggestedDraft = (draft: SuggestedDraft, emailId: string | null) =>
    saveSuggestedDraft(draft, emailId, true);

  const handleClearChat = () =>
    runAction(async () => {
      await api.clearChatHistory();
      setChatMessages([]);
      setActiveConversationId(null);
      await refreshObservability();
    });

  const handleGenerateReplyDraft = (emailId: string) =>
    runAction(async () => {
      const created = await api.generateDraft({
        email_id: emailId,
        tone: "polite and professional",
      });
      setDrafts(await api.listDrafts());
      setSelectedDraftId(created.id);
      setActiveTab("drafts");
      await refreshObservability();
      notifyStatus("Drafted a reply from the thread, not sent.");
    });

  const handleGenerateDraft = (payload: {
    email_id?: string | null;
    instruction?: string;
    tone?: string;
    recipient?: string;
    subject_hint?: string;
  }) =>
    runAction(async () => {
      const created = await api.generateDraft(payload);
      setDrafts(await api.listDrafts());
      setSelectedDraftId(created.id);
      await refreshObservability();
      notifyStatus("Drafted with auto_reply, not sent.");
    });

  const handleCreateManualDraft = (payload: {
    subject: string;
    body: string;
    email_id?: string | null;
    suggested_followups?: string[];
  }) =>
    runAction(async () => {
      const created = await api.createDraft(payload);
      setDrafts(await api.listDrafts());
      setSelectedDraftId(created.id);
      notifyStatus("Created a blank draft.");
    });

  const handleUpdateDraft = (
    draftId: string,
    payload: { subject: string; body: string; suggested_followups: string[] },
  ) =>
    runAction(async () => {
      await api.updateDraft(draftId, payload);
      setDrafts(await api.listDrafts());
      notifyStatus("Saved the draft, not sent.");
    });

  const handleDeleteDraft = (draftId: string) =>
    runAction(async () => {
      const removed = drafts.find((d) => d.id === draftId) ?? null;
      await api.deleteDraft(draftId);
      const next = await api.listDrafts();
      setDrafts(next);
      setSelectedDraftId(next[0]?.id ?? null);
      notifyStatus(
        "Draft deleted.",
        removed
          ? {
              label: "Undo",
              run: () =>
                void runAction(async () => {
                  const restored = await api.createDraft({
                    email_id: removed.email_id,
                    subject: removed.subject,
                    body: removed.body,
                    suggested_followups: removed.suggested_followups,
                    metadata: removed.metadata,
                  });
                  setDrafts(await api.listDrafts());
                  setSelectedDraftId(restored.id);
                  notifyStatus("Draft restored, not sent.");
                }),
            }
          : undefined,
      );
    });


  const selectedEmail = emails.find((e) => e.id === selectedEmailId) ?? null;
  const rack = rackEntries(emails);
  const latestModel = execLogs.find((l) => l.model)?.model ?? null;
  const selectedEmailLogs = selectedEmailId ? execLogs.filter((l) => l.email_id === selectedEmailId) : [];

  const selectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === "observability") void refreshObservability();
  };

  const selectCategory = (category: string) => {
    setCategoryFilter(category);
    setActiveTab("inbox");
  };

  // Latest handler in a ref so one window listener sees current state.
  const shortcutRef = useRef<(e: KeyboardEvent) => void>(() => {});
  shortcutRef.current = (e: KeyboardEvent) => {
    if (e.defaultPrevented || initialLoading) return;
    const action = shortcutFor(e);
    if (!action) return;
    if (action === "escape") {
      if (shortcutsOpen) setShortcutsOpen(false);
      else if (chatOpen) setChatOpen(false);
      return;
    }
    if (shortcutsOpen) return;
    if (action === "help") {
      e.preventDefault();
      setShortcutsOpen(true);
      return;
    }
    if (activeTab === "drafts") {
      if (action === "save") {
        e.preventDefault();
        document.getElementById("save-draft")?.click();
      }
      return;
    }
    if (activeTab !== "inbox" || busy) return;
    const list = visibleEmails(emails, categoryFilter, searchQuery);
    if (action === "next" || action === "prev") {
      if (!list.length) return;
      e.preventDefault();
      const idx = list.findIndex((m) => m.id === selectedEmailId);
      const nextIdx = idx < 0 ? 0 : Math.min(list.length - 1, Math.max(0, idx + (action === "next" ? 1 : -1)));
      setSelectedEmailId(list[nextIdx].id);
      document.getElementById(`email-row-${list[nextIdx].id}`)?.scrollIntoView?.({ block: "nearest" });
    } else if (action === "open" && selectedEmailId) {
      e.preventDefault();
      document.getElementById("reading-pane")?.focus();
    } else if (action === "draft" && selectedEmailId) {
      e.preventDefault();
      void handleGenerateReplyDraft(selectedEmailId);
    } else if (action === "resort" && emails.length) {
      e.preventDefault();
      void handleProcessInbox();
    } else if (action === "search") {
      e.preventDefault();
      searchRef.current?.focus();
    }
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => shortcutRef.current(e);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const chat = (
    <EmailAgentChat
      selectedEmail={selectedEmail}
      messages={chatMessages}
      activeConversationId={activeConversationId}
      busy={busy}
      tone={tone}
      onToneChange={setTone}
      onSendChat={handleSendChat}
      onNewConversation={() => setActiveConversationId(null)}
      onRateMessage={handleRateMessage}
      onSaveSuggestedDraft={handleSaveSuggestedDraft}
      onSaveAndEditSuggestedDraft={handleSaveAndEditSuggestedDraft}
      onClearHistory={handleClearChat}
      onClose={() => setChatOpen(false)}
      closeRef={closeChatRef}
      closeClassName={activeTab === "drafts" ? "lg:hidden" : ""}
    />
  );

  // One drawer: an overlay on Inbox, docked beside the editor on Drafts at lg and up,
  // absent elsewhere. It stays mounted (invisible) while closed so its state survives.
  const showDrawer = !initialLoading && (activeTab === "inbox" || activeTab === "drafts");
  const docked = activeTab === "drafts";

  return (
    <div className="flex h-screen flex-col bg-surface-page lg:flex-row">
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Sidebar
        activeTab={activeTab}
        theme={theme}
        counts={{ inbox: emails.length, drafts: drafts.length, prompts: prompts.length }}
        rack={rack}
        activeCategory={categoryFilter}
        health={health}
        model={latestModel}
        onSelect={selectTab}
        onCategory={selectCategory}
        onToggleTheme={toggleTheme}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />

      <main id="main" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        {errorBanner && (
          <div role="alert" className="flex shrink-0 items-center gap-3 border-b border-line bg-surface-card px-6 py-2 text-small text-negative">
            <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
            <span className="min-w-0 flex-1">{errorBanner}</span>
            <button type="button" onClick={() => setErrorBanner(null)} aria-label="Dismiss error" className="btn btn-quiet btn-icon">
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}

        <div className="relative flex min-h-0 flex-1">
        {initialLoading ? (
          <div role="status" className="m-auto text-small text-ink-2">
            Connecting to the backend
          </div>
        ) : activeTab === "inbox" ? (
          <>
            <div className="min-h-0 min-w-0 flex-1">
              <InboxViewer
                emails={emails}
                selectedEmailId={selectedEmailId}
                selectedDetail={selectedDetail}
                categoryFilter={categoryFilter}
                searchQuery={searchQuery}
                busy={busy}
                emailLogs={selectedEmailLogs}
                lastRun={lastRun}
                sortingCount={sortingCount}
                searchRef={searchRef}
                onSelectEmail={setSelectedEmailId}
                onSearchChange={setSearchQuery}
                onClearFilter={() => setCategoryFilter("All")}
                onGenerateReplyDraft={handleGenerateReplyDraft}
                onUploadJson={handleUploadJson}
                onOpenChat={() => setChatOpen(true)}
                onAskAgent={(query) =>
                  handleSendChat({
                    query,
                    scope: "email",
                    email_id: selectedEmailId,
                    conversation_id: activeConversationId,
                    tone,
                  })
                }
                onLoadMockInbox={handleLoadMockInbox}
                onProcessInbox={handleProcessInbox}
              />
            </div>
          </>
        ) : activeTab === "prompts" ? (
          <div className="scroll min-h-0 min-w-0 flex-1 p-6">
            <PromptBrainPanel
              prompts={prompts}
              busy={busy}
              onSavePrompt={handleSavePrompt}
              onCreatePrompt={handleCreatePrompt}
              onDeletePrompt={handleDeletePrompt}
              onResetPrompts={handleResetPrompts}
              onProcessInbox={handleProcessInbox}
            />
          </div>
        ) : activeTab === "drafts" ? (
          <div className="min-h-0 min-w-0 flex-1">
              <DraftsStudio
                drafts={drafts}
                emails={emails}
                selectedDraftId={selectedDraftId}
                busy={busy}
                onSelectDraft={setSelectedDraftId}
                onGenerateDraft={handleGenerateDraft}
                onCreateManualDraft={handleCreateManualDraft}
                onUpdateDraft={handleUpdateDraft}
                onDeleteDraft={handleDeleteDraft}
                onOpenChat={() => setChatOpen(true)}
              />
          </div>
        ) : (
          <div className="scroll min-h-0 min-w-0 flex-1 p-6">
            <ObservabilityPanel
              dbStatus={dbStatus}
              metrics={obsMetrics}
              conversations={conversations}
              logs={execLogs}
              busy={busy}
              onRefresh={() => runAction(refreshObservability)}
              onSelectConversation={(convId, emailId) => {
                setActiveConversationId(convId);
                if (emailId) setSelectedEmailId(emailId);
                setActiveTab("inbox");
                setChatOpen(true);
              }}
            />
          </div>
        )}

        {showDrawer && (
          <aside
            aria-label="Agent chat"
            onKeyDown={(e) => {
              if (e.key === "Escape") setChatOpen(false);
            }}
            className={`fixed inset-y-0 right-0 z-30 flex w-full max-w-[400px] flex-col border-l border-line bg-surface-page shadow-overlay transition-[transform,visibility] duration-200 ${
              chatOpen ? "visible translate-x-0" : "invisible translate-x-full"
            } ${docked ? "lg:visible lg:static lg:z-auto lg:w-[400px] lg:shrink-0 lg:translate-x-0 lg:shadow-none" : ""}`}
          >
            {chat}
          </aside>
        )}
        </div>

        {shortcutsOpen && (
          <div className="fixed inset-0 z-40 flex items-center justify-center p-4">
            <button type="button" aria-label="Close shortcuts" tabIndex={-1} onClick={() => setShortcutsOpen(false)} className="absolute inset-0 bg-scrim" />
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby="shortcuts-title"
              className="relative flex w-full max-w-[400px] flex-col gap-4 rounded-lg border border-line-2 bg-surface-raised p-5 shadow-overlay"
            >
              <div className="flex items-center justify-between gap-3">
                <h2 id="shortcuts-title" className="text-title">
                  Keyboard shortcuts
                </h2>
                <button ref={closeShortcutsRef} type="button" aria-label="Close shortcuts" onClick={() => setShortcutsOpen(false)} className="btn btn-quiet btn-icon">
                  <X aria-hidden="true" className="h-4 w-4" />
                </button>
              </div>
              <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-4 gap-y-2 text-small">
                {SHORTCUTS.map((s) => (
                  <div key={s.keys} className="contents">
                    <dt className="font-mono text-meta text-ink">{s.keys}</dt>
                    <dd className="m-0 text-ink-2">{s.label}</dd>
                  </div>
                ))}
              </dl>
              <p className="text-meta text-ink-3">Shortcuts pause while you type in a field.</p>
            </div>
          </div>
        )}

        {statusBanner && (
          <div
            role="status"
            className="absolute bottom-4 left-1/2 z-20 flex max-w-[calc(100%-32px)] -translate-x-1/2 items-center gap-3 rounded-md border border-line-2 bg-surface-raised py-1 pl-3 pr-1 text-small text-ink shadow-overlay"
          >
            <span className="min-w-0">{statusBanner}</span>
            {statusAction && (
              <button
                type="button"
                onClick={() => {
                  const action = statusAction;
                  dismissStatus();
                  action.run();
                }}
                className="btn btn-quiet"
              >
                {statusAction.label}
              </button>
            )}
            <button type="button" onClick={dismissStatus} aria-label="Dismiss notification" className="btn btn-quiet btn-icon">
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

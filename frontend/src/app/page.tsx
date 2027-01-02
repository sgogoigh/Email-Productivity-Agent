"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, X } from "lucide-react";
import { DraftsStudio } from "@/components/DraftsStudio";
import { EmailAgentChat } from "@/components/EmailAgentChat";
import { InboxViewer } from "@/components/InboxViewer";
import { ObservabilityPanel } from "@/components/ObservabilityPanel";
import { PromptBrainPanel } from "@/components/PromptBrainPanel";
import { Sidebar, type ActiveTab } from "@/components/Shell";
import { Kbd } from "@/components/ui";
import { matchesCategory, needsReply, rackEntries } from "@/lib/categories";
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

export default function HomePage() {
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
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [chatOpen, setChatOpen] = useState(false);
  const [tone, setTone] = useState("polite and professional");
  const closeChatRef = useRef<HTMLButtonElement | null>(null);

  // Move focus into the drawer when it opens, so Escape and Tab start there.
  useEffect(() => {
    if (chatOpen) closeChatRef.current?.focus();
  }, [chatOpen]);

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

  const notifyStatus = (msg: string) => {
    setStatusBanner(msg);
    setTimeout(() => setStatusBanner((prev) => (prev === msg ? null : prev)), 4000);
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

  const runAction = async (fn: () => Promise<void>) => {
    setBusy(true);
    setErrorBanner(null);
    try {
      await fn();
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : "Operation failed.");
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

  const handleSaveSuggestedDraft = (
    draft: SuggestedDraft,
    emailId: string | null,
  ) =>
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
      setActiveTab("drafts");
      notifyStatus("Saved as a draft, not sent.");
    });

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
      await api.deleteDraft(draftId);
      const next = await api.listDrafts();
      setDrafts(next);
      setSelectedDraftId(next[0]?.id ?? null);
      notifyStatus("Draft deleted.");
    });


  const selectedEmail = emails.find((e) => e.id === selectedEmailId) ?? null;
  const sortedCount = emails.filter((e) => Boolean(e.processed_at)).length;
  const replyCount = emails.filter(needsReply).length;
  const rack = rackEntries(emails);
  const latestModel = execLogs.find((l) => l.model)?.model ?? null;
  const visibleCount = emails.filter((e) => matchesCategory(e, categoryFilter)).length;

  const selectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === "observability") void refreshObservability();
  };

  const selectCategory = (category: string) => {
    setCategoryFilter(category);
    setActiveTab("inbox");
  };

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
      onClearHistory={handleClearChat}
    />
  );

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

        {initialLoading ? (
          <div role="status" className="m-auto text-small text-ink-2">
            Connecting to the backend
          </div>
        ) : activeTab === "inbox" ? (
          <>
            <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line px-4 py-3">
              <h1 className="text-title">Inbox</h1>
              <p className="text-small text-ink-3">
                {sortingCount != null
                  ? `Sorting ${plural(sortingCount, "email")}`
                  : emails.length === 0
                  ? "No emails loaded"
                  : sortedCount === 0
                    ? `${plural(emails.length, "email")}, none sorted`
                    : `${plural(visibleCount, "email")} shown, ${replyCount} to reply${lastRun ? `, last sort ${formatMs(lastRun.duration_ms)}` : ""}`}
              </p>
              <div className="ml-auto flex gap-2">
                <button type="button" disabled={busy} onClick={() => void handleLoadMockInbox()} className={emails.length === 0 ? "btn btn-primary" : "btn btn-quiet"}>
                  Load mock inbox
                </button>
                {emails.length > 0 && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleProcessInbox()}
                    className={sortedCount === 0 ? "btn btn-primary" : "btn btn-quiet"}
                  >
                    {sortedCount === 0 ? `Sort ${plural(emails.length, "email")}` : "Re-sort"}
                    <Kbd>R</Kbd>
                  </button>
                )}
              </div>
            </div>
            <div className="min-h-0 flex-1">
              <InboxViewer
                emails={emails}
                selectedEmailId={selectedEmailId}
                selectedDetail={selectedDetail}
                categoryFilter={categoryFilter}
                searchQuery={searchQuery}
                busy={busy}
                onSelectEmail={setSelectedEmailId}
                onCategoryFilterChange={setCategoryFilter}
                onSearchChange={setSearchQuery}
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
              />
            </div>
            <aside
              aria-label="Agent chat"
              onKeyDown={(e) => {
                if (e.key === "Escape") setChatOpen(false);
              }}
              className={`fixed inset-y-0 right-0 z-30 flex w-full max-w-[400px] flex-col border-l border-line bg-surface-page shadow-overlay transition-[transform,visibility] duration-200 ${
                chatOpen ? "visible translate-x-0" : "invisible translate-x-full"
              }`}
            >
              <button ref={closeChatRef} type="button" onClick={() => setChatOpen(false)} className="btn btn-quiet m-2 self-end">
                <X aria-hidden="true" className="h-4 w-4" />
                Close chat
              </button>
              <div className="min-h-0 flex-1">{chat}</div>
            </aside>
          </>
        ) : activeTab === "prompts" ? (
          <div className="scroll min-h-0 flex-1 p-6">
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
          <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1fr)_400px]">
            <div className="min-h-0">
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
              />
            </div>
            <div className="min-h-0 border-l border-line">{chat}</div>
          </div>
        ) : (
          <div className="scroll min-h-0 flex-1 p-6">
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

        {statusBanner && (
          <div
            role="status"
            className="absolute bottom-4 left-1/2 z-20 flex max-w-[calc(100%-32px)] -translate-x-1/2 items-center gap-3 rounded-md border border-line-2 bg-surface-raised py-1 pl-3 pr-1 text-small text-ink shadow-overlay"
          >
            <span className="min-w-0">{statusBanner}</span>
            <button type="button" onClick={() => setStatusBanner(null)} aria-label="Dismiss notification" className="btn btn-quiet btn-icon">
              <X aria-hidden="true" className="h-4 w-4" />
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

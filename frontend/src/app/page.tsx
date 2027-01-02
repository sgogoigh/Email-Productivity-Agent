"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { AlertCircle, CheckCircle2, Database, Loader2, Sparkles, X } from "lucide-react";
import { DraftsStudio } from "@/components/DraftsStudio";
import { EmailAgentChat } from "@/components/EmailAgentChat";
import { InboxViewer } from "@/components/InboxViewer";
import { ObservabilityPanel } from "@/components/ObservabilityPanel";
import { PromptBrainPanel } from "@/components/PromptBrainPanel";
import { IconRail, TabStrip, type ActiveTab } from "@/components/Shell";
import { StatsRow } from "@/components/StatsRow";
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
  PromptConfig,
  SuggestedDraft,
} from "@/types";

const NUMBER_WORDS = ["One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten"];

function greetingFor(hour: number): string {
  if (hour < 12) return "Good morning.";
  return hour < 18 ? "Good afternoon." : "Good evening.";
}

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
  const [initialLoading, setInitialLoading] = useState(true);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [theme, setTheme] = useState<"light" | "dark">("light");

  const [greeting, setGreeting] = useState("Hello.");
  const [chatOpen, setChatOpen] = useState(false);
  const [tone, setTone] = useState("polite and professional");
  const closeChatRef = useRef<HTMLButtonElement | null>(null);

  // Move focus into the drawer when it opens, so Escape and Tab start there.
  useEffect(() => {
    if (chatOpen) closeChatRef.current?.focus();
  }, [chatOpen]);

  useEffect(() => {
    setGreeting(greetingFor(new Date().getHours()));
  }, []);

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
      notifyStatus(`Loaded ${res.loaded_count} mock emails into inbox.`);
    });

  const handleProcessInbox = () =>
    runAction(async () => {
      const res = await api.processInbox();
      await Promise.all([refreshAll(), refreshObservability()]);
      await refreshDetail(selectedEmailId);
      setActiveTab("inbox");
      if (res.error_count > 0) {
        setErrorBanner(
          `Processed ${res.processed_count}/${res.total_requested} emails (${res.error_count} failed LLM calls).`,
        );
      } else {
        notifyStatus(
          `Processed ${res.processed_count} emails in ${res.duration_ms.toFixed(0)} ms.`,
        );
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
      notifyStatus(`Ingested ${res.loaded_count} custom emails.`);
    });

  const handleSavePrompt = (key: string, template: string, name?: string) =>
    runAction(async () => {
      await api.updatePrompt(key, { template, name });
      setPrompts(await api.listPrompts());
      notifyStatus(`Saved prompt '${key}'. Click Process Inbox to re-run pipeline.`);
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
      notifyStatus(`Created custom prompt '${payload.name}'.`);
    });

  const handleDeletePrompt = (key: string) =>
    runAction(async () => {
      await api.deletePrompt(key);
      setPrompts(await api.listPrompts());
      notifyStatus(`Deleted prompt '${key}'.`);
    });

  const handleResetPrompts = () =>
    runAction(async () => {
      const reset = await api.resetPrompts();
      setPrompts(reset);
      notifyStatus("Restored default Prompt Brain templates.");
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
      notifyStatus("Saved reply safely as a draft (not sent).");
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
      notifyStatus("Generated thread-aware auto-reply draft for review.");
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
      notifyStatus("Generated new draft (saved in draft mode only).");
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
      notifyStatus("Created blank draft.");
    });

  const handleUpdateDraft = (
    draftId: string,
    payload: { subject: string; body: string; suggested_followups: string[] },
  ) =>
    runAction(async () => {
      await api.updateDraft(draftId, payload);
      setDrafts(await api.listDrafts());
      notifyStatus("Draft changes saved.");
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
  const processedCount = emails.filter((e) => Boolean(e.processed_at)).length;
  const todoCount = emails.filter(
    (e) => (e.category ?? "").toLowerCase() === "to-do" || e.urgency === "high",
  ).length;
  const totalActionItems = emails.reduce(
    (sum, e) => sum + e.action_items.length,
    0,
  );

  const importantCount = emails.filter(
    (e) => (e.category ?? "").toLowerCase() === "important",
  ).length;
  const attentionCount = emails.filter(
    (e) =>
      ["important", "to-do"].includes((e.category ?? "").toLowerCase()) || e.urgency === "high",
  ).length;

  const selectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (tab === "observability") void refreshObservability();
  };

  const headline = () => {
    if (activeTab === "drafts") return <>Agent &amp; <em className="font-serif text-teal">drafts</em></>;
    if (activeTab === "prompts") return <>Prompt <em className="font-serif text-teal">brain</em></>;
    if (activeTab === "observability") {
      return <>System <em className="font-serif text-teal">pulse</em></>;
    }
    if (initialLoading) return <>Checking your <em className="font-serif text-teal">inbox</em></>;
    if (emails.length === 0) {
      return <>{greeting} Your inbox is <em className="font-serif text-teal">empty</em>.</>;
    }
    if (attentionCount === 0) {
      return <>{greeting} <em className="font-serif text-teal">Nothing</em> needs you right now.</>;
    }
    const word = NUMBER_WORDS[attentionCount - 1] ?? String(attentionCount);
    return (
      <>
        {greeting}{" "}
        <em className="font-serif text-teal">
          {word} {attentionCount === 1 ? "thing" : "things"}
        </em>{" "}
        {attentionCount === 1 ? "needs" : "need"} you today.
      </>
    );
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
    <div className="min-h-screen md:pl-[76px]">
      <IconRail activeTab={activeTab} theme={theme} onSelect={selectTab} onToggleTheme={toggleTheme} />

      <main className="sleek-scroll mx-auto flex max-w-[1600px] flex-col gap-[18px] px-4 pb-24 pt-[22px] md:px-7 md:pb-[22px] lg:h-screen lg:overflow-y-auto">
        <header className="flex shrink-0 flex-wrap items-center gap-x-4 gap-y-3">
          <h1 className="text-[26px] !font-normal leading-tight tracking-[-0.02em]">{headline()}</h1>
          {health && (
            <div className="flex flex-wrap gap-2">
              <span className="tag" title="LLM mode">
                <span aria-hidden="true" className="live-dot" />
                {health.llm_mode}
              </span>
              <span className="tag" title={`${health.db_dialect} database: ${health.db_status}`}>
                db &middot; {health.db_status === "connected" ? `${health.db_latency_ms} ms` : health.db_status}
              </span>
            </div>
          )}
          <div className="flex-1" />
          <div className="flex flex-wrap gap-2">
            <button type="button" disabled={busy} onClick={() => void handleLoadMockInbox()} className="btn">
              <Database aria-hidden="true" className="h-4 w-4 text-ink-3" />
              Load mock inbox
            </button>
            <button
              type="button"
              disabled={busy || emails.length === 0}
              onClick={() => void handleProcessInbox()}
              className={`btn btn-primary ${busy ? "busy-pulse" : ""}`}
            >
              {busy ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 animate-spin" />
              ) : (
                <Sparkles aria-hidden="true" className="h-4 w-4" />
              )}
              Process inbox
            </button>
          </div>
        </header>

        <TabStrip
          activeTab={activeTab}
          counts={{ inbox: emails.length, prompts: prompts.length, drafts: drafts.length }}
          onSelect={selectTab}
        />

        {errorBanner && (
          <div role="alert" className="glass flex shrink-0 items-center justify-between gap-3 !border-coral/40 px-4 py-2.5 text-[13px] text-coral">
            <div className="flex items-center gap-2">
              <AlertCircle aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>{errorBanner}</span>
            </div>
            <button type="button" onClick={() => setErrorBanner(null)} aria-label="Dismiss error" className="rounded-lg p-1 hover:bg-glass-2">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {statusBanner && (
          <div role="status" className="glass flex shrink-0 items-center justify-between gap-3 !border-lime/30 px-4 py-2.5 text-[13px] text-lime">
            <div className="flex items-center gap-2">
              <CheckCircle2 aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>{statusBanner}</span>
            </div>
            <button type="button" onClick={() => setStatusBanner(null)} aria-label="Dismiss notification" className="rounded-lg p-1 hover:bg-glass-2">
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        )}

        {initialLoading ? (
          <div className="glass flex min-h-[340px] flex-col items-center justify-center gap-3 text-ink-2">
            <Loader2 aria-hidden="true" className="h-6 w-6 animate-spin text-teal" />
            <span>Connecting to Email Productivity Agent backend...</span>
          </div>
        ) : activeTab === "inbox" ? (
          <>
            {emails.length > 0 && (
              <StatsRow
                total={emails.length}
                processed={processedCount}
                important={importantCount}
                actionItems={totalActionItems}
                needsAction={todoCount}
                drafts={drafts.length}
                onFilter={setCategoryFilter}
              />
            )}
            <div className="min-h-0 lg:min-h-[470px] lg:flex-1">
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
              className={`fixed bottom-16 right-0 top-0 z-20 flex w-full max-w-[440px] flex-col gap-2 border-l border-line bg-base p-3 transition-[transform,visibility] duration-200 md:bottom-0 ${
                chatOpen ? "visible translate-x-0" : "invisible translate-x-full"
              }`}
            >
              <button ref={closeChatRef} type="button" onClick={() => setChatOpen(false)} className="btn btn-sm self-end !bg-base">
                <X aria-hidden="true" className="h-3.5 w-3.5" />
                Close chat
              </button>
              <div className="min-h-0 flex-1 rounded-panel bg-base">{chat}</div>
            </aside>
          </>
        ) : activeTab === "prompts" ? (
          <PromptBrainPanel
            prompts={prompts}
            busy={busy}
            onSavePrompt={handleSavePrompt}
            onCreatePrompt={handleCreatePrompt}
            onDeletePrompt={handleDeletePrompt}
            onResetPrompts={handleResetPrompts}
            onProcessInbox={handleProcessInbox}
          />
        ) : activeTab === "drafts" ? (
          <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:min-h-[560px] lg:flex-1 lg:grid-cols-[minmax(0,1fr)_470px] lg:grid-rows-[minmax(0,1fr)]">
            <div className="order-2 h-[600px] min-h-0 lg:order-1 lg:h-full">{chat}</div>
            <div className="order-1 min-h-0 lg:order-2 lg:h-full">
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
          </div>
        ) : (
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
        )}
      </main>
    </div>
  );
}

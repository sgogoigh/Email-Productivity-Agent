"use client";

import { useState } from "react";
import { RefreshCw, Search } from "lucide-react";
import { dbLabel, formatClock, formatCount, formatMs, formatStamp, plural } from "@/lib/format";
import type { ConversationSummary, DatabaseStatus, LLMExecutionLog, ObservabilityMetrics } from "@/types";
import { LatencyChart, failureLabel, isFailure } from "./LatencyChart";

interface ObservabilityPanelProps {
  dbStatus: DatabaseStatus | null;
  metrics: ObservabilityMetrics | null;
  conversations: ConversationSummary[];
  logs: LLMExecutionLog[];
  busy: boolean;
  onRefresh: () => Promise<void | boolean>;
  onSelectConversation: (conversationId: string, emailId?: string | null) => void;
}

type LogTab = "calls" | "conversations";

function pct(value: number): string {
  return `${Number(value.toFixed(1))}%`;
}

function headerSentence(logs: LLMExecutionLog[], metrics: ObservabilityMetrics | null): string {
  const total = metrics?.total_calls ?? logs.length;
  if (total === 0) return "No LLM calls yet.";
  const oldest = logs.reduce<LLMExecutionLog | null>((a, l) => (!a || l.started_at < a.started_at ? l : a), null);
  const newest = logs.reduce<LLMExecutionLog | null>((a, l) => (!a || l.started_at > a.started_at ? l : a), null);
  if (!oldest) return `${plural(total, "LLM call")} recorded.`;
  const today = new Date(oldest.started_at).toDateString() === new Date().toDateString();
  const since = today ? `${formatClock(oldest.started_at, false)} today` : formatStamp(oldest.started_at);
  return `${plural(total, "LLM call")} since ${since} on ${newest?.model ?? oldest.model}.`;
}

function dbSentence(db: DatabaseStatus | null): { text: string; down: boolean } {
  if (!db) return { text: "", down: false };
  if (db.status !== "connected") return { text: `${dbLabel(db.dialect)} is ${db.status}. Figures below may be stale.`, down: true };
  const tables = Object.keys(db.table_counts ?? {}).length;
  const mode = db.wal_mode ? `in ${db.wal_mode.toUpperCase()} mode` : `with ${String(db.pool?.pool_class ?? "a pool")}`;
  return { text: `${dbLabel(db.dialect)} ${mode}, ${plural(tables, "table")}.`, down: false };
}

export function ObservabilityPanel({
  dbStatus,
  metrics,
  conversations,
  logs,
  busy,
  onRefresh,
  onSelectConversation,
}: ObservabilityPanelProps) {
  const [chosenTab, setChosenTab] = useState<LogTab | null>(null);
  const [operationFilter, setOperationFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchId, setSearchId] = useState("");

  // Open on whichever list has something in it, until the user picks.
  const tab: LogTab = chosenTab ?? (logs.length ? "calls" : "conversations");
  const db = dbSentence(dbStatus);
  const dbDown = db.down;
  const hasCalls = !dbDown && !!metrics && metrics.total_calls > 0;

  const operations = Array.from(new Set(logs.map((l) => l.operation))).sort();
  const filteredLogs = logs.filter((log) => {
    if (operationFilter !== "all" && log.operation !== operationFilter) return false;
    if (statusFilter === "success" && isFailure(log)) return false;
    if (statusFilter === "error" && !isFailure(log)) return false;
    if (searchId.trim()) {
      const q = searchId.trim().toLowerCase();
      const hay = `${log.conversation_id ?? ""} ${log.email_id ?? ""} ${log.prompt_hash ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const failures = logs.filter(isFailure);
  const successBase = (() => {
    if (!metrics) return "";
    if (metrics.error_count === 0) return `none of ${formatCount(metrics.total_calls)} failed`;
    const one = metrics.error_count === 1 && failures.length === 1 ? `, a ${failures[0].operation} ${failureLabel(failures[0])}` : "";
    return `${formatCount(metrics.error_count)} of ${formatCount(metrics.total_calls)} failed${one}`;
  })();

  const kpis: { label: string; value: string; base: string }[] = [
    {
      label: "p95 latency",
      value: hasCalls ? formatMs(metrics.p95_latency_ms) : "—",
      base: hasCalls ? `avg ${formatMs(metrics.avg_latency_ms)} across ${plural(metrics.total_calls, "call")}` : "No calls yet",
    },
    {
      label: "Calls that succeeded",
      value: hasCalls ? pct(metrics.success_rate_pct) : "—",
      base: hasCalls ? successBase : "No calls yet",
    },
    {
      label: "Tokens used",
      value: hasCalls ? formatCount(metrics.total_tokens) : "—",
      base: hasCalls ? `${formatCount(Math.round(metrics.total_tokens / metrics.total_calls))} per call on average` : "No calls yet",
    },
    {
      label: "Replies rated helpful",
      value: !dbDown && metrics?.approval_rate_pct != null ? `${Math.round(metrics.approval_rate_pct)}%` : "—",
      base:
        !dbDown && metrics && metrics.rated_messages > 0
          ? `${formatCount(metrics.positive_ratings)} of ${plural(metrics.rated_messages, "rated reply", "rated replies")}`
          : "No rated replies yet",
    },
  ];

  const ranked = [...(metrics?.by_operation ?? [])].sort((a, b) => b.p95_latency_ms - a.p95_latency_ms);
  const slowest = ranked[0]?.p95_latency_ms ?? 0;

  return (
    <section className="mx-auto flex max-w-[1180px] flex-col gap-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-title">Observability</h1>
          <p className={`text-small ${dbDown ? "text-negative" : "text-ink-2"}`}>
            {headerSentence(logs, metrics)} {db.text}
          </p>
        </div>
        <button type="button" disabled={busy} onClick={() => void onRefresh()} className="btn">
          <RefreshCw aria-hidden="true" className="h-[14px] w-[14px]" />
          Refresh
        </button>
      </header>

      <dl className="grid grid-cols-2 border-y border-line md:grid-cols-4">
        {kpis.map((k, i) => (
          <div
            key={k.label}
            className={`flex flex-col gap-1 py-4 md:px-6 ${i > 0 ? "md:border-l md:border-line" : "md:pl-0"} ${i % 2 === 1 ? "border-l border-line pl-4 md:pl-6" : ""}`}
          >
            <dt className="text-small text-ink-2">{k.label}</dt>
            <dd className="m-0 text-figure tabular-nums">{k.value}</dd>
            <span className="text-meta text-ink-3">{k.base}</span>
          </div>
        ))}
      </dl>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        {logs.length > 0 ? (
          <LatencyChart logs={logs} p95={metrics?.p95_latency_ms ?? null} />
        ) : (
          <div className="flex min-h-[200px] items-center justify-center rounded-lg border border-line text-small text-ink-3">
            No LLM calls yet. Sort the inbox to see latency here.
          </div>
        )}
        <div className="flex flex-col gap-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="text-body font-medium">Slowest operations</h2>
            <span className="text-meta text-ink-3">by p95</span>
          </div>
          {ranked.length === 0 ? (
            <p className="text-small text-ink-3">Nothing to rank yet.</p>
          ) : (
            <ol className="flex flex-col border-t border-line">
              {ranked.map((op) => (
                <li key={op.operation} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 gap-y-1 border-b border-line py-3 text-small">
                  <span className="font-mono text-meta text-ink">{op.operation}</span>
                  <span className="text-right font-mono text-meta text-ink">{formatMs(op.p95_latency_ms)}</span>
                  <span aria-hidden="true" className="col-span-2 h-1 rounded-xs bg-surface-raised">
                    <span
                      className="block h-full rounded-xs bg-ink-3"
                      style={{ width: `${slowest > 0 ? Math.max(2, (op.p95_latency_ms / slowest) * 100) : 0}%` }}
                    />
                  </span>
                  <span className="col-span-2 text-meta text-ink-3">
                    {plural(op.count, "call")}, {formatCount(op.total_tokens)} tokens
                    {op.error_count > 0 ? `, ${formatCount(op.error_count)} failed` : ""}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </div>
      </div>

      <div className="flex flex-col">
        <div role="tablist" aria-label="Logs" className="flex gap-6 border-b border-line">
          {(
            [
              ["calls", "Calls", logs.length],
              ["conversations", "Conversations", conversations.length],
            ] as const
          ).map(([id, label, count]) => (
            <button
              key={id}
              type="button"
              role="tab"
              id={`obs-tab-${id}`}
              aria-controls={`obs-panel-${id}`}
              aria-selected={tab === id}
              onClick={() => setChosenTab(id)}
              className={`h-9 text-small transition-colors duration-150 ${tab === id ? "text-ink shadow-tab" : "text-ink-2 hover:text-ink"}`}
            >
              {label}
              <span className="ml-1 font-mono text-meta text-ink-3">{count}</span>
            </button>
          ))}
        </div>

        {tab === "calls" ? (
          <div role="tabpanel" id="obs-panel-calls" aria-labelledby="obs-tab-calls" className="flex flex-col">
            <div className="flex flex-wrap items-center justify-between gap-3 py-3">
              <label className="relative w-full max-w-[280px]">
                <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 h-[14px] w-[14px] -translate-y-1/2 text-ink-3" />
                <input
                  type="search"
                  value={searchId}
                  onChange={(e) => setSearchId(e.target.value)}
                  aria-label="Filter by conversation, email or prompt hash"
                  placeholder="Conversation, email or hash"
                  className="input pl-8"
                />
              </label>
              <div className="flex gap-2">
                <select aria-label="Filter operation" value={operationFilter} onChange={(e) => setOperationFilter(e.target.value)} className="select">
                  <option value="all">All operations</option>
                  {operations.map((op) => (
                    <option key={op} value={op}>
                      {op}
                    </option>
                  ))}
                </select>
                <select aria-label="Filter status" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="select">
                  <option value="all">All statuses</option>
                  <option value="success">ok</option>
                  <option value="error">failed</option>
                </select>
              </div>
            </div>
            {filteredLogs.length === 0 ? (
              <p className="py-6 text-small text-ink-3">
                {logs.length === 0 ? "No LLM calls yet. Sort the inbox to see latency here." : "No calls match these filters."}
              </p>
            ) : (
              <div className="scroll max-h-[480px]">
                <table className="w-full min-w-[720px] text-small">
                  <thead className="sticky top-0 bg-surface-page">
                    <tr className="text-left text-ink-2">
                      <th className="py-2 pr-3 font-normal">Time</th>
                      <th className="py-2 pr-3 font-normal">Operation</th>
                      <th className="py-2 pr-3 font-normal">Email or conversation</th>
                      <th className="py-2 pr-3 font-normal">Prompt</th>
                      <th className="py-2 pr-3 text-right font-normal">Latency</th>
                      <th className="py-2 pr-3 text-right font-normal">Tokens</th>
                      <th className="py-2 font-normal">Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredLogs.map((log) => (
                      <tr key={log.id} className="border-t border-line">
                        <td className="py-2 pr-3 font-mono text-meta">{formatClock(log.started_at)}</td>
                        <td className="py-2 pr-3 font-mono text-meta">{log.operation}</td>
                        <td className="py-2 pr-3 font-mono text-meta">{log.email_id ?? log.conversation_id ?? "—"}</td>
                        <td className="py-2 pr-3 font-mono text-meta" title={log.prompt_hash ?? undefined}>
                          {log.prompt_key ?? "—"} {log.prompt_hash ? log.prompt_hash.slice(0, 7) : ""}
                        </td>
                        <td className="py-2 pr-3 text-right font-mono text-meta">{formatMs(log.latency_ms)}</td>
                        <td className="py-2 pr-3 text-right font-mono text-meta">{formatCount(log.total_tokens)}</td>
                        <td className={`py-2 ${isFailure(log) ? "text-negative" : "text-ink-2"}`} title={log.error_message ?? undefined}>
                          {isFailure(log) ? failureLabel(log) : "ok"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        ) : (
          <div role="tabpanel" id="obs-panel-conversations" aria-labelledby="obs-tab-conversations" className="flex flex-col pt-3">
            {conversations.length === 0 ? (
              <p className="py-6 text-small text-ink-3">No conversations yet. Ask the agent about an email to start one.</p>
            ) : (
              <div className="scroll max-h-[480px]">
                <table className="w-full min-w-[720px] text-small">
                  <thead className="sticky top-0 bg-surface-page">
                    <tr className="text-left text-ink-2">
                      <th className="py-2 pr-3 font-normal">Conversation</th>
                      <th className="py-2 pr-3 font-normal">About</th>
                      <th className="py-2 pr-3 font-normal">Title</th>
                      <th className="py-2 pr-3 text-right font-normal">Turns</th>
                      <th className="py-2 pr-3 text-right font-normal">Avg latency</th>
                      <th className="py-2 pr-3 font-normal">Rated</th>
                      <th className="py-2 font-normal">
                        <span className="sr-only">Action</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {conversations.map((conv) => (
                      <tr key={conv.id} className="border-t border-line">
                        <td className="py-2 pr-3">
                          <button
                            type="button"
                            title="Show this conversation's calls"
                            onClick={() => {
                              setSearchId(conv.id);
                              setChosenTab("calls");
                            }}
                            className="font-mono text-meta text-accent-text hover:underline"
                          >
                            {conv.id}
                          </button>
                        </td>
                        <td className="py-2 pr-3 font-mono text-meta text-ink-2">{conv.email_id ?? "whole inbox"}</td>
                        <td className="max-w-[320px] truncate py-2 pr-3">{conv.title}</td>
                        <td className="py-2 pr-3 text-right font-mono text-meta">{conv.message_count}</td>
                        <td className="py-2 pr-3 text-right font-mono text-meta">{formatMs(conv.avg_latency_ms)}</td>
                        <td className="py-2 pr-3 font-mono text-meta text-ink-2">
                          +{conv.positive_ratings} <span className={conv.negative_ratings ? "text-negative" : ""}>−{conv.negative_ratings}</span>
                        </td>
                        <td className="py-2 text-right">
                          <button type="button" onClick={() => onSelectConversation(conv.id, conv.email_id)} className="btn btn-quiet">
                            Open
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
}

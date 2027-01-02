"use client";

import { useState } from "react";
import {
  Activity,
  ArrowUpRight,
  CheckCircle2,
  Database,
  RefreshCw,
  Search,
  ThumbsUp,
  Timer,
} from "lucide-react";
import type {
  ConversationSummary,
  DatabaseStatus,
  LLMExecutionLog,
  ObservabilityMetrics,
} from "@/types";

interface ObservabilityPanelProps {
  dbStatus: DatabaseStatus | null;
  metrics: ObservabilityMetrics | null;
  conversations: ConversationSummary[];
  logs: LLMExecutionLog[];
  busy: boolean;
  onRefresh: () => Promise<void | boolean>;
  onSelectConversation: (conversationId: string, emailId?: string | null) => void;
}

const OP_BADGE: Record<string, string> = {
  categorize: "text-violet ring-violet/35 bg-violet/[0.08]",
  extract_actions: "text-amber ring-amber/35 bg-amber/[0.08]",
  chat: "text-teal ring-teal/35 bg-teal/[0.08]",
  generate_draft: "text-lime ring-lime/35 bg-lime/[0.08]",
};

export function ObservabilityPanel({
  dbStatus,
  metrics,
  conversations,
  logs,
  busy,
  onRefresh,
  onSelectConversation,
}: ObservabilityPanelProps) {
  const [operationFilter, setOperationFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [searchId, setSearchId] = useState("");

  const filteredLogs = logs.filter((log) => {
    if (operationFilter !== "all" && log.operation !== operationFilter) return false;
    if (statusFilter !== "all" && log.status !== statusFilter) return false;
    if (searchId.trim()) {
      const q = searchId.trim().toLowerCase();
      const hay = `${log.conversation_id ?? ""} ${log.email_id ?? ""} ${log.prompt_hash ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  const approvalPct = metrics?.approval_rate_pct ?? null;

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="kicker !font-normal">Telemetry, Quality &amp; System Health</h2>
          <p className="mt-1 text-[13px] text-ink-2">
            Database health, conversation sessions, latency, token usage and quality ratings.
          </p>
        </div>
        <button type="button" disabled={busy} onClick={() => void onRefresh()} className="btn">
          <RefreshCw aria-hidden="true" className={`h-4 w-4 ${busy ? "animate-spin" : ""}`} />
          Ping DB &amp; Refresh Metrics
        </button>
      </div>

      {/* Database Connectivity & KPI Cards */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-12">
        <div className="glass border border-lime/30 p-5 ring-1 ring-lime/30 lg:col-span-5">
          <div className="mb-3.5 flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-medium text-ink">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-lime/[0.08] text-lime">
                <Database className="h-4 w-4" />
              </span>
              Database Connectivity
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lime/[0.08] px-2.5 py-0.5 text-xs font-medium text-lime ring-1 ring-lime/30">
              <CheckCircle2 className="h-3 w-3" />
              {dbStatus?.status ?? "unknown"}
            </span>
          </div>

          {dbStatus ? (
            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-3 gap-2 rounded-xl border border-line bg-glass p-3">
                <div>
                  <span className="block text-xs font-medium uppercase tracking-wider text-ink-3">
                    Dialect
                  </span>
                  <span className="mt-0.5 block font-mono font-medium text-ink">
                    {dbStatus.dialect}
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium uppercase tracking-wider text-ink-3">
                    Ping Latency
                  </span>
                  <span className="mt-0.5 block font-mono font-medium tabular-nums text-lime">
                    {dbStatus.db_latency_ms} ms
                  </span>
                </div>
                <div>
                  <span className="block text-xs font-medium uppercase tracking-wider text-ink-3">
                    Journal / Pool
                  </span>
                  <span className="mt-0.5 block truncate font-mono font-medium text-ink">
                    {dbStatus.wal_mode || String(dbStatus.pool?.pool_class ?? "pooled")}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                {Object.entries(dbStatus.table_counts).map(([table, count]) => (
                  <div
                    key={table}
                    className="rounded-xl border border-line bg-glass px-3 py-2"
                  >
                    <span className="block truncate font-mono text-xs text-ink-3">
                      {table}
                    </span>
                    <span className="mt-0.5 block text-base font-medium tabular-nums text-ink">
                      {count}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-xs text-ink-3">Loading database status...</p>
          )}
        </div>

        {/* Quality & Timing KPIs */}
        <div className="grid min-w-0 grid-cols-[minmax(0,1fr)] gap-3.5 sm:grid-cols-3 lg:col-span-7">
          <div className="glass border border-line p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
              <Timer className="h-3.5 w-3.5 text-violet" />
              Timing (Avg / P95)
            </div>
            <p className="mt-2.5 text-[34px] font-light leading-tight tabular-nums text-ink">
              {metrics ? `${metrics.avg_latency_ms.toFixed(0)} ms` : "—"}
            </p>
            <p className="mt-1 text-xs tabular-nums text-ink-3">
              P95: {metrics ? `${metrics.p95_latency_ms.toFixed(0)} ms` : "—"}
            </p>
          </div>

          <div className="glass border border-line p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
              <Activity className="h-3.5 w-3.5 text-lime" />
              Reliability &amp; Tokens
            </div>
            <p className="mt-2.5 text-[34px] font-light leading-tight tabular-nums text-ink">
              {metrics ? `${metrics.success_rate_pct}%` : "—"}
            </p>
            <p className="mt-1 text-xs tabular-nums text-ink-3">
              {metrics
                ? `${metrics.total_calls} calls · ${metrics.total_tokens.toLocaleString()} tokens`
                : "—"}
            </p>
          </div>

          <div className="glass border border-line p-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-ink-3">
              <ThumbsUp className="h-3.5 w-3.5 text-amber" />
              Quality Feedback
            </div>
            <p className="mt-2.5 text-[34px] font-light leading-tight tabular-nums text-ink">
              {approvalPct != null ? `${approvalPct}%` : "No ratings"}
            </p>
            {approvalPct != null && (
              <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-glass">
                <div
                  className="h-full rounded-full bg-lime transition-all"
                  style={{ width: `${Math.min(100, Math.max(0, approvalPct))}%` }}
                />
              </div>
            )}
            <p className="mt-1.5 text-xs tabular-nums text-ink-3">
              {metrics
                ? `+${metrics.positive_ratings} / -${metrics.negative_ratings} (${metrics.total_conversations} convs)`
                : "—"}
            </p>
          </div>

          {/* Per-Operation Breakdown */}
          <div className="glass border border-line p-4 sm:col-span-3">
            <h3 className="mb-2.5 text-xs font-medium uppercase tracking-wide text-ink-2">
              Latency &amp; Tokens by Operation
            </h3>
            {metrics && metrics.by_operation.length > 0 ? (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-xs text-ink-3">
                      <th className="py-1.5 pr-3">Operation</th>
                      <th className="py-1.5 pr-3">Calls</th>
                      <th className="py-1.5 pr-3">Errors</th>
                      <th className="py-1.5 pr-3">Avg ms</th>
                      <th className="py-1.5 pr-3">P95 ms</th>
                      <th className="py-1.5">Tokens</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line tabular-nums">
                    {metrics.by_operation.map((op) => (
                      <tr
                        key={op.operation}
                        className="hover:bg-glass"
                      >
                        <td className="py-2 pr-3">
                          <span
                            className={`inline-flex rounded-md px-2 py-0.5 font-mono text-xs font-medium ring-1${
                              OP_BADGE[op.operation] ??
                              "bg-glass text-ink-2"
                            }`}
                          >
                            {op.operation}
                          </span>
                        </td>
                        <td className="py-2 pr-3 font-medium text-ink">
                          {op.count}
                        </td>
                        <td className="py-2 pr-3 text-coral">
                          {op.error_count}
                        </td>
                        <td className="py-2 pr-3 font-mono text-ink-2">
                          {op.avg_latency_ms}
                        </td>
                        <td className="py-2 pr-3 font-mono text-ink-2">
                          {op.p95_latency_ms}
                        </td>
                        <td className="py-2 font-mono text-ink-2">
                          {op.total_tokens.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="text-xs text-ink-3">No LLM operations recorded yet.</p>
            )}
          </div>
        </div>
      </div>

      {/* Logged Conversations */}
      <div className="glass border border-line p-5">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-medium text-ink">
              Logged Conversations ({conversations.length})
            </h3>
            <p className="text-xs text-ink-3">
              Click a conversation ID to filter trace logs, or jump straight back into that
              Copilot thread.
            </p>
          </div>
        </div>
        {conversations.length === 0 ? (
          <p className="text-xs text-ink-3">
            No conversations yet. Ask a question in Email Agent Copilot to start a
            logged conversation.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-xs text-ink-3">
                  <th className="py-2 pr-3">Conversation ID</th>
                  <th className="py-2 pr-3">Scope</th>
                  <th className="py-2 pr-3">Email ID</th>
                  <th className="py-2 pr-3">Title</th>
                  <th className="py-2 pr-3">Turns</th>
                  <th className="py-2 pr-3">Avg Latency</th>
                  <th className="py-2 pr-3">Quality</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line tabular-nums">
                {conversations.map((conv) => (
                  <tr
                    key={conv.id}
                    className="hover:bg-glass"
                  >
                    <td className="py-2.5 pr-3 font-mono text-xs">
                      <button
                        type="button"
                        onClick={() => setSearchId(conv.id)}
                        className="font-medium text-violet hover:underline"
                      >
                        {conv.id}
                      </button>
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className="rounded-md bg-glass px-1.5 py-0.5 text-xs font-medium text-ink-2">
                        {conv.scope}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-xs text-ink-2">
                      {conv.email_id ?? "inbox"}
                    </td>
                    <td className="max-w-xs truncate py-2.5 pr-3 font-medium text-ink">
                      {conv.title}
                    </td>
                    <td className="py-2.5 pr-3 text-ink-2">
                      {conv.message_count}
                    </td>
                    <td className="py-2.5 pr-3 font-mono text-ink-2">
                      {conv.avg_latency_ms != null ? `${conv.avg_latency_ms} ms` : "—"}
                    </td>
                    <td className="py-2.5 pr-3 font-medium">
                      <span className="text-lime">
                        +{conv.positive_ratings}
                      </span>{" "}
                      /{" "}
                      <span className="text-coral">
                        -{conv.negative_ratings}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onSelectConversation(conv.id, conv.email_id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-violet/30 bg-violet/[0.08] px-2 py-1 text-xs font-medium text-violet hover:bg-violet/[0.08]"
                      >
                        Open
                        <ArrowUpRight className="h-3 w-3" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Execution Trace Logs */}
      <div className="glass border border-line p-5">
        <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-medium text-ink">
            LLM Execution Trace Logs ({filteredLogs.length})
          </h3>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-ink-3" />
              <input
                type="search"
                value={searchId}
                onChange={(e) => setSearchId(e.target.value)}
                placeholder="Filter conversation_id / email_id / hash..."
                className="input !w-full sm:!w-72 !py-1.5 !pl-8 !text-xs"
              />
            </div>
            <select
              aria-label="Filter operation"
              value={operationFilter}
              onChange={(e) => setOperationFilter(e.target.value)}
              className="rounded-xl border border-line bg-glass-2 px-2.5 py-1.5 text-xs font-medium text-ink-2"
            >
              <option value="all">All Operations</option>
              <option value="categorize">categorize</option>
              <option value="extract_actions">extract_actions</option>
              <option value="chat">chat</option>
              <option value="generate_draft">generate_draft</option>
            </select>
            <select
              aria-label="Filter status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="rounded-xl border border-line bg-glass-2 px-2.5 py-1.5 text-xs font-medium text-ink-2"
            >
              <option value="all">All Statuses</option>
              <option value="success">success</option>
              <option value="error">error</option>
            </select>
          </div>
        </div>

        <div className="sleek-scroll max-h-96 overflow-auto rounded-xl border border-line">
          <table className="w-full text-left text-xs">
            <thead className="sticky top-0 bg-glass backdrop-blur">
              <tr className="border-b border-line text-xs text-ink-3">
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Op</th>
                <th className="px-3 py-2">Email / Conv ID</th>
                <th className="px-3 py-2">Prompt Hash</th>
                <th className="px-3 py-2">Model</th>
                <th className="px-3 py-2">Latency</th>
                <th className="px-3 py-2">Tokens</th>
                <th className="px-3 py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line tabular-nums">
              {filteredLogs.map((log) => (
                <tr
                  key={log.id}
                  className="hover:bg-glass"
                >
                  <td className="whitespace-nowrap px-3 py-2 text-xs text-ink-3">
                    {new Date(log.started_at).toLocaleTimeString()}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`inline-flex rounded-md px-2 py-0.5 font-mono text-xs font-medium ring-1${
                        OP_BADGE[log.operation] ??
                        "bg-glass text-ink-2"
                      }`}
                    >
                      {log.operation}
                    </span>
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-ink-2">
                    {log.email_id ?? "—"}
                    {log.conversation_id ? ` · ${log.conversation_id}` : ""}
                  </td>
                  <td className="px-3 py-2 font-mono text-xs text-ink-3">
                    {log.prompt_hash ?? "—"}
                  </td>
                  <td className="px-3 py-2 text-xs text-ink-2">
                    {log.provider}/{log.model}
                  </td>
                  <td className="px-3 py-2 font-mono text-ink-2">
                    {log.latency_ms} ms
                  </td>
                  <td className="px-3 py-2 font-mono text-ink-2">
                    {log.total_tokens}
                  </td>
                  <td className="px-3 py-2">
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-medium${
                        log.status === "success"
                          ? "bg-lime/[0.08] text-lime ring-1 ring-lime/30"
                          : "bg-coral/[0.08] text-coral ring-1 ring-coral/30"
                      }`}
                    >
                      {log.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

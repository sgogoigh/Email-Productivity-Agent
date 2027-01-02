import "@testing-library/jest-dom/vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { niceStep, phasesOf } from "@/components/LatencyChart";
import { ObservabilityPanel } from "@/components/ObservabilityPanel";
import type { DatabaseStatus, LLMExecutionLog, ObservabilityMetrics } from "@/types";

const log = (i: number, operation: string, latency: number, status = "success", error: string | null = null): LLMExecutionLog => ({
  id: `log-${i}`,
  request_id: null,
  operation,
  conversation_id: null,
  email_id: `email-00${i}`,
  prompt_key: "categorization",
  prompt_hash: "3f9a21c0ffee",
  provider: "gemini",
  model: "gemini-2.0-flash",
  started_at: `2026-11-15T09:4${i}:00Z`,
  completed_at: `2026-11-15T09:4${i}:01Z`,
  latency_ms: latency,
  input_tokens: 100,
  output_tokens: 20,
  total_tokens: 120,
  parse_valid: status === "success",
  status,
  error_message: error,
  output_preview: null,
});

const logs = [
  log(1, "categorize", 610),
  log(2, "categorize", 30000, "error", "Request timed out after 30 s"),
  log(3, "extract_actions", 490),
  log(4, "chat", 1380),
];

const metrics: ObservabilityMetrics = {
  total_calls: 4,
  success_count: 3,
  error_count: 1,
  success_rate_pct: 75,
  avg_latency_ms: 827,
  p95_latency_ms: 1380,
  total_tokens: 480,
  parse_valid_rate_pct: 75,
  total_conversations: 0,
  rated_messages: 4,
  positive_ratings: 3,
  negative_ratings: 1,
  approval_rate_pct: 75,
  by_operation: [
    { operation: "categorize", count: 2, success_count: 1, error_count: 1, avg_latency_ms: 610, p95_latency_ms: 610, total_tokens: 240 },
    { operation: "chat", count: 1, success_count: 1, error_count: 0, avg_latency_ms: 1380, p95_latency_ms: 1380, total_tokens: 120 },
  ],
};

const db: DatabaseStatus = {
  status: "connected",
  dialect: "sqlite",
  wal_mode: "wal",
  db_latency_ms: 4,
  pool: {},
  table_counts: { emails: 1, prompts: 3, drafts: 0, conversations: 0, chat_messages: 0, llm_execution_logs: 4 },
};

const panel = (props: Partial<Parameters<typeof ObservabilityPanel>[0]> = {}) => (
  <ObservabilityPanel
    dbStatus={db}
    metrics={metrics}
    conversations={[]}
    logs={logs}
    busy={false}
    onRefresh={vi.fn(async () => true)}
    onSelectConversation={vi.fn()}
    {...props}
  />
);

describe("LatencyChart helpers", () => {
  it("picks 1-2-5 steps with at most four ticks", () => {
    expect(niceStep(2180)).toBe(1000);
    expect(niceStep(18)).toBe(5);
    expect(niceStep(0)).toBe(1);
  });

  it("groups consecutive sort and chat calls into phases", () => {
    expect(phasesOf(logs).map((p) => [p.sort, p.start, p.end])).toEqual([
      [true, 0, 2],
      [false, 3, 3],
    ]);
  });
});

describe("ObservabilityPanel", () => {
  it("shows four KPIs with baselines and names the one failure", () => {
    render(panel());
    expect(screen.getByText("SQLite in WAL mode, 6 tables.", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("avg 827 ms across 4 calls")).toBeInTheDocument();
    expect(screen.getByText("1 of 4 failed, a categorize timeout")).toBeInTheDocument();
    expect(screen.getByText("120 per call on average")).toBeInTheDocument();
    expect(screen.getByText("3 of 4 rated replies")).toBeInTheDocument();
    expect(screen.getByRole("img", { name: /latency for 4 calls/ })).toBeInTheDocument();
  });

  it("opens on Calls when there are logs, filters by status, and offers a table view", () => {
    render(panel());
    expect(screen.getByRole("tab", { name: /Calls/ })).toHaveAttribute("aria-selected", "true");
    fireEvent.change(screen.getByLabelText("Filter status"), { target: { value: "error" } });
    const rows = within(screen.getByRole("tabpanel")).getAllByRole("row");
    expect(rows).toHaveLength(2);
    expect(rows[1]).toHaveTextContent("timeout");
    fireEvent.click(screen.getByRole("button", { name: "View as table" }));
    expect(screen.getByRole("table", { name: /Latency per call/ })).toBeInTheDocument();
  });

  it("shows dashes and the empty sentence when there are no calls, and a negative header when the DB is down", () => {
    const { rerender } = render(panel({ logs: [], metrics: { ...metrics, total_calls: 0, by_operation: [], approval_rate_pct: null, rated_messages: 0 } }));
    expect(screen.getAllByText("—")).toHaveLength(4);
    expect(screen.getAllByText("No LLM calls yet. Sort the inbox to see latency here.").length).toBeGreaterThan(0);
    expect(screen.getByRole("tab", { name: /Conversations/ })).toHaveAttribute("aria-selected", "true");

    rerender(panel({ dbStatus: { ...db, status: "disconnected" } }));
    expect(screen.getByText(/SQLite is disconnected/)).toHaveClass("text-negative");
    expect(screen.getAllByText("—")).toHaveLength(4);
  });
});

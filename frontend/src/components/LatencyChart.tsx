"use client";

import { useState } from "react";
import { formatClock, formatMs, plural } from "@/lib/format";
import type { LLMExecutionLog } from "@/types";

// Hand-drawn SVG: one series, one reference line, failures as points. No chart library.

const W = 720;
const H = 240;
const LEFT = 44;
const RIGHT = 712;
const TOP = 60;
const ERR_Y = 40;
const BOTTOM = 216;

const SORT_OPS = new Set(["categorize", "extract_actions"]);

export function isFailure(log: LLMExecutionLog): boolean {
  return log.status !== "success";
}

export function failureLabel(log: LLMExecutionLog): string {
  return /timeout|timed out/i.test(log.error_message ?? "") ? "timeout" : "error";
}

/** Step of 1, 2 or 5 x 10^k so the axis gets at most four ticks above zero. */
export function niceStep(max: number): number {
  if (max <= 0) return 1;
  const raw = max / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  for (const m of [1, 2, 5, 10]) {
    if (m * mag >= raw) return m * mag;
  }
  return 10 * mag;
}

function tickLabel(ms: number): string {
  if (ms === 0) return "0";
  if (ms < 1000) return `${Number(ms.toPrecision(3))} ms`;
  return `${Number((ms / 1000).toPrecision(3))} s`;
}

interface Phase {
  sort: boolean;
  start: number;
  end: number;
}

export function phasesOf(calls: LLMExecutionLog[]): Phase[] {
  const phases: Phase[] = [];
  calls.forEach((log, i) => {
    const sort = SORT_OPS.has(log.operation);
    const last = phases[phases.length - 1];
    if (last && last.sort === sort) last.end = i;
    else phases.push({ sort, start: i, end: i });
  });
  return phases;
}

export function LatencyChart({ logs, p95 }: { logs: LLMExecutionLog[]; p95: number | null }) {
  const [asTable, setAsTable] = useState(false);
  const calls = [...logs].sort((a, b) => a.started_at.localeCompare(b.started_at));
  const ok = calls.filter((l) => !isFailure(l));
  const failed = calls.filter(isFailure);
  const maxOk = Math.max(0, ...ok.map((l) => l.latency_ms), p95 ?? 0);
  const step = niceStep(maxOk);
  const yMax = Math.max(step, Math.ceil(maxOk / step) * step);
  const ticks = Array.from({ length: Math.round(yMax / step) + 1 }, (_, i) => i * step);
  const x = (i: number) => (calls.length <= 1 ? LEFT : LEFT + ((RIGHT - LEFT) * i) / (calls.length - 1));
  const y = (ms: number) => BOTTOM - ((BOTTOM - TOP) * Math.min(ms, yMax)) / yMax;

  // Break the line at failures so a timeout is a point, not a spike.
  const segments: string[] = [];
  let current: string[] = [];
  calls.forEach((log, i) => {
    if (isFailure(log)) {
      if (current.length) segments.push(current.join(" "));
      current = [];
    } else {
      current.push(`${x(i).toFixed(1)},${y(log.latency_ms).toFixed(1)}`);
    }
  });
  if (current.length) segments.push(current.join(" "));

  const phases = phasesOf(calls);
  const labelPhases = phases.length <= 4;
  const boundary = phases.length === 2 ? phases[1].start : null;

  const summary =
    `Line chart of latency for ${plural(calls.length, "call")}, in order. ` +
    (p95 != null ? `p95 is ${formatMs(p95)}. ` : "") +
    (failed.length ? `${plural(failed.length, "call")} failed.` : "No calls failed.");

  return (
    <figure className="m-0 flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <h2 className="text-body font-medium">Latency per call, in order</h2>
        <div className="flex items-center gap-4 text-meta text-ink-3">
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="inline-block w-[14px] border-t border-ink-2" />
            latency
          </span>
          <span className="inline-flex items-center gap-1">
            <span aria-hidden="true" className="inline-block w-[14px] border-t border-dashed border-accent" />
            p95
          </span>
          <button type="button" onClick={() => setAsTable((v) => !v)} aria-pressed={asTable} className="btn btn-quiet">
            {asTable ? "View as chart" : "View as table"}
          </button>
        </div>
      </div>

      {asTable ? (
        <div className="scroll max-h-[240px]">
          <table className="w-full text-small">
            <caption className="sr-only">Latency per call, oldest first</caption>
            <thead>
              <tr className="text-left text-ink-2">
                <th className="py-1 pr-3 font-normal">#</th>
                <th className="py-1 pr-3 font-normal">Time</th>
                <th className="py-1 pr-3 font-normal">Operation</th>
                <th className="py-1 pr-3 text-right font-normal">Latency</th>
                <th className="py-1 font-normal">Status</th>
              </tr>
            </thead>
            <tbody>
              {calls.map((log, i) => (
                <tr key={log.id} className="border-t border-line">
                  <td className="py-1 pr-3 font-mono text-meta text-ink-3">{i + 1}</td>
                  <td className="py-1 pr-3 font-mono text-meta">{formatClock(log.started_at)}</td>
                  <td className="py-1 pr-3 font-mono text-meta">{log.operation}</td>
                  <td className="py-1 pr-3 text-right font-mono text-meta">{formatMs(log.latency_ms)}</td>
                  <td className={`py-1 ${isFailure(log) ? "text-negative" : "text-ink-2"}`}>{isFailure(log) ? failureLabel(log) : "ok"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={summary} className="block h-auto w-full">
          {ticks.map((t) => (
            <g key={t}>
              <line x1={LEFT} x2={RIGHT} y1={y(t)} y2={y(t)} className="stroke-line" strokeWidth={1} />
              <text x={LEFT - 8} y={y(t) + 4} textAnchor="end" className="fill-ink-3 font-mono text-meta">
                {tickLabel(t)}
              </text>
            </g>
          ))}
          {labelPhases &&
            phases.map((ph, i) => (
              <g key={ph.start}>
                {i > 0 && (
                  <line x1={x(ph.start)} x2={x(ph.start)} y1={8} y2={BOTTOM} className="stroke-line-2" strokeDasharray="2 3" />
                )}
                <text x={x(ph.start) + 6} y={20} className="fill-ink-3 text-meta">
                  {ph.sort ? "Sort run" : "Chat and drafts"}, {plural(ph.end - ph.start + 1, "call")}
                </text>
              </g>
            ))}
          {segments.map((pts) =>
            pts.includes(" ") ? (
              <polyline key={pts} points={pts} fill="none" className="stroke-ink-2" strokeWidth={1.5} strokeLinejoin="round" />
            ) : (
              <circle key={pts} cx={pts.split(",")[0]} cy={pts.split(",")[1]} r={2} className="fill-ink-2" />
            ),
          )}
          {p95 != null && p95 > 0 && (
            <>
              <line x1={LEFT} x2={RIGHT} y1={y(p95)} y2={y(p95)} className="stroke-accent" strokeWidth={1.5} strokeDasharray="4 4" />
              <text x={LEFT + 6} y={y(p95) - 6} className="fill-accent-text text-meta">
                p95 {formatMs(p95)}
              </text>
            </>
          )}
          {calls.map((log, i) =>
            isFailure(log) ? (
              <g key={log.id}>
                <circle cx={x(i)} cy={log.latency_ms > yMax ? ERR_Y : y(log.latency_ms)} r={3.5} className="fill-negative" />
                <text x={x(i) + 8} y={(log.latency_ms > yMax ? ERR_Y : y(log.latency_ms)) + 4} className="fill-negative text-meta">
                  {failureLabel(log)} {formatMs(log.latency_ms)}
                </text>
              </g>
            ) : null,
          )}
          {calls.length > 0 && (
            <>
              <text x={LEFT} y={H - 6} className="fill-ink-3 font-mono text-meta">
                {formatClock(calls[0].started_at, false)}
              </text>
              {boundary != null && (
                <text x={x(boundary)} y={H - 6} textAnchor="middle" className="fill-ink-3 font-mono text-meta">
                  {formatClock(calls[boundary].started_at, false)}
                </text>
              )}
              <text x={RIGHT} y={H - 6} textAnchor="end" className="fill-ink-3 font-mono text-meta">
                {formatClock(calls[calls.length - 1].started_at, false)}
              </text>
            </>
          )}
        </svg>
      )}
    </figure>
  );
}

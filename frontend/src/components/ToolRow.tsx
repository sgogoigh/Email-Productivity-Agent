"use client";

import type { ReactNode } from "react";
import { Check, ChevronRight, CircleDashed, X } from "lucide-react";

export type ToolStatus = "running" | "done" | "failed";

interface ToolRowProps {
  status: ToolStatus;
  /** The verb phrase, in ink: "Sorted as Important", "Reading 1 email". */
  title: ReactNode;
  /** Quieter continuation after the title: ", urgency high". */
  detail?: ReactNode;
  /** Right-aligned figure in mono: "612 ms". */
  meta?: ReactNode;
  /** Evidence shown on demand: reasoning, prompt hash, raw JSON. Without it the row is static. */
  children?: ReactNode;
  defaultOpen?: boolean;
  /** Drop horizontal padding (rows inside chat messages). */
  flush?: boolean;
  className?: string;
}

const STATUS_LABEL: Record<ToolStatus, string> = { running: "Running", done: "Done", failed: "Failed" };

function StatusIcon({ status }: { status: ToolStatus }) {
  const cls = "h-[14px] w-[14px]";
  if (status === "failed") return <X aria-hidden="true" className={`${cls} text-negative`} strokeWidth={2} />;
  if (status === "running") return <CircleDashed aria-hidden="true" className={`${cls} text-ink-3`} strokeWidth={2} />;
  return <Check aria-hidden="true" className={`${cls} text-ink-3`} strokeWidth={2} />;
}

/**
 * A compact record of one agent step (plan §6). Native <details>: collapsed by default,
 * evidence opens on demand. Present tense while running, past tense when done.
 */
export function ToolRow({ status, title, detail, meta, children, defaultOpen = false, flush = false, className = "" }: ToolRowProps) {
  const line = (
    <>
      <StatusIcon status={status} />
      <span className="min-w-0 truncate">
        <span className="sr-only">{STATUS_LABEL[status]}: </span>
        <span className={status === "failed" ? "text-negative" : "text-ink"}>{title}</span>
        {detail}
      </span>
      <span className="font-mono text-meta text-ink-2">{meta}</span>
      {children ? <ChevronRight aria-hidden="true" className="chev h-[14px] w-[14px]" /> : <span aria-hidden="true" />}
    </>
  );

  const cls = `tool ${flush ? "tool-flush" : ""} ${className}`;
  if (!children) {
    return (
      <div className={cls}>
        <div className="tool-line">{line}</div>
      </div>
    );
  }
  return (
    <details className={cls} open={defaultOpen || undefined}>
      <summary className="tool-line">{line}</summary>
      <div className={`pb-3 pt-1 text-small text-ink-2 ${flush ? "pl-6" : "pl-8 pr-3"}`}>{children}</div>
    </details>
  );
}

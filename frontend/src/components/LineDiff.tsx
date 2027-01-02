"use client";

import { ChevronRight } from "lucide-react";
import { diffLines, diffStats } from "@/lib/diff";

interface LineDiffProps {
  before: string;
  after: string;
  label?: string;
}

/** "Your edits since the last save +2 −1": changed lines only, open by default. */
export function LineDiff({ before, after, label = "Your edits since the last save" }: LineDiffProps) {
  const lines = diffLines(before, after).filter((l) => l.kind !== "same" && l.text.trim());
  const { added, removed } = diffStats(lines);
  if (lines.length === 0) return null;

  return (
    <details open className="tool rounded-lg border border-line bg-surface-page">
      <summary className="flex items-center gap-2 px-3 py-2 text-small text-ink-2">
        <ChevronRight aria-hidden="true" className="chev h-[14px] w-[14px]" />
        {label}
        <span className="font-mono text-meta text-positive">+{added}</span>
        <span className="font-mono text-meta text-negative">−{removed}</span>
      </summary>
      <div className="mx-1 mb-1 overflow-hidden rounded-md text-small">
        {lines.map((line, idx) => (
          <div
            key={`${idx}-${line.kind}`}
            className={`grid grid-cols-[20px_minmax(0,1fr)] px-3 py-1 ${
              line.kind === "add" ? "bg-diff-add text-ink" : "bg-diff-remove text-ink-2 line-through decoration-negative"
            }`}
          >
            <span aria-hidden="true" className={`font-mono no-underline ${line.kind === "add" ? "text-positive" : "text-negative"}`}>
              {line.kind === "add" ? "+" : "−"}
            </span>
            <span>
              <span className="sr-only">{line.kind === "add" ? "Added: " : "Removed: "}</span>
              {line.text}
            </span>
          </div>
        ))}
      </div>
    </details>
  );
}

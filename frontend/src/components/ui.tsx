"use client";

import type { HTMLAttributes, ReactNode } from "react";

/** A flat card: used only for the suggested reply, KPIs and the agent block. */
export function Panel({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`rounded-lg border border-line bg-surface-card ${className}`} {...props} />;
}

/** Quiet inline label, body face, a step smaller. */
export function Tag({ className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={`text-meta text-ink-3 ${className}`} {...props} />;
}

/** Keyboard hint shown inside buttons. Hidden from screen readers; the shortcut sheet names it. */
export function Kbd({ children }: { children: ReactNode }) {
  return (
    <span aria-hidden="true" className="kbd">
      {children}
    </span>
  );
}

/** The 3x2 pigeonhole mark with one lit cell. */
export function Mark({ className = "" }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 grid-cols-[repeat(3,6px)] grid-rows-[repeat(2,6px)] gap-0.5 rounded-xs border border-edge p-0.5 ${className}`}
    >
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <span key={i} className={`rounded-[1px] border ${i === 1 ? "border-accent bg-accent" : "border-edge"}`} />
      ))}
    </span>
  );
}

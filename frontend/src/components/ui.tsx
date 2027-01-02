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

/** The empty pigeonhole rack, drawn in hairline strokes (plan §5, empty state). */
export function EmptyRack({ className = "" }: { className?: string }) {
  const cells = [0, 1, 2].flatMap((col) => [0, 1].map((row) => ({ x: 8 + col * 44, y: 8 + row * 36 })));
  return (
    <svg aria-hidden="true" viewBox="0 0 148 96" className={`h-24 w-36 text-edge ${className}`} fill="none" stroke="currentColor" strokeWidth="1">
      <rect x="2.5" y="2.5" width="143" height="83" rx="4" />
      {cells.map(({ x, y }) => (
        <g key={`${x}-${y}`}>
          <rect x={x + 0.5} y={y + 0.5} width="39" height="31" rx="2" />
          <line x1={x + 12} x2={x + 28} y1={y + 26} y2={y + 26} strokeLinecap="round" />
        </g>
      ))}
      <line x1="10" x2="138" y1="92.5" y2="92.5" strokeLinecap="round" />
    </svg>
  );
}

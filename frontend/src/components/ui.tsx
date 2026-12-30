import type { HTMLAttributes, ReactNode } from "react";

export function Glass({ className = "", ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={`glass ${className}`} {...props} />;
}

export function Kicker({ className = "", ...props }: HTMLAttributes<HTMLSpanElement>) {
  return <span className={`kicker ${className}`} {...props} />;
}

export type PillTone = "coral" | "amber" | "violet" | "sky" | "teal" | "lime" | "neutral";

const PILL_TONES: Record<PillTone, string> = {
  coral: "pill-coral",
  amber: "pill-amber",
  violet: "pill-violet",
  sky: "pill-sky",
  teal: "pill-teal",
  lime: "pill-lime",
  neutral: "pill-neutral",
};

export function Pill({ tone = "neutral", children }: { tone?: PillTone; children: ReactNode }) {
  return <span className={`pill ${PILL_TONES[tone]}`}>{children}</span>;
}

"use client";

import { Pill, type PillTone } from "./ui";

interface CategoryBadgeProps {
  category: string | null;
  urgency?: string | null;
}

const CATEGORY_TONES: Record<string, PillTone> = {
  important: "coral",
  "to-do": "amber",
  todo: "amber",
  meeting: "violet",
  vip: "violet",
  newsletter: "sky",
  spam: "neutral",
};

export function CategoryBadge({ category, urgency }: CategoryBadgeProps) {
  if (!category) return <Pill>Unprocessed</Pill>;

  return (
    <span className="inline-flex items-center gap-1.5">
      <Pill tone={CATEGORY_TONES[category.toLowerCase()] ?? "teal"}>{category}</Pill>
      {urgency === "high" && <Pill tone="coral">Urgent</Pill>}
    </span>
  );
}

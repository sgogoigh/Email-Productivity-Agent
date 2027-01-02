"use client";

interface CategoryBadgeProps {
  category: string | null;
  urgency?: string | null;
}

/** Categories are quiet text (plan §4): no pills, dots or colours. Only "Urgent" carries a tone. */
export function categoryTone(category: string | null): string {
  const c = (category ?? "").toLowerCase();
  if (!category || c === "spam") return "text-ink-3";
  if (c === "important") return "font-medium text-ink";
  return "text-ink-2";
}

export function CategoryBadge({ category, urgency }: CategoryBadgeProps) {
  return (
    <span className="inline-flex items-baseline gap-2 text-meta">
      <span className={categoryTone(category)}>{category ?? "Unprocessed"}</span>
      {urgency === "high" && <span className="text-negative">Urgent</span>}
    </span>
  );
}

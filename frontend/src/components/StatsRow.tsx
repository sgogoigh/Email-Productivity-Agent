"use client";

interface StatsRowProps {
  total: number;
  processed: number;
  important: number;
  actionItems: number;
  needsAction: number;
  drafts: number;
  onFilter: (category: string) => void;
}

const pct = (part: number, whole: number) =>
  whole > 0 ? Math.min(100, Math.round((part / whole) * 100)) : 0;

export function StatsRow({
  total,
  processed,
  important,
  actionItems,
  needsAction,
  drafts,
  onFilter,
}: StatsRowProps) {
  const tiles = [
    {
      label: "Processed",
      value: processed,
      note: `${pct(processed, total)}% of ${total}`,
      tone: "text-teal",
      fill: "bg-gradient-to-r from-teal to-violet",
      width: pct(processed, total),
      filter: "All",
    },
    {
      label: "Important",
      value: important,
      note: `of ${total}`,
      tone: "text-coral",
      fill: "bg-coral",
      width: pct(important, total),
      filter: "Important",
    },
    {
      label: "Extracted Tasks",
      value: actionItems,
      note: `${needsAction} to-do or urgent`,
      tone: "text-amber",
      fill: "bg-amber",
      width: pct(needsAction, total),
      filter: "To-Do",
    },
    {
      label: "Drafts ready",
      value: drafts,
      note: "not sent",
      tone: "text-lime",
      fill: "bg-lime",
      width: pct(drafts, total),
      filter: null,
    },
  ];

  return (
    <div className="grid shrink-0 grid-cols-2 gap-3.5 xl:grid-cols-4">
      {tiles.map((t) => {
        const body = (
          <>
            <span className="kicker block">{t.label}</span>
            <span className="mt-1 flex flex-wrap items-baseline gap-2.5">
              <span className="text-[34px] font-light leading-tight tracking-[-0.03em] tabular-nums">
                {t.value}
              </span>
              <span className={`font-mono text-xs ${t.tone}`}>{t.note}</span>
            </span>
            <span aria-hidden="true" className="mt-2.5 block h-1 overflow-hidden rounded bg-glass-2">
              <span className={`block h-full rounded ${t.fill}`} style={{ width: `${t.width}%` }} />
            </span>
          </>
        );
        const cls = "glass px-[18px] py-3.5 text-left";
        const filter = t.filter;
        return filter ? (
          <button
            key={t.label}
            type="button"
            onClick={() => onFilter(filter)}
            className={`${cls} hover:border-line-2`}
          >
            {body}
          </button>
        ) : (
          <div key={t.label} className={cls}>
            {body}
          </div>
        );
      })}
    </div>
  );
}

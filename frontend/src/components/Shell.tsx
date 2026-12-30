"use client";

import { Activity, Brain, Inbox, Moon, PenLine, Sun } from "lucide-react";

export type ActiveTab = "inbox" | "prompts" | "drafts" | "observability";

const ITEMS = [
  { id: "inbox", label: "Inbox & Agent", icon: Inbox },
  { id: "prompts", label: "Prompt Brain", icon: Brain },
  { id: "drafts", label: "Drafts Studio", icon: PenLine },
  { id: "observability", label: "Observability & DB", icon: Activity },
] as const;

interface IconRailProps {
  activeTab: ActiveTab;
  theme: "light" | "dark";
  onSelect: (tab: ActiveTab) => void;
  onToggleTheme: () => void;
}

export function IconRail({ activeTab, theme, onSelect, onToggleTheme }: IconRailProps) {
  const themeLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  const cell =
    "relative grid h-11 w-11 place-items-center rounded-[13px] transition-colors hover:bg-glass-2 hover:text-ink";

  return (
    <nav
      aria-label="Workspace navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex items-center justify-around gap-2.5 border-t border-line bg-base/80 px-3 py-2 backdrop-blur-glass md:inset-y-0 md:right-auto md:w-[76px] md:flex-col md:justify-start md:border-r md:border-t-0 md:bg-base/40 md:px-0 md:py-[22px]"
    >
      <div
        aria-hidden="true"
        className="mb-4 hidden h-10 w-10 place-items-center rounded-[13px] bg-[conic-gradient(from_210deg,#2DD4BF,#A78BFA,#FB7185,#2DD4BF)] shadow-[0_0_30px_-6px_rgba(45,212,191,0.6)] md:grid"
      >
        <span className="h-3 w-4 rounded-[3px] border-2 border-[#061016]" />
      </div>
      {ITEMS.map(({ id, label, icon: Icon }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            aria-label={label}
            title={label}
            aria-current={active ? "page" : undefined}
            onClick={() => onSelect(id)}
            className={`${cell} ${
              active ? "bg-glass-2 text-ink ring-1 ring-inset ring-line-2" : "text-ink-3"
            }`}
          >
            {active && (
              <span
                aria-hidden="true"
                className="absolute -top-2 h-[3px] w-5 rounded bg-teal md:-left-4 md:top-3 md:h-5 md:w-[3px]"
              />
            )}
            <Icon className="h-[19px] w-[19px]" strokeWidth={1.6} />
          </button>
        );
      })}
      <div className="hidden flex-1 md:block" />
      <button
        type="button"
        aria-label={themeLabel}
        title={themeLabel}
        onClick={onToggleTheme}
        className={`${cell} text-ink-3`}
      >
        {theme === "dark" ? (
          <Sun className="h-[19px] w-[19px]" strokeWidth={1.6} />
        ) : (
          <Moon className="h-[19px] w-[19px]" strokeWidth={1.6} />
        )}
      </button>
    </nav>
  );
}

interface TabStripProps {
  activeTab: ActiveTab;
  counts: Partial<Record<ActiveTab, number>>;
  onSelect: (tab: ActiveTab) => void;
}

const TAB_LABELS: Record<ActiveTab, string> = {
  inbox: "Inbox & Agent",
  prompts: "Prompt Brain",
  drafts: "Drafts",
  observability: "Observability",
};

export function TabStrip({ activeTab, counts, onSelect }: TabStripProps) {
  return (
    <div
      role="tablist"
      aria-label="Workspace tabs"
      className="glass hidden w-max shrink-0 gap-1 !rounded-[14px] p-1 md:flex"
    >
      {ITEMS.map(({ id }) => {
        const active = activeTab === id;
        return (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onSelect(id)}
            className={`rounded-[10px] px-3.5 py-1.5 text-[13px] ${
              active ? "bg-glass-2 text-ink ring-1 ring-inset ring-line-2" : "text-ink-2 hover:text-ink"
            }`}
          >
            {TAB_LABELS[id]}
            {counts[id] != null && (
              <span className={`ml-1.5 font-mono text-xs ${active ? "text-ink-2" : "text-ink-3"}`}>{counts[id]}</span>
            )}
          </button>
        );
      })}
    </div>
  );
}

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { Activity, Inbox, Menu, Moon, PenLine, SlidersHorizontal, Sun, X } from "lucide-react";
import type { RackEntry } from "@/lib/categories";
import { dbLabel, formatMs } from "@/lib/format";
import type { HealthStatus } from "@/types";
import { Kbd, Mark } from "./ui";

export type ActiveTab = "inbox" | "prompts" | "drafts" | "observability";

const ITEMS = [
  { id: "inbox", label: "Inbox", icon: Inbox },
  { id: "drafts", label: "Drafts", icon: PenLine },
  { id: "prompts", label: "Prompt brain", icon: SlidersHorizontal },
  { id: "observability", label: "Observability", icon: Activity },
] as const;

export interface SidebarProps {
  activeTab: ActiveTab;
  theme: "light" | "dark";
  counts: Partial<Record<ActiveTab, number>>;
  rack: RackEntry[];
  activeCategory: string;
  health: HealthStatus | null;
  /** Model name from the latest LLM call, when known. Falls back to the LLM mode. */
  model?: string | null;
  onSelect: (tab: ActiveTab) => void;
  onCategory: (category: string) => void;
  onToggleTheme: () => void;
  /** Opens the keyboard shortcut sheet. */
  onShowShortcuts?: () => void;
}

function Wordmark() {
  return (
    <span className="min-w-0 text-body leading-5">
      <span className="block font-medium text-ink">Email Productivity</span>{" "}
      <span className="block text-ink-2">Agent</span>
    </span>
  );
}

function SidebarBody({
  activeTab,
  theme,
  counts,
  rack,
  activeCategory,
  health,
  model,
  onSelect,
  onCategory,
  onToggleTheme,
  onShowShortcuts,
}: SidebarProps) {
  const themeLabel = theme === "dark" ? "Switch to light mode" : "Switch to dark mode";
  const dbUp = health?.db_status === "connected";

  return (
    <>
      <nav aria-label="Workspace" className="flex flex-col gap-0.5">
        {ITEMS.map(({ id, label, icon: Icon }) => {
          const active = activeTab === id;
          const count = counts[id];
          return (
            <div key={id} className="flex flex-col gap-0.5">
              <button
                type="button"
                aria-current={active ? "page" : undefined}
                onClick={() => onSelect(id)}
                className={`grid h-9 grid-cols-[20px_minmax(0,1fr)_auto] items-center gap-2 rounded-md px-2 text-left transition-colors hover:bg-surface-card hover:text-ink active:bg-surface-raised ${
                  active ? "bg-surface-raised text-ink shadow-bar" : "text-ink-2"
                }`}
              >
                <Icon aria-hidden="true" className="h-4 w-4" strokeWidth={1.5} />
                <span>{label}</span>
                {count != null && <span className="font-mono text-meta text-ink-3">{count}</span>}
              </button>
              {id === "inbox" && active && rack.length > 1 && (
                <div role="group" aria-label="Sorted into" className="flex flex-col gap-0.5 pl-6">
                  {rack.map((entry) => {
                    const on = activeCategory === entry.name;
                    return (
                      <button
                        key={entry.name}
                        type="button"
                        aria-pressed={on}
                        onClick={() => onCategory(entry.name)}
                        className={`flex h-7 items-center gap-2 rounded-sm px-2 text-left text-small transition-colors hover:bg-surface-card hover:text-ink active:bg-surface-raised ${
                          on ? "font-medium text-ink" : "text-ink-2"
                        }`}
                      >
                        <span className="truncate">{entry.name}</span>
                        <span className={`ml-auto font-mono text-meta ${on ? "text-ink-2" : "text-ink-3"}`}>{entry.count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })}
      </nav>

      <div className="mt-auto flex flex-col gap-2 border-t border-line px-2 pt-3 text-meta text-ink-3">
        {health && (
          <>
            <p className="flex items-center justify-between gap-2">
              <span className="truncate">{model || health.llm_mode}</span>
              <span className={health.status === "ok" ? "" : "text-negative"}>{health.status === "ok" ? "live" : "degraded"}</span>
            </p>
            <p className="flex items-center justify-between gap-2">
              <span>{dbLabel(health.db_dialect)} {dbUp ? "ping" : "down"}</span>
              <span className={`font-mono ${dbUp ? "" : "text-negative"}`}>{dbUp ? formatMs(health.db_latency_ms) : health.db_status}</span>
            </p>
          </>
        )}
        {onShowShortcuts && (
          <p className="flex items-center justify-between gap-2">
            <span>Shortcuts</span>
            <button type="button" aria-label="Show keyboard shortcuts" onClick={onShowShortcuts} className="btn btn-quiet btn-icon">
              <Kbd>?</Kbd>
            </button>
          </p>
        )}
        <p>
          <Link href="/about" className="underline underline-offset-2 hover:text-ink">
            About this app
          </Link>
        </p>
        <p className="flex items-center justify-between gap-2">
          <span>Theme</span>
          <button type="button" aria-label={themeLabel} title={themeLabel} onClick={onToggleTheme} className="btn btn-quiet btn-icon">
            {theme === "dark" ? <Sun aria-hidden="true" className="h-4 w-4" strokeWidth={1.5} /> : <Moon aria-hidden="true" className="h-4 w-4" strokeWidth={1.5} />}
          </button>
        </p>
      </div>
    </>
  );
}

/** One sidebar with 4 destinations, the category rack and the system footer (plan §5, Shell). */
export function Sidebar(props: SidebarProps) {
  const [sheetOpen, setSheetOpen] = useState(false);
  const closeRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (sheetOpen) closeRef.current?.focus();
  }, [sheetOpen]);

  const pick = (tab: ActiveTab) => {
    props.onSelect(tab);
    setSheetOpen(false);
  };

  return (
    <>
      <aside
        aria-label="Sidebar"
        className="hidden h-screen w-[232px] shrink-0 flex-col gap-6 border-r border-line bg-surface-deep px-3 py-5 lg:flex"
      >
        <div className="flex items-center gap-3 px-2">
          <Mark />
          <Wordmark />
        </div>
        <SidebarBody {...props} />
      </aside>

      {/* Below 1024px: a top bar with a menu sheet. The sheet renders only while open. */}
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-line bg-surface-deep px-4 lg:hidden">
        <Mark />
        <span className="truncate text-body font-medium">Email Productivity Agent</span>
        <button
          type="button"
          aria-label="Open menu"
          aria-expanded={sheetOpen}
          onClick={() => setSheetOpen(true)}
          className="btn btn-quiet btn-icon ml-auto"
        >
          <Menu aria-hidden="true" className="h-4 w-4" />
        </button>
      </header>
      {sheetOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" aria-label="Close menu" tabIndex={-1} onClick={() => setSheetOpen(false)} className="absolute inset-0 bg-scrim" />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            onKeyDown={(e) => {
              if (e.key === "Escape") setSheetOpen(false);
            }}
            className="absolute inset-y-0 left-0 flex w-[280px] max-w-[85vw] flex-col gap-6 border-r border-line bg-surface-deep px-3 py-5 shadow-overlay"
          >
            <div className="flex items-center gap-3 px-2">
              <Mark />
              <Wordmark />
              <button ref={closeRef} type="button" aria-label="Close menu" onClick={() => setSheetOpen(false)} className="btn btn-quiet btn-icon ml-auto">
                <X aria-hidden="true" className="h-4 w-4" />
              </button>
            </div>
            <SidebarBody {...props} onSelect={pick} />
          </div>
        </div>
      )}
    </>
  );
}

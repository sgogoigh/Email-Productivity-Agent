import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CategoryBadge } from "@/components/CategoryBadge";
import { Sidebar } from "@/components/Shell";
import { rackEntries } from "@/lib/categories";
import type { EmailItem, HealthStatus } from "@/types";

const health: HealthStatus = {
  status: "ok",
  service: "Email Productivity Agent API",
  version: "1.1.0",
  llm_mode: "mock",
  db_status: "connected",
  db_dialect: "sqlite",
  db_latency_ms: 4,
  email_count: 8,
  prompt_count: 3,
  draft_count: 1,
  conversation_count: 0,
  log_count: 0,
};

const email = (id: string, category: string | null, urgency: string | null = null): EmailItem => ({
  id,
  thread_id: id,
  sender: "Maya Lin",
  sender_email: "maya.lin@fernhill.example",
  recipient: "alex@fernhill.example",
  subject: `Subject ${id}`,
  body: "Body",
  timestamp: "2026-11-15T09:15:00Z",
  is_read: false,
  category,
  urgency,
  category_reason: null,
  action_items: [],
  processing_error: null,
  processed_at: category ? "2026-11-15T09:20:00Z" : null,
});

const EMAILS = [
  email("1", "Important", "high"),
  email("2", "Important"),
  email("3", "To-Do"),
  email("4", "Newsletter"),
  email("5", "Spam"),
  email("6", "Invoices"),
  email("7", null),
  email("8", "To-Do"),
];

const sidebar = (over: Partial<React.ComponentProps<typeof Sidebar>> = {}) => {
  const onSelect = vi.fn();
  const onToggleTheme = vi.fn();
  const onCategory = vi.fn();
  render(
    <Sidebar
      activeTab="inbox"
      theme="dark"
      counts={{ inbox: 8, drafts: 1, prompts: 3 }}
      rack={rackEntries(EMAILS)}
      activeCategory="All"
      health={health}
      onSelect={onSelect}
      onCategory={onCategory}
      onToggleTheme={onToggleTheme}
      {...over}
    />,
  );
  return { onSelect, onToggleTheme, onCategory };
};

describe("Sidebar", () => {
  it("has exactly four destinations and marks only the active one", () => {
    sidebar({ activeTab: "drafts" });
    const nav = screen.getByRole("navigation", { name: "Workspace" });
    const items = within(nav).getAllByRole("button");
    expect(items.map((b) => b.textContent)).toEqual(["Inbox8", "Drafts1", "Prompt brain3", "Observability"]);
    expect(screen.getByRole("button", { name: /^Drafts/ })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: /Prompt brain/i })).not.toHaveAttribute("aria-current");
  });

  it("selects destinations and toggles the theme", () => {
    const { onSelect, onToggleTheme } = sidebar();
    fireEvent.click(screen.getByRole("button", { name: /Prompt brain/i }));
    expect(onSelect).toHaveBeenCalledWith("prompts");
    fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(onToggleTheme).toHaveBeenCalledOnce();
  });

  it("offers dark mode when light", () => {
    sidebar({ theme: "light" });
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
  });

  it("shows the category rack with counts under Inbox and filters on click", () => {
    const { onCategory } = sidebar();
    const rack = screen.getByRole("group", { name: "Sorted into" });
    const names = within(rack).getAllByRole("button").map((b) => b.textContent);
    expect(names).toEqual(["All8", "Important2", "To-Do2", "Newsletter1", "Spam1", "Invoices1", "Unprocessed1"]);
    expect(within(rack).getByRole("button", { name: /^All/ })).toHaveAttribute("aria-pressed", "true");
    fireEvent.click(within(rack).getByRole("button", { name: /^Important/ }));
    fireEvent.click(within(rack).getByRole("button", { name: /^Unprocessed/ }));
    expect(onCategory.mock.calls).toEqual([["Important"], ["Unprocessed"]]);
  });

  it("hides the rack away from Inbox", () => {
    sidebar({ activeTab: "observability" });
    expect(screen.queryByRole("group", { name: "Sorted into" })).toBeNull();
  });

  it("states model and database facts in the footer", () => {
    sidebar({ model: "gemini-2.0-flash" });
    expect(screen.getByText("gemini-2.0-flash")).toBeInTheDocument();
    expect(screen.getByText("live")).toBeInTheDocument();
    expect(screen.getByText(/SQLite ping/)).toBeInTheDocument();
    expect(screen.getByText("4 ms")).toBeInTheDocument();
  });

  it("turns the database line negative when it is down", () => {
    sidebar({ health: { ...health, status: "degraded", db_status: "error" } });
    expect(screen.getByText("SQLite down")).toBeInTheDocument();
    expect(screen.getByText("degraded")).toHaveClass("text-negative");
  });
});

describe("rackEntries", () => {
  it("renders an empty inbox as All 0 without NaN", () => {
    expect(rackEntries([])).toEqual([{ name: "All", count: 0 }]);
  });
});

describe("CategoryBadge", () => {
  it.each([
    ["Important", "text-ink"],
    ["To-Do", "text-ink-2"],
    ["Newsletter", "text-ink-2"],
    ["Invoices", "text-ink-2"],
    ["Spam", "text-ink-3"],
  ])("%s is quiet text (%s)", (category, tone) => {
    render(<CategoryBadge category={category} />);
    const el = screen.getByText(category);
    expect(el).toHaveClass(tone);
    expect(el.className).not.toMatch(/pill|bg-|border/);
  });

  it("marks Important at weight 500", () => {
    render(<CategoryBadge category="Important" />);
    expect(screen.getByText("Important")).toHaveClass("font-medium");
  });

  it("falls back to Unprocessed and flags high urgency in the negative tone", () => {
    const { unmount } = render(<CategoryBadge category={null} />);
    expect(screen.getByText("Unprocessed")).toHaveClass("text-ink-3");
    unmount();
    render(<CategoryBadge category="To-Do" urgency="high" />);
    expect(screen.getByText("Urgent")).toHaveClass("text-negative");
  });
});

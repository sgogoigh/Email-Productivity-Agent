import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { CategoryBadge } from "@/components/CategoryBadge";
import { IconRail, TabStrip } from "@/components/Shell";
import { StatsRow } from "@/components/StatsRow";

const rail = (over: Partial<React.ComponentProps<typeof IconRail>> = {}) => {
  const onSelect = vi.fn();
  const onToggleTheme = vi.fn();
  render(
    <IconRail activeTab="inbox" theme="dark" onSelect={onSelect} onToggleTheme={onToggleTheme} {...over} />,
  );
  return { onSelect, onToggleTheme };
};

describe("IconRail", () => {
  it("names every button and marks only the active one", () => {
    rail({ activeTab: "drafts" });
    for (const name of [/Inbox & Agent/i, /Prompt Brain/i, /Drafts Studio/i, /Observability & DB/i]) {
      expect(screen.getByRole("button", { name })).toBeInTheDocument();
    }
    expect(screen.getByRole("button", { name: /Drafts Studio/i })).toHaveAttribute("aria-current", "page");
    expect(screen.getByRole("button", { name: /Prompt Brain/i })).not.toHaveAttribute("aria-current");
  });

  it("selects tabs and toggles the theme", () => {
    const { onSelect, onToggleTheme } = rail();
    fireEvent.click(screen.getByRole("button", { name: /Prompt Brain/i }));
    expect(onSelect).toHaveBeenCalledWith("prompts");
    fireEvent.click(screen.getByRole("button", { name: "Switch to light mode" }));
    expect(onToggleTheme).toHaveBeenCalledOnce();
  });

  it("offers dark mode when light", () => {
    rail({ theme: "light" });
    expect(screen.getByRole("button", { name: "Switch to dark mode" })).toBeInTheDocument();
  });
});

describe("TabStrip", () => {
  it("uses tab roles so rail button names stay unique", () => {
    const onSelect = vi.fn();
    render(<TabStrip activeTab="prompts" counts={{ inbox: 24 }} onSelect={onSelect} />);
    expect(screen.queryAllByRole("button")).toEqual([]);
    expect(screen.getByRole("tab", { name: /Prompt Brain/ })).toHaveAttribute("aria-selected", "true");
    fireEvent.click(screen.getByRole("tab", { name: /Inbox & Agent 24/ }));
    expect(onSelect).toHaveBeenCalledWith("inbox");
  });
});

describe("StatsRow", () => {
  const props = { total: 8, processed: 6, important: 2, actionItems: 5, needsAction: 3, drafts: 1 };

  it("shows the counts and filters on click", () => {
    const onFilter = vi.fn();
    render(<StatsRow {...props} onFilter={onFilter} />);
    expect(screen.getByText("75% of 8")).toBeInTheDocument();
    expect(screen.getByText("Extracted Tasks")).toBeInTheDocument();
    expect(screen.getByText("not sent")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Important/ }));
    fireEvent.click(screen.getByRole("button", { name: /Extracted Tasks/ }));
    fireEvent.click(screen.getByRole("button", { name: /Processed/ }));
    expect(onFilter.mock.calls).toEqual([["Important"], ["To-Do"], ["All"]]);
    expect(screen.queryByRole("button", { name: /Drafts ready/ })).toBeNull();
  });

  it("renders an empty inbox without NaN", () => {
    const { container } = render(
      <StatsRow total={0} processed={0} important={0} actionItems={0} needsAction={0} drafts={0} onFilter={vi.fn()} />,
    );
    expect(container.innerHTML).not.toContain("NaN");
    expect(screen.getByText("0% of 0")).toBeInTheDocument();
  });
});

describe("CategoryBadge", () => {
  it.each([
    ["Important", "pill-coral"],
    ["To-Do", "pill-amber"],
    ["Meeting", "pill-violet"],
    ["Newsletter", "pill-sky"],
    ["Spam", "pill-neutral"],
    ["Invoices", "pill-teal"],
  ])("%s uses %s", (category, tone) => {
    render(<CategoryBadge category={category} />);
    expect(screen.getByText(category)).toHaveClass("pill", tone);
  });

  it("falls back to Unprocessed and flags high urgency", () => {
    const { unmount } = render(<CategoryBadge category={null} />);
    expect(screen.getByText("Unprocessed")).toHaveClass("pill-neutral");
    unmount();
    render(<CategoryBadge category="To-Do" urgency="high" />);
    expect(screen.getByText("Urgent")).toHaveClass("pill-coral");
  });
});

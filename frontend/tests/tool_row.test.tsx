import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ToolRow } from "@/components/ToolRow";

describe("ToolRow", () => {
  it("shows the verb, detail and figure collapsed by default", () => {
    const { container } = render(
      <ToolRow status="done" title="Sorted as Important" detail=", urgency high" meta="612 ms">
        <p>Direct scheduling request</p>
      </ToolRow>,
    );
    const details = container.querySelector("details");
    expect(details).not.toHaveAttribute("open");
    expect(screen.getByText("Sorted as Important")).toBeInTheDocument();
    expect(screen.getByText(", urgency high", { exact: false })).toBeInTheDocument();
    expect(screen.getByText("612 ms")).toHaveClass("font-mono");
    expect(screen.getByText("Done:", { exact: false })).toHaveClass("sr-only");
  });

  it("opens the evidence on demand and can start open", () => {
    const { container, rerender } = render(
      <ToolRow status="done" title="Extracted 2 tasks">
        <p>Confirm Thursday slot</p>
      </ToolRow>,
    );
    const details = container.querySelector("details") as HTMLDetailsElement;
    expect(details).not.toHaveAttribute("open");
    fireEvent.click(details.querySelector("summary") as HTMLElement);
    expect(details).toHaveAttribute("open");
    rerender(
      <ToolRow status="done" title="Extracted 2 tasks" defaultOpen key="b">
        <p>Confirm Thursday slot</p>
      </ToolRow>,
    );
    expect(container.querySelector("details")).toHaveAttribute("open");
  });

  it("renders a static row without a disclosure when there is no evidence", () => {
    const { container } = render(<ToolRow status="running" title="Sorting 16 emails" />);
    expect(container.querySelector("details")).toBeNull();
    expect(screen.getByText("Running:", { exact: false })).toBeInTheDocument();
  });

  it("marks failures in the negative tone", () => {
    render(<ToolRow status="failed" title="Sort failed" detail=": timed out after 30 s" />);
    expect(screen.getByText("Sort failed")).toHaveClass("text-negative");
    expect(screen.getByText("Failed:", { exact: false })).toBeInTheDocument();
  });
});

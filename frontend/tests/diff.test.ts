import { describe, expect, it } from "vitest";

import { diffLines, diffStats } from "@/lib/diff";

describe("diffLines", () => {
  it("returns only same lines for identical text", () => {
    expect(diffLines("a\nb", "a\nb")).toEqual([
      { kind: "same", text: "a" },
      { kind: "same", text: "b" },
    ]);
  });

  it("finds a replaced line and an appended line in order", () => {
    const before = "Hi Hannah,\nWe expect a fix within 4 hours.\nBest,";
    const after = "Hi Hannah,\nWe are rolling back now.\nI will confirm by 14:00.\nBest,";
    const lines = diffLines(before, after);
    expect(lines.map((l) => `${l.kind}:${l.text}`)).toEqual([
      "same:Hi Hannah,",
      "del:We expect a fix within 4 hours.",
      "add:We are rolling back now.",
      "add:I will confirm by 14:00.",
      "same:Best,",
    ]);
    expect(diffStats(lines)).toEqual({ added: 2, removed: 1 });
  });

  it("handles empty sides and CRLF", () => {
    expect(diffLines("", "x")).toEqual([{ kind: "add", text: "x" }]);
    expect(diffLines("x", "")).toEqual([{ kind: "del", text: "x" }]);
    expect(diffLines("a\r\nb", "a\nb").every((l) => l.kind === "same")).toBe(true);
  });

  it("ignores blank-line churn in the counts", () => {
    expect(diffStats(diffLines("a\nb", "a\n\nb"))).toEqual({ added: 0, removed: 0 });
  });
});

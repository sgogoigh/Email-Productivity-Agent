import { describe, expect, it } from "vitest";
import { SHORTCUTS, isTypingTarget, shortcutFor } from "@/lib/shortcuts";
import { visibleEmails } from "@/lib/categories";
import type { EmailItem } from "@/types";

const el = (tag: string) => document.createElement(tag);

describe("shortcutFor", () => {
  it("maps the documented single keys", () => {
    const body = document.body;
    expect(["j", "K", "Enter", "d", "S", "r", "/", "?", "Escape"].map((key) => shortcutFor({ key, target: body }))).toEqual([
      "next",
      "prev",
      "open",
      "draft",
      "save",
      "resort",
      "search",
      "help",
      "escape",
    ]);
    expect(shortcutFor({ key: "x", target: body })).toBeNull();
  });

  it("stays out of the way while typing or with modifiers", () => {
    for (const tag of ["input", "textarea", "select"]) {
      expect(isTypingTarget(el(tag))).toBe(true);
      expect(shortcutFor({ key: "j", target: el(tag) })).toBeNull();
    }
    expect(shortcutFor({ key: "s", ctrlKey: true, target: document.body })).toBeNull();
    expect(shortcutFor({ key: "r", metaKey: true, target: document.body })).toBeNull();
    // Escape still closes things from inside a field.
    expect(shortcutFor({ key: "Escape", target: el("input") })).toBe("escape");
  });

  it("leaves Enter on buttons and links alone", () => {
    expect(shortcutFor({ key: "Enter", target: el("button") })).toBeNull();
    expect(shortcutFor({ key: "Enter", target: el("a") })).toBeNull();
    expect(shortcutFor({ key: "Enter", target: el("ul") })).toBe("open");
  });

  it("documents every action in the sheet", () => {
    expect(SHORTCUTS.map((s) => s.keys)).toEqual(["J / K", "Enter", "D", "S", "R", "/", "?", "Esc"]);
  });
});

describe("visibleEmails", () => {
  const mk = (id: string, category: string | null, subject: string): EmailItem =>
    ({
      id,
      thread_id: id,
      sender: "Maya Lin",
      sender_email: "maya.lin@fernhill.example",
      recipient: "alex@fernhill.example",
      subject,
      body: "",
      timestamp: "2026-11-15T09:15:00Z",
      is_read: false,
      category,
      urgency: null,
      category_reason: null,
      action_items: [],
      processing_error: null,
      processed_at: category ? "2026-11-15T09:20:00Z" : null,
    }) as EmailItem;

  it("applies the category then the search", () => {
    const list = [mk("a", "To-Do", "Roadmap"), mk("b", "Spam", "Prize"), mk("c", "To-Do", "Budget")];
    expect(visibleEmails(list, "All", "").map((e) => e.id)).toEqual(["a", "b", "c"]);
    expect(visibleEmails(list, "To-Do", "").map((e) => e.id)).toEqual(["a", "c"]);
    expect(visibleEmails(list, "To-Do", "budget").map((e) => e.id)).toEqual(["c"]);
  });
});

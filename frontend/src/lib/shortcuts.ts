// Single-key shortcuts (plan §10.2). They never fire while the user is typing,
// and never with Ctrl, Cmd or Alt held, so browser and OS shortcuts keep working.

export type ShortcutAction = "next" | "prev" | "open" | "draft" | "save" | "resort" | "search" | "help" | "escape";

export const SHORTCUTS: { keys: string; label: string }[] = [
  { keys: "J / K", label: "Next or previous email" },
  { keys: "Enter", label: "Read the selected email" },
  { keys: "D", label: "Draft a reply to the selected email" },
  { keys: "S", label: "Save the open draft" },
  { keys: "R", label: "Sort or re-sort the inbox" },
  { keys: "/", label: "Search the inbox" },
  { keys: "?", label: "Show these shortcuts" },
  { keys: "Esc", label: "Close the drawer or this sheet" },
];

interface KeyLike {
  key: string;
  ctrlKey?: boolean;
  metaKey?: boolean;
  altKey?: boolean;
  target?: EventTarget | null;
}

export function isTypingTarget(target: EventTarget | null | undefined): boolean {
  if (!target || typeof (target as HTMLElement).tagName !== "string") return false;
  const el = target as HTMLElement;
  const tag = el.tagName.toLowerCase();
  return tag === "input" || tag === "textarea" || tag === "select" || el.isContentEditable === true;
}

export function shortcutFor(e: KeyLike): ShortcutAction | null {
  if (e.ctrlKey || e.metaKey || e.altKey) return null;
  if (e.key === "Escape") return "escape";
  if (isTypingTarget(e.target)) return null;
  switch (e.key) {
    case "j":
    case "J":
      return "next";
    case "k":
    case "K":
      return "prev";
    case "Enter": {
      // Enter on a button, link or disclosure keeps its native meaning.
      const tag = (e.target as HTMLElement | null)?.tagName?.toLowerCase();
      return tag === "button" || tag === "a" || tag === "summary" ? null : "open";
    }
    case "d":
    case "D":
      return "draft";
    case "s":
    case "S":
      return "save";
    case "r":
    case "R":
      return "resort";
    case "/":
      return "search";
    case "?":
      return "help";
    default:
      return null;
  }
}

import type { EmailItem } from "@/types";

/** Rack order: the built-in categories first, then any custom ones, then Unprocessed. */
const BUILT_IN = ["Important", "To-Do", "Newsletter", "Spam"];

export interface RackEntry {
  name: string;
  count: number;
}

export function rackEntries(emails: EmailItem[]): RackEntry[] {
  const counts = new Map<string, number>();
  let unprocessed = 0;
  for (const email of emails) {
    if (!email.category) {
      unprocessed += 1;
      continue;
    }
    counts.set(email.category, (counts.get(email.category) ?? 0) + 1);
  }
  const custom = [...counts.keys()].filter(
    (c) => !BUILT_IN.some((b) => b.toLowerCase() === c.toLowerCase()),
  );
  const entries: RackEntry[] = [{ name: "All", count: emails.length }];
  for (const name of BUILT_IN) {
    const key = [...counts.keys()].find((c) => c.toLowerCase() === name.toLowerCase());
    if (key) entries.push({ name: key, count: counts.get(key) ?? 0 });
  }
  for (const name of custom.sort()) entries.push({ name, count: counts.get(name) ?? 0 });
  if (unprocessed > 0) entries.push({ name: "Unprocessed", count: unprocessed });
  return entries;
}

export function matchesCategory(email: EmailItem, filter: string): boolean {
  if (filter === "All") return true;
  if (filter === "Unprocessed") return email.category === null;
  return (email.category ?? "").toLowerCase() === filter.toLowerCase();
}

/** Emails that need a reply from the user: To-Do, Important, or high urgency. */
export function needsReply(email: EmailItem): boolean {
  const c = (email.category ?? "").toLowerCase();
  return c === "to-do" || c === "important" || email.urgency === "high";
}

/** The inbox list as shown: category filter first, then a plain-text search. */
export function visibleEmails(emails: EmailItem[], category: string, query: string): EmailItem[] {
  const q = query.trim().toLowerCase();
  return emails.filter((email) => {
    if (!matchesCategory(email, category)) return false;
    if (!q) return true;
    return `${email.sender} ${email.sender_email} ${email.subject} ${email.body}`.toLowerCase().includes(q);
  });
}

// Figures are shown the same way everywhere: mono, tabular, short units.

const DAY_MS = 86_400_000;

/** 612 ms, 1.42 s, 30.0 s. */
export function formatMs(ms: number | null | undefined): string {
  if (ms == null || !Number.isFinite(ms)) return "—";
  if (ms < 10) return `${Number(ms.toFixed(1))} ms`;
  if (ms < 1000) return `${Math.round(ms)} ms`;
  const s = ms / 1000;
  return `${s < 10 ? s.toFixed(2) : s.toFixed(1)} s`;
}

/** 09:41:07 (24 h). */
export function formatClock(iso: string | null | undefined, withSeconds = true): string {
  if (!iso) return "—";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    ...(withSeconds ? { second: "2-digit" } : {}),
    hour12: false,
  });
}

/** List-row time: 10:22 today, a weekday this week, else 15 Nov. */
export function formatWhen(iso: string, now = new Date()): string {
  const d = new Date(iso);
  if (d.toDateString() === now.toDateString()) return formatClock(iso, false);
  const age = now.getTime() - d.getTime();
  if (age > 0 && age < 6 * DAY_MS) return d.toLocaleDateString("en-GB", { weekday: "short" });
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}

/** Byline date: Sat 15 Nov, 10:22. */
export function formatStamp(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  const day = d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
  return `${day.replace(",", "")}, ${formatClock(iso, false)}`;
}

export function formatCount(n: number): string {
  return n.toLocaleString("en-US");
}

export function plural(n: number, one: string, many = `${one}s`): string {
  return `${formatCount(n)} ${n === 1 ? one : many}`;
}

export function dbLabel(dialect: string | null | undefined): string {
  const d = (dialect ?? "").toLowerCase();
  if (d.includes("sqlite")) return "SQLite";
  if (d.includes("postgres")) return "Postgres";
  return dialect || "Database";
}

/**
 * RFC 9110 section 12.5.1 content negotiation between text/html and text/markdown.
 * A naive `accept.includes("text/markdown")` would send Markdown to a client that
 * ranks it below HTML (`text/html;q=0.9, text/markdown;q=0.2`); this parses q weights.
 */

type Range = { type: string; subtype: string; q: number };

function parse(accept: string): Range[] {
  return accept
    .split(",")
    .map((part) => {
      const [media, ...params] = part.trim().split(";");
      const [type, subtype] = media.trim().toLowerCase().split("/");
      if (!type || !subtype) return null;
      let q = 1;
      for (const p of params) {
        const [k, v] = p.trim().split("=");
        if (k?.trim().toLowerCase() === "q") {
          const n = Number(v?.trim());
          q = Number.isFinite(n) ? Math.min(Math.max(n, 0), 1) : 0;
        }
      }
      return { type, subtype, q };
    })
    .filter((r): r is Range => r !== null);
}

/** q for one concrete media type: the most specific matching range wins (exact, then type/*, then * / *). */
export function qualityOf(accept: string, mediaType: string): number {
  const [type, subtype] = mediaType.toLowerCase().split("/");
  const ranges = parse(accept);
  const exact = ranges.find((r) => r.type === type && r.subtype === subtype);
  if (exact) return exact.q;
  const partial = ranges.find((r) => r.type === type && r.subtype === "*");
  if (partial) return partial.q;
  const any = ranges.find((r) => r.type === "*" && r.subtype === "*");
  return any ? any.q : 0;
}

/** True only when Markdown is acceptable and strictly preferred to HTML; ties go to HTML. */
export function prefersMarkdown(accept: string | null | undefined): boolean {
  if (!accept) return false;
  const md = qualityOf(accept, "text/markdown");
  return md > 0 && md > qualityOf(accept, "text/html");
}

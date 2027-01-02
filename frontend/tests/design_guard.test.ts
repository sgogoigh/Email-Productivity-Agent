// Design rules from docs/ANTI_SLOP_REDESIGN_PLAN.md §9 ("Obsidian Instrument").
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf-8");

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.(tsx?|css)$/.test(entry.name) ? [full] : [];
  });
}

// Files not yet recomposed in the phased rollout (plan §11). Shrinks to empty by phase 6.
const PENDING = new Set<string>([
  "src/app/page.tsx",
  "src/components/CategoryBadge.tsx",
  "src/components/DraftsStudio.tsx",
  "src/components/EmailAgentChat.tsx",
  "src/components/InboxViewer.tsx",
  "src/components/MarkdownContent.tsx",
  "src/components/ObservabilityPanel.tsx",
  "src/components/PromptBrainPanel.tsx",
  "src/components/Shell.tsx",
  "src/components/StatsRow.tsx",
  "src/components/ui.tsx",
]);
const rel = (f: string) => path.relative(root, f).split(path.sep).join("/");
const files = walk(path.join(root, "src")).filter((f) => !PENDING.has(rel(f)));
const code = files.filter((f) => /\.tsx?$/.test(f));
const css = read("src/app/globals.css");
const config = read("tailwind.config.ts");
const offenders = (list: string[], re: RegExp) =>
  list.filter((f) => re.test(readFileSync(f, "utf-8"))).map((f) => path.relative(root, f));

// Patterns, each self-tested below so a silent regex cannot pass the guard.
const GRADIENT = /gradient\(|bg-gradient-|\bfrom-[a-z]+|conic-gradient/;
const BLUR = /backdrop-filter|backdrop-blur/;
const TRANSITION_ALL = /transition:\s*all|\btransition-all\b/;
const OLD_FONTS = /Geist|Newsreader/;
const PURE_BW = /#fff\b|#ffffff\b|#000\b|#000000\b/i;
const HEAVY = /\bfont-(semibold|bold|extrabold|black)\b|\bfont-\[[6-9]00\]|fontWeight:\s*["']?([6-9]00|bold)/;
const HALF_STEP = /(?<![\w-])-?(?:p[xytrbl]?|m[xytrbl]?|gap(?:-[xy])?|space-[xy]|inset(?:-[xy])?|top|left|right|bottom)-(\d+\.5|\[[^\]]+\])/g;
const TEXT_PX = /text-\[(\d+(?:\.\d+)?)px\]/g;

function offScaleSpacing(src: string): string[] {
  return [...src.matchAll(HALF_STEP)]
    .filter((m) => {
      const value = m[1];
      if (value === "0.5") return false;
      if (!value.startsWith("[")) return true; // 1.5, 2.5, 3.5 …
      const px = value.match(/^\[(\d+)px\]$/);
      if (!px) return !/^\[(var\(--space-\d+\)|0)\]$/.test(value);
      const n = Number(px[1]);
      return n > 2 && n % 4 !== 0;
    })
    .map((m) => m[0]);
}

function hue(hexValue: string): number {
  const n = parseInt(hexValue.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => c / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  if (d === 0) return 0;
  let h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  h *= 60;
  return h < 0 ? h + 360 : h;
}

describe("design guard: patterns", () => {
  it("scans a non-empty corpus and each pattern catches its violation", () => {
    expect(code.length + PENDING.size).toBeGreaterThanOrEqual(10);
    expect([...PENDING].filter((p) => !walk(path.join(root, "src")).some((f) => rel(f) === p))).toEqual([]);
    expect(GRADIENT.test("bg-gradient-to-r from-teal")).toBe(true);
    expect(BLUR.test("backdrop-blur-glass")).toBe(true);
    expect(TRANSITION_ALL.test('className="transition-all"')).toBe(true);
    expect(PURE_BW.test("color: #fff;")).toBe(true);
    expect(HEAVY.test('className="font-semibold"')).toBe(true);
    expect(offScaleSpacing('className="px-3.5 gap-[10px] py-2 mt-0.5 p-[12px]"')).toEqual(["px-3.5", "gap-[10px]"]);
    expect(hue("#e5a93b")).toBeCloseTo(38.8, 0);
  });
});

describe("design guard: rules", () => {
  it("has no gradient, backdrop blur or transition-all", () => {
    expect(offenders(files, GRADIENT)).toEqual([]);
    expect(offenders(files, BLUR)).toEqual([]);
    expect(offenders(files, TRANSITION_ALL)).toEqual([]);
    expect(config).not.toMatch(/backdropBlur|gradient/);
  });

  it("loads IBM Plex Sans and Mono through next/font and nothing else", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toContain('from "next/font/google"');
    expect(layout).toContain("IBM_Plex_Sans(");
    expect(layout).toContain("IBM_Plex_Mono(");
    for (const v of ["--font-plex-sans", "--font-plex-mono"]) {
      expect(layout).toContain(`"${v}"`);
      expect(config).toContain(`var(${v})`);
    }
    expect(offenders(files, OLD_FONTS)).toEqual([]);
    expect(config).not.toMatch(OLD_FONTS);
  });

  it("uses exactly one accent hue across both modes", () => {
    const accents = [...css.matchAll(/--(?:accent|accent-hover|accent-text|focus): (#[0-9a-f]{6});/gi)].map((m) => m[1]);
    expect(accents.length).toBe(8); // four roles, two modes
    const hues = accents.map(hue);
    expect(Math.max(...hues) - Math.min(...hues)).toBeLessThan(4);
  });

  it("never uses pure white or pure black", () => {
    expect(offenders(files, PURE_BW)).toEqual([]);
    expect(code.filter((f) => /\b(?:bg|text|border)-(?:white|black)\b/.test(readFileSync(f, "utf-8")))).toEqual([]);
  });

  it("keeps every spacing utility on the 4px scale", () => {
    const bad = code.flatMap((f) => offScaleSpacing(readFileSync(f, "utf-8")).map((u) => `${path.basename(f)}: ${u}`));
    expect(bad).toEqual([]);
    const cssSpacing = [...css.matchAll(/^\s*(?:padding|margin|gap)[a-z-]*:\s*([^;]+);/gm)].flatMap((m) =>
      m[1].trim().split(/\s+/),
    );
    expect(cssSpacing.length).toBeGreaterThan(5);
    expect(cssSpacing.filter((t) => !/^(0|auto|1px|2px|var\(--space-\d+\))$/.test(t))).toEqual([]);
  });

  it("never pairs uppercase with letter tracking", () => {
    const pairs = code.filter((f) =>
      [...readFileSync(f, "utf-8").matchAll(/className=(?:"[^"]*"|\{`[^`]*`\})/g)].some(
        (m) => /\buppercase\b/.test(m[0]) && /\btracking-/.test(m[0]),
      ),
    );
    expect(pairs).toEqual([]);
    expect(css).not.toMatch(/text-transform:\s*uppercase/);
  });

  it("uses one easing curve and respects reduced motion", () => {
    expect(css.match(/cubic-bezier\(/g)?.length).toBe(1);
    expect(offenders(code, /\bease-(?:in|in-out|linear)\b/)).toEqual([]);
    expect(css).toMatch(/@media \(prefers-reduced-motion: reduce\)/);
  });

  it("uses no weight above 500 and no text below 12px", () => {
    expect(offenders(code, HEAVY)).toEqual([]);
    expect([...css.matchAll(/font-weight:\s*(\d+)/g)].every((m) => Number(m[1]) <= 500)).toBe(true);
    const small = code.filter((f) => [...readFileSync(f, "utf-8").matchAll(TEXT_PX)].some((m) => Number(m[1]) < 12));
    expect(small).toEqual([]);
  });
});

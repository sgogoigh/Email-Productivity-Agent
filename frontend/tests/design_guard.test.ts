// Design rules from docs/DESIGN_REVAMP_PLAN.md section 3, plus foundation files.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const read = (rel: string) => readFileSync(path.join(root, rel), "utf-8");

function walk(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(full);
    return /\.tsx?$/.test(entry.name) ? [full] : [];
  });
}

const HEAVY = /\bfont-(semibold|bold|extrabold|black)\b|\bfont-\[[6-9]00\]|fontWeight:\s*["']?([6-9]00|bold)/;
const sizes = (src: string) =>
  [...src.matchAll(/(?:text-\[|fontSize:\s*["']?|font-size:\s*)(\d+(?:\.\d+)?)(px)?/g)].map((m) =>
    Number(m[1]),
  );

describe("design guard", () => {
  const files = walk(path.join(root, "src"));

  it("scans a non-empty corpus and the patterns do catch violations", () => {
    expect(files.filter((f) => f.endsWith(".tsx")).length).toBeGreaterThanOrEqual(10);
    expect(HEAVY.test('className="font-bold"')).toBe(true);
    expect(HEAVY.test("fontWeight: 600")).toBe(true);
    expect(HEAVY.test('className="font-medium"')).toBe(false);
    expect(sizes('className="text-[11px]"')).toEqual([11]);
  });

  it("uses no weight above 500", () => {
    expect(files.filter((f) => HEAVY.test(readFileSync(f, "utf-8")))).toEqual([]);
    const cssWeights = [...read("src/app/globals.css").matchAll(/font-weight:\s*(\d+)/g)];
    expect(cssWeights.every((m) => Number(m[1]) <= 500)).toBe(true);
  });

  it("uses no text below 12px in components", () => {
    const small = files.filter((f) => sizes(readFileSync(f, "utf-8")).some((n) => n < 12));
    expect(small).toEqual([]);
  });

  it("allows only the 10px mono pill below 12px in CSS", () => {
    const css = read("src/app/globals.css");
    expect(sizes(css).filter((n) => n < 12)).toEqual([10]);
    expect(css).toMatch(/\.pill \{[^}]*geist-mono[^}]*font-size: 10px/);
  });
});

describe("foundations", () => {
  it("loads all three fonts through next/font", () => {
    const layout = read("src/app/layout.tsx");
    expect(layout).toContain('from "next/font/google"');
    for (const name of ["Geist(", "Geist_Mono(", "Newsreader("]) expect(layout).toContain(name);
    for (const v of ["--font-geist", "--font-geist-mono", "--font-newsreader"]) {
      expect(layout).toContain(`"${v}"`);
      expect(read("tailwind.config.ts")).toContain(`var(${v})`);
    }
  });

  it("declares every colour token for both themes and maps it in Tailwind", () => {
    const css = read("src/app/globals.css");
    const config = read("tailwind.config.ts");
    const dark = css.slice(css.indexOf("html.dark {"));
    const light = css.slice(css.indexOf(":root {"), css.indexOf("html.dark {"));
    for (const t of ["bg", "glass", "glass-2", "line", "line-2", "text", "text-2", "text-3", "teal", "violet", "coral", "amber", "sky", "lime"]) {
      expect(light).toContain(`--${t}:`);
      expect(dark).toContain(`--${t}:`);
    }
    for (const c of ["text-2", "text-3", "teal", "violet", "coral", "amber", "sky", "lime"]) {
      expect(config).toContain(`channel("${c}")`);
    }
  });

  it.each(["aurora-night.svg", "aurora-dawn.svg"])("ships %s under 10 KB and uses it", (name) => {
    const file = path.join(root, "public/backgrounds", name);
    expect(existsSync(file)).toBe(true);
    expect(statSync(file).size).toBeLessThan(10 * 1024);
    expect(readFileSync(file, "utf-8")).toContain("<svg");
    expect(read("src/app/globals.css")).toContain(`/backgrounds/${name}`);
  });
});

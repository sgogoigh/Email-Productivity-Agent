// Every Tailwind colour resolves to a CSS variable declared for both themes (plan §9, tokens).
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const root = path.resolve(__dirname, "..");
const css = readFileSync(path.join(root, "src/app/globals.css"), "utf-8");
const config = readFileSync(path.join(root, "tailwind.config.ts"), "utf-8");

const block = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`missing ${selector} block`);
  return css.slice(start, css.indexOf("\n}", start));
};

const declared = (b: string) => new Set([...b.matchAll(/--([a-z0-9-]+):/g)].map((m) => m[1]));
const colourTokens = (b: string) =>
  [...b.matchAll(/--([a-z0-9-]+):\s*(#[0-9a-f]{6}|rgba\()/gi)].map((m) => m[1]);

describe("tokens", () => {
  const dark = block(":root");
  const light = block('[data-theme="light"]');
  const colorsSection = config.slice(config.indexOf("colors: {"), config.indexOf("spacing,"));
  const mapped = [...colorsSection.matchAll(/v\("([a-z0-9-]+)"\)/g)].map((m) => m[1]);

  it("maps a non-empty palette", () => {
    expect(mapped.length).toBeGreaterThanOrEqual(15);
    expect(mapped).toEqual(expect.arrayContaining(["ink", "ink-2", "ink-3", "accent", "accent-text", "surface-card"]));
  });

  it("declares every mapped colour in :root and in [data-theme=light]", () => {
    const d = declared(dark);
    const l = declared(light);
    expect(mapped.filter((name) => !d.has(name))).toEqual([]);
    expect(mapped.filter((name) => !l.has(name))).toEqual([]);
  });

  it("redeclares every dark colour token for light mode", () => {
    const l = declared(light);
    expect(colourTokens(dark).filter((name) => !l.has(name))).toEqual([]);
  });

  it("keeps colour literals inside the two token blocks", () => {
    const outside = css.replace(dark, "").replace(light, "");
    expect(outside.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi) ?? []).toEqual([]);
  });

  it("drops the retired Aurora palette from Tailwind", () => {
    for (const name of ["teal", "violet", "coral", "sky", "lime", "glass", "field", "base", "newsreader", "panel"]) {
      expect(config).not.toMatch(new RegExp(`\\b${name}\\b`));
    }
  });
});

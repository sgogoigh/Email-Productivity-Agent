// WCAG ratios computed from the token file itself (plan §4 and §9).
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type RGB = [number, number, number];
const css = readFileSync(path.resolve(__dirname, "../src/app/globals.css"), "utf-8");

const block = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  if (start < 0) throw new Error(`missing ${selector} block`);
  return css.slice(start, css.indexOf("\n}", start));
};
const hex = (b: string, name: string): RGB => {
  const m = b.match(new RegExp(`--${name}: #([0-9a-f]{6});`, "i"));
  if (!m) throw new Error(`missing --${name}`);
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
const lum = (rgb: RGB) => {
  const [r, g, b] = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const ratio = (a: RGB, b: RGB) => {
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const SURFACES = ["surface-deep", "surface-page", "surface-card", "surface-raised"];
const MODES = { dark: block(":root"), light: block('[data-theme="light"]') };

describe("contrast math", () => {
  it("matches known WCAG values", () => {
    expect(ratio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 1);
    expect(ratio([118, 118, 118], [255, 255, 255])).toBeCloseTo(4.54, 1);
  });
});

describe.each(Object.entries(MODES))("%s mode", (_mode, b) => {
  it.each(["ink", "ink-2", "ink-3"])("%s clears 4.5:1 on every surface", (ink) => {
    for (const s of SURFACES) expect(ratio(hex(b, ink), hex(b, s))).toBeGreaterThanOrEqual(4.5);
  });

  it("accent ink on the accent fill clears 4.5:1", () => {
    expect(ratio(hex(b, "accent-ink"), hex(b, "accent"))).toBeGreaterThanOrEqual(4.5);
  });

  it("accent as text clears 4.5:1 on page, card and raised", () => {
    for (const s of ["surface-page", "surface-card", "surface-raised"]) {
      expect(ratio(hex(b, "accent-text"), hex(b, s))).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("focus ring and field edge clear 3:1 where they sit", () => {
    for (const s of ["surface-page", "surface-card", "surface-raised"]) {
      expect(ratio(hex(b, "focus"), hex(b, s))).toBeGreaterThanOrEqual(3);
    }
    for (const s of ["surface-page", "surface-card"]) {
      expect(ratio(hex(b, "edge"), hex(b, s))).toBeGreaterThanOrEqual(3);
    }
  });

  it("positive and negative text clear 4.5:1 on page and card", () => {
    for (const tone of ["positive", "negative"]) {
      for (const s of ["surface-page", "surface-card"]) {
        expect(ratio(hex(b, tone), hex(b, s))).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
});

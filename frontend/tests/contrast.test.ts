// WCAG AA: text tokens on glass, over the darkest and lightest aurora behind it.
import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

type RGB = [number, number, number];
const css = readFileSync(path.resolve(__dirname, "../src/app/globals.css"), "utf-8");

const block = (selector: string) => {
  const start = css.indexOf(`${selector} {`);
  return css.slice(start, css.indexOf("\n}", start));
};
const channels = (b: string, name: string): RGB => {
  const m = b.match(new RegExp(`--${name}: (\\d+) (\\d+) (\\d+);`));
  if (!m) throw new Error(`missing --${name}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
};
const rgba = (b: string, name: string): [RGB, number] => {
  const m = b.match(new RegExp(`--${name}: rgba\\((\\d+), (\\d+), (\\d+), ([\\d.]+)\\);`));
  if (!m) throw new Error(`missing --${name}`);
  return [[Number(m[1]), Number(m[2]), Number(m[3])], Number(m[4])];
};
const over = ([top, a]: [RGB, number], base: RGB): RGB =>
  top.map((c, i) => c * a + base[i] * (1 - a)) as RGB;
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

// Peak colours of the two SVGs (band colour at its opacity over the sky).
const BACKDROPS: Record<string, RGB[]> = {
  "html.dark": [
    [5, 7, 14],
    over([[20, 184, 166], 0.55], [10, 15, 31]),
    over([[124, 58, 237], 0.55], [10, 15, 31]),
    over([[244, 63, 94], 0.22], [5, 7, 14]),
  ],
  ":root": [
    [244, 246, 253],
    over([[20, 184, 166], 0.55 * 0.35], [244, 246, 253]),
    over([[124, 58, 237], 0.55 * 0.35], [244, 246, 253]),
    over([[244, 63, 94], 0.22 * 0.35], [231, 236, 247]),
  ],
};

describe("contrast helpers", () => {
  it("match the WCAG reference values", () => {
    expect(ratio([0, 0, 0], [255, 255, 255])).toBeCloseTo(21, 1);
    expect(ratio([119, 119, 119], [255, 255, 255])).toBeCloseTo(4.48, 1);
  });
});

describe.each([
  ["dark", "html.dark"],
  ["light", ":root"],
])("%s theme contrast", (_name, selector) => {
  const theme = block(selector);
  const surfaces = BACKDROPS[selector].map((aurora) => {
    const scrimmed = over(rgba(theme, "scrim"), aurora);
    return over(rgba(theme, "glass"), over(rgba(theme, "panel"), scrimmed));
  });

  it.each(["text", "text-2", "text-3", "teal", "violet", "coral", "amber", "sky", "lime"])(
    "--%s is at least 4.5:1 on glass",
    (token) => {
      const worst = Math.min(...surfaces.map((s) => ratio(channels(theme, token), s)));
      expect(worst).toBeGreaterThanOrEqual(4.5);
    },
  );

  it("keeps the primary button label readable at both gradient ends", () => {
    expect(ratio([4, 19, 26], [94, 234, 212])).toBeGreaterThanOrEqual(4.5);
    expect(ratio([4, 19, 26], [167, 139, 250])).toBeGreaterThanOrEqual(4.5);
  });
});

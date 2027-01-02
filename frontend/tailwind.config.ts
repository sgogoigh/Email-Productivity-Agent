import type { Config } from "tailwindcss";

// Every colour is a CSS variable declared in globals.css for both :root (dark) and
// [data-theme="light"]. The palette replaces Tailwind's defaults, so stray hues cannot creep in.
const v = (name: string) => `var(--${name})`;

// 4px grid: key n is n * 4px. Half steps are dropped on purpose; `px` and `0.5` are hairlines.
const spacing: Record<string, string> = { px: "1px", "0.5": "2px" };
for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 14, 16, 20, 24, 28, 32, 40, 48, 56, 64, 72, 80, 96]) {
  spacing[String(n)] = `${n * 4}px`;
}

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    colors: {
      transparent: "transparent",
      current: "currentColor",
      inherit: "inherit",
      surface: {
        deep: v("surface-deep"),
        page: v("surface-page"),
        card: v("surface-card"),
        raised: v("surface-raised"),
      },
      ink: { DEFAULT: v("ink"), 2: v("ink-2"), 3: v("ink-3") },
      line: { DEFAULT: v("line"), 2: v("line-2") },
      edge: v("edge"),
      accent: {
        DEFAULT: v("accent"),
        hover: v("accent-hover"),
        ink: v("accent-ink"),
        text: v("accent-text"),
      },
      focus: v("focus"),
      positive: v("positive"),
      negative: v("negative"),
      diff: { add: v("diff-add"), remove: v("diff-remove") },
      scrim: v("scrim"),
    },
    spacing,
    fontFamily: {
      sans: ["var(--font-plex-sans)", "ui-sans-serif", "system-ui", "sans-serif"],
      mono: ["var(--font-plex-mono)", "ui-monospace", "monospace"],
    },
    // 7 sizes: meta, small, body, reading, title, subject, figure.
    fontSize: {
      meta: ["12px", { lineHeight: "16px" }],
      small: ["13px", { lineHeight: "20px" }],
      body: ["14px", { lineHeight: "20px" }],
      read: ["15px", { lineHeight: "1.65" }],
      title: ["20px", { lineHeight: "24px", letterSpacing: "-0.01em" }],
      subject: ["24px", { lineHeight: "29px", letterSpacing: "-0.01em" }],
      figure: ["32px", { lineHeight: "35px", letterSpacing: "-0.01em" }],
    },
    fontWeight: { normal: "400", medium: "500" },
    borderRadius: {
      none: "0",
      xs: "4px",
      sm: "6px",
      md: "8px",
      lg: "12px",
      xl: "16px",
      full: "9999px",
    },
    transitionTimingFunction: { DEFAULT: v("ease-out"), out: v("ease-out") },
    transitionDuration: { DEFAULT: "120ms", 120: "120ms", 200: "200ms" },
    extend: {
      boxShadow: {
        bar: "inset 2px 0 0 var(--accent-text)",
        tab: "inset 0 -2px 0 var(--accent-text)",
        overlay: v("shadow-overlay"),
      },
    },
  },
  plugins: [],
};

export default config;

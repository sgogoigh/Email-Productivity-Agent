import type { Config } from "tailwindcss";

const channel = (name: string) => `rgb(var(--${name}) / <alpha-value>)`;

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        ink: { DEFAULT: channel("text"), 2: channel("text-2"), 3: channel("text-3") },
        teal: { DEFAULT: channel("teal") },
        violet: { DEFAULT: channel("violet") },
        coral: { DEFAULT: channel("coral") },
        amber: { DEFAULT: channel("amber") },
        sky: { DEFAULT: channel("sky") },
        lime: { DEFAULT: channel("lime") },
        line: { DEFAULT: "var(--line)", 2: "var(--line-2)" },
        glass: { DEFAULT: "var(--glass)", 2: "var(--glass-2)" },
        field: "var(--field)",
        base: "var(--bg)",
      },
      fontFamily: {
        sans: ["var(--font-geist)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "ui-monospace", "monospace"],
        serif: ["var(--font-newsreader)", "Georgia", "serif"],
      },
      backdropBlur: { glass: "22px" },
      borderRadius: { panel: "20px" },
    },
  },
  plugins: [],
};

export default config;

/**
 * Dark-theme token values (the default theme) for surfaces rendered outside the page: the PNG
 * icons and the web manifest, which cannot read CSS variables. Keep in step with :root in globals.css.
 */
export const BRAND = {
  deep: "#090b0e",
  page: "#0e1116",
  edge: "#646e7f",
  /** Stroke of the empty pigeonholes in app/icon.svg (--ink-3). */
  cell: "#8690a2",
  accent: "#e5a93b",
} as const;

export const THEMES = [
  { id: "night", name: "Night", swatch: "#071422", ink: "#e7f4ff", accent: "#38bdf8" },
  { id: "medieval", name: "Medieval", swatch: "#2a1a10", ink: "#f3e2c4", accent: "#e0b15a" },
  { id: "oasis", name: "Oasis", swatch: "#241c12", ink: "#fff6e4", accent: "#2ec4b6" },
  { id: "neon", name: "Neon", swatch: "#12061f", ink: "#f6e9ff", accent: "#39ffb0" },
  { id: "temple", name: "Temple", swatch: "#0d1f1a", ink: "#e7fff4", accent: "#e6c15a" },
] as const

export type ThemeId = (typeof THEMES)[number]["id"]

const VARS: Record<Exclude<ThemeId, "night">, Record<string, string>> = {
  medieval: {
    "--color-bg-dim": "#140c07",
    "--color-bg": "#24160e",
    "--color-surface": "#3a2616",
    "--color-fg": "#f3e2c4",
    "--color-muted": "#e6c48a",
    "--color-primary": "#e0b15a",
    "--color-danger": "#c4493a",
    "--color-line": "#6a4a2c",
  },
  oasis: {
    "--color-bg-dim": "#1a1208",
    "--color-bg": "#2a2114",
    "--color-surface": "#3d3424",
    "--color-fg": "#fff6e4",
    "--color-muted": "#f0d7a2",
    "--color-primary": "#2ec4b6",
    "--color-danger": "#e07a3d",
    "--color-line": "#5c4a32",
  },
  neon: {
    "--color-bg-dim": "#07010f",
    "--color-bg": "#12061f",
    "--color-surface": "#1d0b33",
    "--color-fg": "#f6e9ff",
    "--color-muted": "#e2c4ff",
    "--color-primary": "#39ffb0",
    "--color-danger": "#ff2bd6",
    "--color-line": "#4b217a",
  },
  temple: {
    "--color-bg-dim": "#071410",
    "--color-bg": "#0d1f1a",
    "--color-surface": "#16362d",
    "--color-fg": "#e7fff4",
    "--color-muted": "#b7e2c8",
    "--color-primary": "#e6c15a",
    "--color-danger": "#e23d4a",
    "--color-line": "#245246",
  },
}

export function isTheme(value: unknown): value is ThemeId {
  return THEMES.some((theme) => theme.id === value)
}

export function themeStyle(id: ThemeId): Record<string, string> | undefined {
  return id === "night" ? undefined : VARS[id]
}

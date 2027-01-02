export const LOOKS = [
  { id: "doomsday", name: "Doomsday" },
  { id: "flip", name: "Flip side" },
  { id: "garden", name: "Garden" },
  { id: "print", name: "Block print" },
  { id: "ragdoll", name: "Ragdoll" },
] as const

export type Look = (typeof LOOKS)[number]["id"]
export type Mode = "light" | "dark"

/** These looks have no light side. */
export const isNight = (look: Look) => look === "doomsday"

/** Saved as one word, such as "garden-dark". "auto" follows the phone's light or dark setting. */
export type ThemeId = `${Look}-${Mode | "auto"}`

export const DEFAULT_THEME: ThemeId = "garden-auto"

export function isTheme(value: unknown): value is ThemeId {
  if (typeof value !== "string") return false
  const [look, mode, ...rest] = value.split("-")
  const known = LOOKS.find((item) => item.id === look)
  if (!known || rest.length > 0) return false
  return mode === "dark" || (!isNight(known.id) && (mode === "auto" || mode === "light"))
}

/** Anything unknown, including the five older themes, becomes the default look. */
export function toTheme(value: unknown): ThemeId {
  return isTheme(value) ? value : DEFAULT_THEME
}

export function splitTheme(id: ThemeId): { look: Look; mode: Mode | "auto" } {
  const [look, mode] = id.split("-") as [Look, Mode | "auto"]
  return { look, mode }
}

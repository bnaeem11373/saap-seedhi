import { useLayoutEffect, useState } from "react"
import { splitTheme, type Look, type Mode, type ThemeId } from "@/game/themes"

const DARK = "(prefers-color-scheme: dark)"

/** Works out light or dark for the chosen theme and applies it to the whole page. */
export function useLook(theme: ThemeId): { look: Look; mode: Mode } {
  const [phoneDark, setPhoneDark] = useState(() => window.matchMedia(DARK).matches)
  const { look, mode: wanted } = splitTheme(theme)
  const mode: Mode = wanted === "auto" ? (phoneDark ? "dark" : "light") : wanted

  useLayoutEffect(() => {
    const media = window.matchMedia(DARK)
    const apply = () => setPhoneDark(media.matches)
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  useLayoutEffect(() => {
    const root = document.documentElement
    root.dataset.look = look
    root.dataset.mode = mode
    const color = getComputedStyle(root).getPropertyValue("--color-bg").trim()
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color)
  }, [look, mode])

  return { look, mode }
}

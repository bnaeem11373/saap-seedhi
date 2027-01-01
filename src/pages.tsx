import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import { SaapSeedhi } from "@/components/saap/Game"
import { isReturning } from "@/lib/account/client"
import "./styles.css"

/** Reload an open or home-screen copy of the game when a newer build has been published. */
function keepFresh() {
  const base = import.meta.env.BASE_URL
  const running = () =>
    [...document.scripts].map((script) => script.src).find((src) => /\/assets\/pages-[^/]+\.js/.test(src)) ?? ""
  const check = async () => {
    // Reloading while Google is handing the player back would lose their sign-in.
    if (isReturning()) return
    try {
      const response = await fetch(`${base}?v=${Date.now()}`, { cache: "no-store" })
      if (!response.ok) return
      const latest = (await response.text()).match(/assets\/pages-[^"']+\.js/)?.[0]
      const mine = running()
      if (!latest || !mine || mine.includes(latest) || sessionStorage.getItem("saap-update") === latest) return
      sessionStorage.setItem("saap-update", latest)
      const url = new URL(location.href)
      url.searchParams.set("v", String(Date.now()))
      location.replace(url.toString())
    } catch {
      /* offline */
    }
  }
  if ("serviceWorker" in navigator) navigator.serviceWorker.register(`${base}sw.js`).catch(() => {})
  void check()
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "visible") void check()
  })
  window.addEventListener("pageshow", () => void check())
}

if (import.meta.env.PROD) keepFresh()

const root = document.getElementById("root")
if (root) {
  createRoot(root).render(
    <StrictMode>
      <SaapSeedhi />
    </StrictMode>,
  )
}

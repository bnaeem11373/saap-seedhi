import { useEffect, useState } from "react"
import { Plus } from "lucide-react"

type InstallPrompt = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

function isInstalled() {
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true
}

function isIos() {
  const agent = navigator.userAgent
  const touches = navigator.maxTouchPoints || 0
  return /iPhone|iPad|iPod/i.test(agent) || (/Macintosh/i.test(agent) && touches > 1)
}

export function InstallButton() {
  const [show, setShow] = useState(false)
  const [prompt, setPrompt] = useState<InstallPrompt | null>(null)
  const [hint, setHint] = useState(false)

  useEffect(() => {
    if (isInstalled()) return
    setShow(true)
    const onPrompt = (event: Event) => {
      event.preventDefault()
      setPrompt(event as InstallPrompt)
    }
    const onInstalled = () => setShow(false)
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])

  if (!show) return null
  return (
    <>
      <button
        type="button"
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-line bg-surface px-4 text-sm font-semibold text-fg sm:w-auto"
        onClick={async () => {
          if (prompt) {
            await prompt.prompt()
            const choice = await prompt.userChoice
            setPrompt(null)
            if (choice.outcome === "accepted") setShow(false)
          } else if (isIos()) {
            const url = new URL(window.location.href)
            url.searchParams.set("install", "1")
            url.searchParams.set("platform", "ios")
            window.location.assign(url.toString())
          } else {
            setHint(true)
          }
        }}
      >
        <Plus size={16} />
        Add to Home Screen
      </button>
      {hint ? (
        <div className="fixed inset-0 z-50 grid place-items-end bg-black/60 p-4" onClick={() => setHint(false)}>
          <div
            role="dialog"
            aria-labelledby="install-hint-title"
            className="w-full max-w-sm rounded-2xl border border-line bg-bg p-4 text-fg"
            onClick={(event) => event.stopPropagation()}
          >
            <p id="install-hint-title" className="font-semibold">
              Add to Home Screen
            </p>
            <p className="mt-1 text-sm text-muted">Open the browser menu, then choose Add to Home screen or Install app.</p>
            <button
              type="button"
              className="mt-3 h-11 w-full rounded-full bg-primary font-semibold text-bg"
              onClick={() => setHint(false)}
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </>
  )
}

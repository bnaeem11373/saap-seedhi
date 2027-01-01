import { useEffect, useState } from "react"
import { Plus } from "lucide-react"
import { Sheet } from "./LookPicker"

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

export function InstallButton({ className }: { className: string }) {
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
        className={className}
        onClick={async () => {
          if (prompt) {
            await prompt.prompt()
            const choice = await prompt.userChoice
            setPrompt(null)
            if (choice.outcome === "accepted") setShow(false)
          } else {
            setHint(true)
          }
        }}
      >
        <Plus size={19} />
        Add to Home Screen
      </button>
      {hint ? (
        <Sheet title="Add to Home Screen" onClose={() => setHint(false)}>
          <p>
            {isIos()
              ? "In Safari, tap the Share button, then Add to Home Screen."
              : "Open the browser menu, then choose Add to Home screen or Install app."}
          </p>
          <button type="button" className="btn" onClick={() => setHint(false)}>
            Got it
          </button>
        </Sheet>
      ) : null}
    </>
  )
}

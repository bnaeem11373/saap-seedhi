import { useEffect, useRef, useState, type ReactNode } from "react"
import { EllipsisVertical, Plus, Share, SquarePlus } from "lucide-react"
import { hasSavedSession, isReturning } from "@/lib/account/client"
import { GoogleButton } from "./Account"
import { invitedRoom } from "./invite"
import { Sheet } from "./LookPicker"
import { AgreeLine } from "./Safety"
import { Token } from "./Coin"

type InstallPrompt = Event & {
  prompt: () => Promise<void>
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>
}

type Phone = "iphone" | "android"
/** How to add the game to the home screen, or only the reason to sign in. */
export type Guide = "steps" | "tip"

const ICON = `${import.meta.env.BASE_URL}icon-192.png?v=cobra`
const OPEN = "Then open Saap Seedhi from its new icon."
const STEPS: Record<Phone, { icon: ReactNode; title: string; more: string }[]> = {
  iphone: [
    { icon: <Share size={20} />, title: "Tap Share", more: "Not there? Tap ••• first." },
    { icon: <SquarePlus size={20} />, title: "Tap Add to Home Screen", more: "Scroll down the list to find it." },
    { icon: <Plus size={20} />, title: "Tap Add", more: OPEN },
  ],
  android: [
    { icon: <EllipsisVertical size={20} />, title: "Tap the menu", more: "The three dots at the top of Chrome." },
    { icon: <SquarePlus size={20} />, title: "Tap Add to Home screen", more: "It may say Install app." },
    { icon: <Plus size={20} />, title: "Tap Install or Add", more: OPEN },
  ],
}

function isIphone() {
  const agent = navigator.userAgent
  return /iPhone|iPad|iPod/i.test(agent) || (/Macintosh/i.test(agent) && (navigator.maxTouchPoints || 0) > 1)
}

const isAndroid = () => /Android/i.test(navigator.userAgent)

export function isInstalled() {
  const nav = navigator as Navigator & { standalone?: boolean }
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true
}

/** The guide opens by itself once in the browser, and once more in the installed game for the sign-in tip. */
const SEEN_KEY = "saap-guide"

function seen(): string[] {
  try {
    return (localStorage.getItem(SEEN_KEY) ?? "").split(",").filter(Boolean)
  } catch {
    return []
  }
}

/** Someone with an invite, or in the middle of an online game, wants to get in, so the guide waits for another day. */
export function firstGuide(inRoom: boolean): Guide | null {
  if (typeof window === "undefined" || inRoom || invitedRoom() || isReturning()) return null
  const kind: Guide = !isInstalled() && (isIphone() || isAndroid()) ? "steps" : "tip"
  return seen().includes(kind) || (kind === "tip" && hasSavedSession()) ? null : kind
}

export function guideClosed(kind: Guide) {
  try {
    localStorage.setItem(SEEN_KEY, [...new Set([...seen(), kind])].join(","))
  } catch {
    /* private mode */
  }
}

/** Whether the game can still be added, and the browser's own way to do it when it has one. */
export function useInstall() {
  const offer = useRef<InstallPrompt | null>(null)
  const [oneTap, setOneTap] = useState(false)
  const [installed, setInstalled] = useState(isInstalled)
  useEffect(() => {
    const onPrompt = (event: Event) => {
      event.preventDefault()
      offer.current = event as InstallPrompt
      setOneTap(true)
    }
    const onInstalled = () => setInstalled(true)
    window.addEventListener("beforeinstallprompt", onPrompt)
    window.addEventListener("appinstalled", onInstalled)
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt)
      window.removeEventListener("appinstalled", onInstalled)
    }
  }, [])
  /** True once the game is on the home screen. A browser lets each offer be used once. */
  const add = async () => {
    const prompt = offer.current
    if (!prompt) return false
    offer.current = null
    setOneTap(false)
    await prompt.prompt()
    return (await prompt.userChoice)?.outcome === "accepted"
  }
  return { installed, oneTap, add }
}

/** How to put the game on the home screen, and why to sign in. Inside the installed game only the tip is left. */
export function HomeGuide({ kind, signedIn, onAdd, onSignIn, onClose }: {
  kind: Guide
  signedIn: boolean
  /** Set when the browser can add the game by itself. */
  onAdd?: () => void
  onSignIn: () => Promise<void>
  onClose: () => void
}) {
  const [phone, setPhone] = useState<Phone>(() => (isAndroid() ? "android" : "iphone"))
  const steps = kind === "steps"
  // An iPhone keeps the home screen game apart from Safari, so a login made here would not be there.
  const later = steps && isIphone()
  const google = !signedIn && !later
  return (
    <Sheet title={steps ? "Play it like an app" : "Keep your wins"} onClose={onClose}>
      {steps ? (
        <>
          <div className="guide-home" aria-hidden="true">
            {Array.from({ length: 8 }, (_, index) =>
              index === 5 ? (
                <span key={index} className="guide-app guide-new">
                  <img src={ICON} alt="" />
                  <b>Saap Seedhi</b>
                </span>
              ) : (
                <span key={index} className="guide-app">
                  <i />
                  <em />
                </span>
              ),
            )}
          </div>
          {onAdd ? (
            <button type="button" className="btn" onClick={onAdd}>
              Add to Home Screen now
            </button>
          ) : (
            <>
              <div className="guide-tabs">
                {(["iphone", "android"] as const).map((id) => (
                  <button key={id} type="button" aria-pressed={phone === id} onClick={() => setPhone(id)}>
                    {id === "iphone" ? "iPhone" : "Android"}
                  </button>
                ))}
              </div>
              <ol className="guide-steps">
                {STEPS[phone].map((step, index) => (
                  <li key={step.title}>
                    <span className="guide-step">
                      {step.icon}
                      <span>{index + 1}</span>
                    </span>
                    <span className="min-w-0">
                      <strong>{step.title}</strong>
                      <small>{step.more}</small>
                    </span>
                  </li>
                ))}
              </ol>
            </>
          )}
        </>
      ) : null}
      {signedIn ? null : steps ? (
        <div className="guide-tip">
          <Token player={{ name: "S", seat: "jade" }} />
          <p>
            <b>Tip:</b> Sign in with Google to keep your wins and add friends.{" "}
            {later ? "Do it from the new icon, so you only sign in once." : "They stay with you on every phone."}
          </p>
        </div>
      ) : (
        <>
          <div className="guide-cast" aria-hidden="true">
            <Token player={{ name: "A", seat: "coral" }} large />
            <Token player={{ name: "S", seat: "jade" }} large />
            <Token player={{ name: "P", seat: "gold" }} large />
          </div>
          <p className="text-center">Sign in with Google to keep your wins and add friends. They stay with you on every phone.</p>
        </>
      )}
      {google ? (
        <div className="flex flex-col gap-2">
          <GoogleButton onPress={onSignIn} />
          <AgreeLine doing="signing in" />
        </div>
      ) : null}
      <button type="button" className={google || onAdd ? "btn btn-soft" : "btn"} onClick={onClose}>
        {steps ? "Got it" : "Not now"}
      </button>
    </Sheet>
  )
}

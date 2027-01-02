import { useLayoutEffect, useRef } from "react"
import { readPiece } from "@/game/pieces"
import type { Seat } from "@/game/rules"
import { Figure } from "./Coin"
import { HOME, WAVE_END, boardSpot, drawConfetti, drawWave, lastPiece, makeConfetti } from "./win-motion"

/** The parts of a name that pop up one by one. Only Latin letters may be split: Urdu or Hindi ones join up. */
function parts(name: string) {
  return /^[\p{Script=Latin}\p{Nd}\p{P} ]+$/u.test(name) ? [...name] : [name]
}

/** The piece they played with, crowned, over a ribbon with their name. */
export function WinPop({ seat, name, piece }: { seat: Seat; name: string; piece?: string }) {
  const { style, finish } = readPiece(piece)
  const initial = style === "letter" ? name.trim().charAt(0).toUpperCase() || "?" : <Figure style={style} color="var(--win)" ink="var(--win-ink)" />
  const words = useRef<HTMLParagraphElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const back = useRef<HTMLCanvasElement>(null)
  const front = useRef<HTMLCanvasElement>(null)

  useLayoutEffect(() => {
    const root = box.current
    const under = back.current?.getContext("2d")
    const over = front.current?.getContext("2d")
    if (!root || !under || !over) return
    const look = root.closest<HTMLElement>("[data-look]")?.dataset.look ?? "garden"
    const styles = getComputedStyle(root)
    const colors = ["--win", "--b-goal", "--snake-a", "--snake-b"].map((name) => styles.getPropertyValue(name).trim())
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    const pieces = makeConfetti(colors.length)
    const end = lastPiece(pieces)

    let spot = boardSpot(root.clientWidth, root.clientHeight)
    const fit = () => {
      spot = boardSpot(root.clientWidth, root.clientHeight)
      const dpr = Math.min(2, window.devicePixelRatio || 1)
      for (const ctx of [under, over]) {
        ctx.canvas.width = Math.round(spot.w * dpr)
        ctx.canvas.height = Math.round(spot.h * dpr)
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      }
      // A long or wide name gets smaller letters, never cut off.
      const line = words.current
      if (line) {
        line.style.fontSize = ""
        const wide = [...line.children].reduce((sum, part) => sum + (part as HTMLElement).offsetWidth, 0)
        const room = line.clientWidth / Math.max(1, wide)
        if (room < 1) line.style.fontSize = `${parseFloat(getComputedStyle(line).fontSize) * room * 0.97}px`
      }
      if (still) drawConfetti(over, spot, 2.3, pieces, colors, look)
    }
    fit()
    root.style.setProperty("--from-x", `${spot.x + HOME.x * spot.scale - spot.w / 2}px`)
    root.style.setProperty("--from-y", `${spot.y + HOME.y * spot.scale - spot.h * 0.44}px`)
    window.addEventListener("resize", fit)
    let frame = 0
    let began = 0
    const draw = (now: number) => {
      began ||= now
      const t = (now - began) / 1000
      under.clearRect(0, 0, spot.w, spot.h)
      over.clearRect(0, 0, spot.w, spot.h)
      if (t < WAVE_END) drawWave(under, spot, t, colors)
      drawConfetti(over, spot, t, pieces, colors, look)
      // Nothing left to draw: let the phone rest. The coin and the rays go on by themselves.
      frame = t < end ? requestAnimationFrame(draw) : 0
    }
    if (!still) frame = requestAnimationFrame(draw)
    return () => {
      cancelAnimationFrame(frame)
      window.removeEventListener("resize", fit)
    }
  }, [])

  return (
    <div ref={box} className="win-pop" style={{ ["--win" as string]: `var(--color-seat-${seat})`, ["--win-ink" as string]: `var(--seat-ink-${seat}, var(--seat-ink))` }}>
      <canvas ref={back} aria-hidden="true" />
      <div className="win-veil" />
      <div className="win-rays" />
      <div className="win-fly" aria-hidden="true">
        <div className="win-coin" data-finish={finish}>
          <svg className="win-ears" viewBox="-50 -50 100 100">
            <path d="M-46-10-45-56Q-44-62-38-60L-8-44zM46-10 45-56Q44-62 38-60L8-44z" fill="var(--win)" />
            <path d="M-39-24-38-50-22-43zM39-24 38-50 22-43z" fill="var(--cat-nose)" />
          </svg>
          <span className="win-face">{initial}</span>
          <span className="win-face win-face-back">{initial}</span>
        </div>
        <svg className="win-crown" viewBox="0 0 120 84">
          <path
            d="M14 76 6 24l28 20L60 8l26 36 28-20-8 52z"
            fill="var(--b-goal)"
            stroke="var(--color-bg)"
            strokeWidth="7"
            strokeLinejoin="round"
            paintOrder="stroke"
          />
          <path d="M14 76h92l2-13H12z" fill="var(--b-goal-ink)" opacity="0.28" />
          {[6, 60, 114].map((x) => (
            <circle key={x} cx={x} cy={x === 60 ? 8 : 24} r="7" fill="var(--b-goal)" stroke="var(--color-bg)" strokeWidth="3" />
          ))}
          {[36, 60, 84].map((x) => (
            <circle key={x} cx={x} cy="60" r="5" fill="var(--win)" stroke="var(--color-bg)" strokeWidth="2" />
          ))}
        </svg>
      </div>
      <div className="win-ribbon" role="status" aria-label={`Winner: ${name}`}>
        <svg viewBox="0 0 400 100" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 24H64V116H0L18 70zM400 24H336V116H400L382 70z" fill="color-mix(in srgb, var(--win) 72%, #000)" />
          <path d="M40 100 64 116V100zM360 100 336 116V100z" fill="color-mix(in srgb, var(--win) 45%, #000)" />
          <rect x="40" width="320" height="100" rx="8" fill="var(--win)" />
          <path d="M49 9H351M49 91H351" stroke="var(--win-ink)" strokeOpacity="0.55" strokeWidth="2" strokeDasharray="7 5" />
        </svg>
        <div className="win-words" aria-hidden="true">
          <p ref={words} className="win-name">
            {parts(name).map((letter, index) => (
              <span key={index} style={{ ["--i" as string]: index }}>
                {letter}
              </span>
            ))}
          </p>
          <p className="win-word">Winner!</p>
        </div>
      </div>
      <canvas ref={front} aria-hidden="true" />
    </div>
  )
}

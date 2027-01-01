import { useLayoutEffect, useRef, type RefObject } from "react"
import { NAME_MAX } from "@/game/names"

const SMALLEST = 0.6
/** A box to type in can't use a second line. */
const SMALLEST_INPUT = 0.48
/** Below this it reads better on two lines. */
const SMALLEST_ONE_LINE = 0.78
const STEP = 0.04

/** Makes text just small enough to show in full, and checks again when its space changes. */
function useFit(ref: RefObject<HTMLElement | null>, text: string, lines: 1 | 2) {
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const input = el instanceof HTMLInputElement
    const size = (scale: number) => (el.style.fontSize = scale === 1 ? "" : `${scale}em`)
    const wide = () => el.scrollWidth > el.clientWidth + (input ? 0 : 0.5)
    const fit = () => {
      if (el.clientWidth === 0) return
      if (input || lines === 1) {
        el.style.whiteSpace = "nowrap"
        for (let scale = 1; scale >= (input ? SMALLEST_INPUT : SMALLEST_ONE_LINE); scale -= STEP) {
          size(scale)
          if (!wide()) return
        }
        if (input) return
      }
      el.style.whiteSpace = "normal"
      // Break between words if there is any size at which that fits, and only then inside one.
      for (const wrap of ["normal", "anywhere"]) {
        el.style.overflowWrap = wrap
        for (let scale = 1; scale >= SMALLEST; scale -= STEP) {
          size(scale)
          if (!wide() && el.offsetHeight <= parseFloat(getComputedStyle(el).lineHeight) * 2.2) return
        }
      }
    }
    fit()
    let width = el.clientWidth
    const watch = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      fit()
    })
    watch.observe(el)
    let live = true
    void document.fonts?.ready.then(() => live && fit())
    return () => {
      live = false
      watch.disconnect()
    }
  }, [ref, text, lines])
}

/** Text that is never cut off. Its own width must come from the layout, not from the text. */
export function FitText({ text, lines = 1, className = "" }: { text: string; lines?: 1 | 2; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  useFit(ref, text, lines)
  return (
    <span className={`fit ${className}`}>
      <span ref={ref}>{text}</span>
    </span>
  )
}

export function NameInput({ value, label, onChange }: { value: string; label: string; onChange: (name: string) => void }) {
  const ref = useRef<HTMLInputElement>(null)
  useFit(ref, value, 1)
  return (
    <span className="fit-input">
      <input ref={ref} value={value} maxLength={NAME_MAX} aria-label={label} onChange={(event) => onChange(event.target.value)} />
    </span>
  )
}

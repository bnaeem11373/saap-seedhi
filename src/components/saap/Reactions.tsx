import { useCallback, useEffect, useRef, useState } from "react"
import { SmilePlus } from "lucide-react"
import type { Player } from "@/game/machine"
import { REACTIONS, type Reaction } from "@/game/online"

const SHOW_MS = 2600
const MOST_AT_ONCE = 12

type Shown = { id: string; by: string; emoji: Reaction; left: number }

export function useReactions() {
  const [shown, setShown] = useState<Shown[]>([])
  const seen = useRef(new Set<string>())
  const timers = useRef(new Set<number>())

  useEffect(
    () => () => {
      for (const timer of timers.current) window.clearTimeout(timer)
    },
    [],
  )

  /** The same reaction can arrive twice: from the sender and passed on by the host. */
  const show = useCallback((id: string, by: string, emoji: Reaction) => {
    if (seen.current.has(id)) return
    seen.current.add(id)
    setShown((list) => (list.length >= MOST_AT_ONCE ? list : [...list, { id, by, emoji, left: 8 + Math.random() * 70 }]))
    const timer = window.setTimeout(() => {
      timers.current.delete(timer)
      setShown((list) => list.filter((item) => item.id !== id))
    }, SHOW_MS)
    timers.current.add(timer)
  }, [])

  return { shown, show }
}

/** Reactions drifting up over the board, each with the name of whoever sent it. */
export function ReactionLayer({ shown, players, selfId }: { shown: Shown[]; players: Player[]; selfId: string }) {
  return (
    <div className="react-layer" aria-live="polite">
      {shown.map((item) => {
        const player = players.find((one) => one.id === item.by)
        return player ? (
          <div key={item.id} className="react-pop" style={{ left: `${item.left}%` }}>
            <span className="react-emoji">{item.emoji}</span>
            <span className="react-name" style={{ ["--seat" as string]: `var(--color-seat-${player.seat})` }}>
              {item.by === selfId ? "You" : player.name}
            </span>
          </div>
        ) : null
      })}
    </div>
  )
}

export function ReactButton({ onPick }: { onPick: (emoji: Reaction) => void }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const away = (event: PointerEvent) => {
      if (!box.current?.contains(event.target as Node)) setOpen(false)
    }
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false)
    }
    document.addEventListener("pointerdown", away)
    document.addEventListener("keydown", escape)
    return () => {
      document.removeEventListener("pointerdown", away)
      document.removeEventListener("keydown", escape)
    }
  }, [open])

  return (
    <div ref={box} className="relative flex">
      <button type="button" className={open ? "icon-btn icon-btn-on" : "icon-btn"} aria-label="React" aria-expanded={open} onClick={() => setOpen(!open)}>
        <SmilePlus size={19} />
      </button>
      {open ? (
        <div className="react-menu" role="group" aria-label="Pick a reaction">
          {REACTIONS.map((emoji) => (
            <button
              key={emoji}
              type="button"
              onClick={() => {
                setOpen(false)
                onPick(emoji)
              }}
            >
              {emoji}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

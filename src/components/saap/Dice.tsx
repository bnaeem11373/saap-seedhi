import { useEffect, useLayoutEffect, useRef, useState } from "react"
import { buzz } from "@/game/buzz"

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

const SPIN_MS = 780
/** How long the number stays up before the next roll may spin. */
const SHOW_MS = 200

type Props = {
  value: number
  /** Changes once per roll. */
  rollKey: number
  /** Asked for a roll and not heard back yet. */
  waiting: boolean
  /** The die is in the air right now. */
  live: boolean
  /** The player rolling now holds this phone, so they feel the spin. */
  mine: boolean
}

/** Rolls still to play, the one on the die first. */
type Play = { rolls: { value: number; mine: boolean }[]; landed: boolean }

const IDLE: Play = { rolls: [], landed: false }

/**
 * Every roll spins for its full time and then stops on its own number. On a slow connection the next roll can
 * arrive before the last one has finished, so they wait their turn.
 */
export function Dice({ value, rollKey, waiting, live, mine }: Props) {
  const [play, setPlay] = useState(IDLE)
  const [tick, setTick] = useState(value)
  const [landed, setLanded] = useState(false)
  // A roll that had already finished when the screen opened has been seen. One still in the air has not.
  const lastKey = useRef(live ? 0 : rollKey)
  const current = play.rolls[0]
  const playing = current !== undefined
  const rolling = playing ? !play.landed : waiting
  const felt = rolling && (current?.mine ?? mine)

  // Before the screen is drawn, so the number never shows ahead of its spin.
  useLayoutEffect(() => {
    if (rollKey === lastKey.current) return
    lastKey.current = rollKey
    // A new game goes back to 0, which is not a roll.
    setPlay((now) => (rollKey ? { ...now, rolls: [...now.rolls, { value, mine }] } : IDLE))
  }, [rollKey, value])

  useEffect(() => {
    if (!playing) return
    const timer = window.setTimeout(
      () => setPlay((now) => (now.landed ? { rolls: now.rolls.slice(1), landed: false } : { ...now, landed: true })),
      play.landed ? SHOW_MS : SPIN_MS,
    )
    return () => window.clearTimeout(timer)
  }, [playing, play.landed])

  useEffect(() => {
    if (!rolling) return
    setLanded(true)
    // Always a different face from the last, so the die never looks stuck.
    const turn = () => {
      setTick((now) => 1 + ((now + Math.floor(Math.random() * 5)) % 6))
      if (felt) buzz("spin")
    }
    turn()
    const timer = window.setInterval(turn, 80)
    return () => window.clearInterval(timer)
  }, [rolling, felt])

  const shown = rolling ? tick : (current?.value ?? value)
  const on = new Set(PIPS[shown])

  return (
    <div className="die-scene">
      <div
        className={rolling ? "die-flat is-rolling" : landed ? "die-flat is-landed" : "die-flat"}
        role="img"
        aria-label={rolling ? "Die rolling" : `Die showing ${shown}`}
      >
        <div className="die-pips">
          {Array.from({ length: 9 }, (_, pip) => (
            <span key={pip} className={on.has(pip) ? "pip on" : "pip"} />
          ))}
        </div>
      </div>
    </div>
  )
}

import { useEffect, useState } from "react"

const PIPS: Record<number, number[]> = {
  1: [4],
  2: [0, 8],
  3: [0, 4, 8],
  4: [0, 2, 6, 8],
  5: [0, 2, 4, 6, 8],
  6: [0, 2, 3, 5, 6, 8],
}

type Props = {
  value: number
  spinning: boolean
  rollKey: number
}

export function Dice({ value, spinning, rollKey }: Props) {
  const face = value >= 1 && value <= 6 ? value : 1
  const [held, setHeld] = useState(false)
  const [tick, setTick] = useState(face)
  const rolling = spinning || held

  useEffect(() => {
    if (!rollKey) return
    setHeld(true)
    const timer = window.setTimeout(() => setHeld(false), 780)
    return () => window.clearTimeout(timer)
  }, [rollKey])

  useEffect(() => {
    if (!rolling) {
      setTick(face)
      return
    }
    const timer = window.setInterval(() => setTick(1 + Math.floor(Math.random() * 6)), 80)
    return () => window.clearInterval(timer)
  }, [rolling, face])

  const shown = rolling ? tick : face
  const on = new Set(PIPS[shown])

  return (
    <div className="die-scene">
      <div className={rolling ? "die-flat is-rolling" : "die-flat"} role="img" aria-label={rolling ? "Die rolling" : `Die showing ${shown}`}>
        <div className="die-pips">
          {Array.from({ length: 9 }, (_, pip) => (
            <span key={pip} className={on.has(pip) ? "pip on" : "pip"} />
          ))}
        </div>
      </div>
    </div>
  )
}

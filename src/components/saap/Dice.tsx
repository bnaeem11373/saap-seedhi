import { useEffect, useState } from "react"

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

  return (
    <div className="die-scene">
      <div className={rolling ? "die-flat is-rolling" : "die-flat"} role="img" aria-label={rolling ? "Die rolling" : `Die showing ${shown}`}>
        {shown}
      </div>
    </div>
  )
}

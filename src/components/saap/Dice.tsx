import { useLayoutEffect, useState } from "react"

const FACE: Record<number, [number, number]> = {
  1: [0, 0],
  2: [-90, 0],
  3: [0, -90],
  4: [0, 90],
  5: [90, 0],
  6: [0, 180],
}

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
}

export function Dice({ value, spinning }: Props) {
  const face = FACE[value] ? value : 1
  const [transform, setTransform] = useState("rotateX(0deg) rotateY(0deg)")
  const [animate, setAnimate] = useState(false)

  useLayoutEffect(() => {
    const [rx, ry] = FACE[face]
    const end = `rotateX(${rx}deg) rotateY(${ry}deg)`
    if (!spinning) {
      setAnimate(false)
      setTransform(end)
      return
    }
    setAnimate(false)
    setTransform(`rotateX(${rx + 720}deg) rotateY(${ry + 720}deg)`)
    let inner = 0
    const outer = requestAnimationFrame(() => {
      inner = requestAnimationFrame(() => {
        setAnimate(true)
        setTransform(end)
      })
    })
    return () => {
      cancelAnimationFrame(outer)
      cancelAnimationFrame(inner)
    }
  }, [face, spinning])

  return (
    <div className="die-scene">
      <div
        className={animate ? "die is-spinning" : "die"}
        style={{ transform }}
        role="img"
        aria-label={spinning ? "Die rolling" : `Die showing ${face}`}
      >
        {([1, 2, 3, 4, 5, 6] as const).map((n) => {
          const on = new Set(PIPS[n])
          return (
            <div key={n} className="die-face" data-face={n}>
              <div className="die-pips">
                {Array.from({ length: 9 }, (_, pip) => (
                  <span key={pip} className={on.has(pip) ? "pip on" : "pip"} />
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

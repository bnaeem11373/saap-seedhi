import { memo } from "react"
import type { Look } from "@/game/themes"
import { LINKS, cellSize, ladderDraw, porchPoint, snakeCurve, squareCenter, squareOrigin, type Point, type Seat } from "@/game/rules"
import { CatTree, LongCatFaces, LongCats, PIECE_EARS } from "./Cats"

const SEAT_OFFSET: Record<Seat, Point> = {
  gold: { x: -17, y: -15 },
  jade: { x: 17, y: -15 },
  coral: { x: -17, y: 15 },
  ivory: { x: 17, y: 15 },
  violet: { x: 0, y: -19 },
  amber: { x: 0, y: 19 },
}

export type BoardPlayer = {
  name: string
  seat: Seat
  pos: number
}

type Props = {
  players: BoardPlayer[]
  active: number
  mover: { index: number; point: Point } | null
  shake: boolean
  champion?: boolean
  look: Look
}

const SQUARES = Array.from({ length: 100 }, (_, i) => i + 1)
const CELL = cellSize()
const DARK_SQUARES = SQUARES.filter((n) => {
  const at = squareOrigin(n)
  return (Math.round(at.x / CELL) + Math.round(at.y / CELL)) % 2 === 1
})
  .map((n) => {
    const at = squareOrigin(n)
    return `M${at.x} ${at.y}h${CELL}v${CELL}h-${CELL}z`
  })
  .join("")

/** Everything that never moves, so a moving piece does not redraw it. */
const Ground = memo(function Ground({ cats }: { cats: boolean }) {
  const goal = squareOrigin(100)
  const snakes = LINKS.filter((link) => link.kind === "snake")
  return (
    <>
      <rect x="18" y="18" width="960" height="960" rx="14" fill="var(--b1)" />
      <path d={DARK_SQUARES} fill="var(--b2)" />
      <rect x={goal.x} y={goal.y} width={CELL} height={CELL} fill="var(--b-goal)" />
      {LINKS.filter((link) => link.kind === "ladder").map((link) => {
        if (cats) return <CatTree key={link.start} link={link} />
        const draw = ladderDraw(link)
        const line = (part: { x1: number; y1: number; x2: number; y2: number }) => `M${part.x1} ${part.y1}L${part.x2} ${part.y2}`
        return (
          <g key={link.start} fill="none">
            <path d={draw.rungs.map(line).join("")} stroke="var(--rung)" strokeWidth="6" />
            <path d={draw.rails.map(line).join("")} stroke="var(--rail)" strokeWidth="8" strokeLinecap="round" />
          </g>
        )
      })}
      {cats ? <LongCats /> : snakes.map((link, index) => {
        const { d } = snakeCurve(link)
        const tone = index % 2 ? "b" : "a"
        return (
          <g key={link.start} fill="none" strokeLinecap="round">
            <path d={d} stroke={`var(--snake-${tone})`} strokeWidth="17" />
            <path d={d} stroke={`var(--snake-${tone}-lt)`} strokeWidth="5" strokeDasharray="1 15" />
          </g>
        )
      })}
      {/* Above the snakes, so no number is hidden. */}
      <g fontFamily="var(--font-sans)" fontSize="32" fontWeight="600" fill="var(--b-num)" stroke="var(--b1)" strokeWidth="5" strokeLinejoin="round" paintOrder="stroke">
        {SQUARES.map((n) => {
          const at = squareOrigin(n)
          return n === 100 ? (
            <text key={n} x={at.x + 7} y={at.y + 32} fill="var(--b-goal-ink)" stroke="none">
              {n}
            </text>
          ) : (
            <text key={n} x={at.x + 7} y={at.y + 32}>
              {n}
            </text>
          )
        })}
      </g>
      {cats ? <LongCatFaces /> : snakes.map((link, index) => {
        const { head, angle } = snakeCurve(link)
        return (
          <g key={link.start} transform={`translate(${head.x} ${head.y}) rotate(${angle})`}>
            <ellipse cx="-2" cy="0" rx="21" ry="15" fill={`var(--snake-${index % 2 ? "b" : "a"})`} />
            <circle cx="-8" cy="-7" r="3.6" fill="var(--snake-eye)" />
            <circle cx="-8" cy="7" r="3.6" fill="var(--snake-eye)" />
          </g>
        )
      })}
      <rect x="18" y="986" width="960" height="44" rx="14" fill="var(--b1)" />
      <text x="36" y="1017" fill="var(--b-num)" fontFamily="var(--font-sans)" fontSize="25" fontWeight="600">
        Start
      </text>
    </>
  )
})

export function Board({ players, active, mover, shake, champion = false, look }: Props) {
  // Whoever's turn it is goes on top, so a shared square never hides them.
  const order = players.map((_, index) => index).sort((a, b) => Number(a === active) - Number(b === active))
  return (
    <div className={shake ? "board-frame board-shake" : "board-frame"}>
      <svg viewBox="14 14 968 1020" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Snakes and ladders board, squares 1 to 100">
        <Ground cats={look === "ragdoll"} />
        {order.map((index) => {
          const player = players[index]!
          const moving = mover?.index === index
          const base =
            moving && mover ? mover.point : player.pos === 0 ? porchPoint(index, players.length) : squareCenter(player.pos)
          const crowd =
            !moving &&
            player.pos !== 0 &&
            players.filter((other, otherIndex) => other.pos === player.pos && mover?.index !== otherIndex).length > 1
          const point = crowd
            ? { x: base.x + SEAT_OFFSET[player.seat].x, y: base.y + SEAT_OFFSET[player.seat].y }
            : base
          const on = index === active
          const won = champion && on
          const porch = player.pos === 0 && !moving
          const radius = porch ? 18 : crowd ? 23 : 29
          const color = `var(--color-seat-${player.seat})`
          return (
            <g key={`${index}-${player.seat}`} className={won ? "winner-piece" : undefined}>
              {on && !won ? <circle className="piece-glow" cx={point.x} cy={point.y} r={radius + (porch ? 13 : 20)} fill={color} /> : null}
              {on ? <circle cx={point.x} cy={point.y} r={radius + 9} fill="none" stroke={color} strokeWidth="5" /> : null}
              {look === "ragdoll" ? (
                <path d={PIECE_EARS} transform={`translate(${point.x} ${point.y}) scale(${radius / 29})`} fill={color} stroke="var(--b1)" strokeWidth="5" strokeLinejoin="round" />
              ) : null}
              <circle cx={point.x} cy={point.y} r={radius} fill={color} stroke="var(--b1)" strokeWidth="5" />
              <text
                x={point.x}
                y={point.y + radius * 0.35}
                textAnchor="middle"
                fill={`var(--seat-ink-${player.seat}, var(--seat-ink))`}
                fontFamily="var(--font-sans)"
                fontSize={radius}
                fontWeight="700"
              >
                {player.name.trim().charAt(0).toUpperCase() || "?"}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

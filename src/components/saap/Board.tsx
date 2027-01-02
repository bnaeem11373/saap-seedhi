import { memo } from "react"
import type { Look } from "@/game/themes"
import { cellSize, ladderDraw, layoutOf, porchPoint, snakeCurve, squareCenter, squareOrigin, type Board as BoardPlan, type Layout, type Point, type Seat } from "@/game/rules"
import { IronGlow, IronHeads, IronSnakes, KEEP } from "./Castle"
import { CatTree, LongCatFaces, LongCats, PIECE_EARS } from "./Cats"
import { CoinArt } from "./Coin"
import type { Mover, Sent } from "./motion"

/** Where the pieces stand when a square is shared, by their place in the game. */
const SHARED: Point[] = [
  { x: -17, y: -15 },
  { x: 17, y: -15 },
  { x: -17, y: 15 },
  { x: 17, y: 15 },
  { x: 0, y: -19 },
  { x: 0, y: 19 },
]

export type BoardPlayer = {
  name: string
  seat: Seat
  pos: number
  piece?: string
}

type Props = {
  players: BoardPlayer[]
  active: number
  movers: Mover[]
  sent: Sent | null
  /** Without one it is the classic board. */
  plan?: BoardPlan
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

/** Land on one of these to get a card. */
const STAR = "M0-28 7.600-9.500 27-8.500 12 4 17 23 0 12.500-17 23-12 4-27-8.500-7.600-9.500z"

/** The edge of the board and of the strip where everyone starts. */
const FRAME = "M19.500 19.500h957v957h-957zM19.500 987.500h957v41h-957z"

/** Everything that never moves, so a moving piece does not redraw it. */
const Ground = memo(function Ground({ look, layout }: { look: Look; layout: Layout }) {
  const cats = look === "ragdoll"
  const iron = look === "doomsday"
  const { links, stars } = layout
  const goal = squareOrigin(100)
  const snakes = links.filter((link) => link.kind === "snake")
  return (
    <>
      {iron ? [8, 14, 20, 27, 35, 44].map((width) => <path key={width} d={FRAME} fill="none" stroke="var(--board-glow)" strokeWidth={width} strokeOpacity="0.028" strokeLinejoin="round" />) : null}
      <rect x="18" y="18" width="960" height="960" rx="14" fill="var(--b1)" />
      <path d={DARK_SQUARES} fill="var(--b2)" />
      {iron ? <IronGlow /> : null}
      <rect x={goal.x} y={goal.y} width={CELL} height={CELL} fill="var(--b-goal)" />
      {iron ? <path d={KEEP} transform={`translate(${goal.x + 21} ${goal.y + 20}) scale(0.9)`} fill="var(--b-goal-ink)" opacity="0.8" /> : null}
      {stars.map((n) => {
        const at = squareOrigin(n)
        return (
          <g key={n} transform={`translate(${at.x} ${at.y})`}>
            <rect x="3" y="3" width={CELL - 6} height={CELL - 6} rx="10" fill="var(--star-bg)" />
            <path d={STAR} transform={`translate(${CELL / 2 + 8} ${CELL / 2 + 9})`} fill="var(--star)" stroke="var(--star-edge)" strokeWidth="3.500" strokeLinejoin="round" />
          </g>
        )
      })}
      {links.filter((link) => link.kind === "ladder").map((link) => {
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
      {cats ? <LongCats links={links} /> : iron ? <IronSnakes links={links} /> : snakes.map((link, index) => {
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
      {cats ? <LongCatFaces links={links} /> : iron ? <IronHeads links={links} /> : snakes.map((link, index) => {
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
      {iron ? <path d={FRAME} fill="none" stroke="var(--rail)" strokeWidth="3" strokeLinejoin="round" /> : null}
      <text x="36" y="1017" fill="var(--b-num)" fontFamily="var(--font-sans)" fontSize="25" fontWeight="600">
        Start
      </text>
    </>
  )
})

export function Board({ players, active, movers, sent, plan, shake, champion = false, look }: Props) {
  // Whoever's turn it is goes on top, so a shared square never hides them.
  const order = players.map((_, index) => index).sort((a, b) => Number(a === active) - Number(b === active))
  const going = (index: number) => movers.find((mover) => mover.index === index)
  return (
    <div className={shake ? "board-frame board-shake" : "board-frame"}>
      <svg viewBox="14 14 968 1020" preserveAspectRatio="xMidYMid meet" role="img" aria-label="Snakes and ladders board, squares 1 to 100">
        <Ground look={look} layout={layoutOf(plan)} />
        {sent && sent.shown > 0 ? <SentSnake {...sent} /> : null}
        {order.map((index) => {
          const player = players[index]!
          const mover = going(index)
          const base = mover ? mover.point : player.pos === 0 ? porchPoint(index, players.length) : squareCenter(player.pos)
          const crowd = !mover && player.pos !== 0 && players.filter((other, at) => other.pos === player.pos && !going(at)).length > 1
          const shift = SHARED[index % SHARED.length]!
          const point = crowd ? { x: base.x + shift.x, y: base.y + shift.y } : base
          const on = index === active
          const won = champion && on
          const porch = player.pos === 0 && !mover
          const radius = porch ? 18 : crowd ? 23 : 29
          const color = `var(--color-seat-${player.seat})`
          return (
            <g key={`${index}-${player.seat}`} className={won ? "winner-piece" : undefined}>
              {on && !won ? <circle className="piece-glow" cx={point.x} cy={point.y} r={radius + (porch ? 13 : 20)} fill={color} /> : null}
              {on ? <circle cx={point.x} cy={point.y} r={radius + 9} fill="none" stroke={color} strokeWidth="5" /> : null}
              <g transform={`translate(${point.x} ${point.y}) scale(${radius / 29})`}>
                {look === "ragdoll" ? <path d={PIECE_EARS} fill={color} stroke="var(--b1)" strokeWidth="5" strokeLinejoin="round" /> : null}
                <CoinArt seat={player.seat} name={player.name} piece={player.piece} />
              </g>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

/** Comes out of the square where its victim stands and grows to where it lets go. */
function SentSnake({ link, shown }: Sent) {
  const { d, head, angle } = snakeCurve(link)
  return (
    <g fill="none" strokeLinecap="round">
      <path d={d} pathLength="1" stroke="var(--b1)" strokeWidth="27" strokeDasharray={`${shown} 2`} />
      <path d={d} pathLength="1" stroke="var(--sent)" strokeWidth="19" strokeDasharray={`${shown} 2`} />
      <g transform={`translate(${head.x} ${head.y}) rotate(${angle}) scale(${0.5 + shown * 0.9})`}>
        <ellipse cx="-2" cy="0" rx="21" ry="15" fill="var(--sent)" stroke="var(--b1)" strokeWidth="3" />
        <circle cx="-8" cy="-7" r="3.600" fill="var(--b1)" />
        <circle cx="-8" cy="7" r="3.600" fill="var(--b1)" />
      </g>
    </g>
  )
}

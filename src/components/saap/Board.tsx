import {
  LINKS,
  LINK_AT,
  VIEW,
  cellSize,
  ladderDraw,
  linkCurve,
  porchPoint,
  squareCenter,
  squareOrigin,
  type Point,
  type Seat,
} from "@/game/rules"

const SEAT_FILL: Record<Seat, string> = {
  gold: "var(--color-gold)",
  jade: "var(--color-jade)",
  coral: "var(--color-coral)",
  ivory: "var(--color-parchment)",
}

const SEAT_OFFSET: Record<Seat, Point> = {
  gold: { x: -15, y: -13 },
  jade: { x: 15, y: -13 },
  coral: { x: -15, y: 14 },
  ivory: { x: 15, y: 14 },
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
}

export function Board({ players, active, mover, shake }: Props) {
  const snakes = LINKS.filter((link) => link.kind === "snake")
  const ladders = LINKS.filter((link) => link.kind === "ladder")
  const cell = cellSize()

  return (
    <div className={shake ? "board-frame board-shake" : "board-frame"}>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label="Snakes and ladders board, squares 1 to 100">
        <rect x="12" y="12" width="976" height="976" rx="28" fill="var(--color-ink)" />
        <rect
          x="20"
          y="20"
          width="960"
          height="960"
          rx="22"
          fill="none"
          stroke="var(--color-gold)"
          strokeWidth="7"
        />
        {Array.from({ length: 100 }, (_, i) => {
          const n = i + 1
          const origin = squareOrigin(n)
          const link = LINK_AT.get(n)
          const wash =
            n === 100
              ? "color-mix(in srgb, var(--color-gold) 48%, var(--color-parchment))"
              : link?.kind === "snake"
                ? "color-mix(in srgb, var(--color-coral) 28%, var(--color-parchment))"
                : link?.kind === "ladder"
                  ? "color-mix(in srgb, var(--color-jade) 24%, var(--color-parchment))"
                  : n % 2 === 0
                    ? "var(--color-parchment)"
                    : "color-mix(in srgb, var(--color-ink) 10%, var(--color-parchment))"
          return (
            <g key={n}>
              <rect x={origin.x + 1.5} y={origin.y + 1.5} width={cell - 3} height={cell - 3} rx="8" fill={wash} />
              <text
                x={origin.x + 8}
                y={origin.y + 20}
                fill="var(--color-ink)"
                opacity={n === 100 ? 0.9 : 0.62}
                fontFamily="var(--font-sans)"
                fontSize={n === 100 ? 18 : 15}
                fontWeight={650}
              >
                {n}
              </text>
            </g>
          )
        })}
        {ladders.map((link) => {
          const draw = ladderDraw(link)
          return (
            <g key={`l-${link.start}`}>
              {draw.rails.map((rail, index) => (
                <line
                  key={index}
                  x1={rail.x1}
                  y1={rail.y1}
                  x2={rail.x2}
                  y2={rail.y2}
                  stroke="var(--color-jade)"
                  strokeWidth="7"
                  strokeLinecap="round"
                />
              ))}
              {draw.rungs.map((rung, index) => (
                <line
                  key={index}
                  x1={rung.x1}
                  y1={rung.y1}
                  x2={rung.x2}
                  y2={rung.y2}
                  stroke="var(--color-gold)"
                  strokeWidth="4"
                  strokeLinecap="round"
                />
              ))}
            </g>
          )
        })}
        {snakes.map((link) => {
          const curve = linkCurve(link)
          const tx = curve.c1.x - curve.head.x
          const ty = curve.c1.y - curve.head.y
          const len = Math.hypot(tx, ty) || 1
          const ux = tx / len
          const uy = ty / len
          const ex = -uy
          const ey = ux
          const bx = curve.head.x + ux * 7
          const by = curve.head.y + uy * 7
          return (
            <g key={`s-${link.start}`}>
              <path d={curve.d} fill="none" stroke="color-mix(in srgb, var(--color-ink) 40%, var(--color-coral))" strokeWidth="22" strokeLinecap="round" />
              <path d={curve.d} fill="none" stroke="var(--color-coral)" strokeWidth="14" strokeLinecap="round" />
              <path
                d={curve.d}
                fill="none"
                stroke="color-mix(in srgb, var(--color-parchment) 70%, var(--color-coral))"
                strokeWidth="3"
                strokeLinecap="round"
                opacity="0.85"
              />
              <circle cx={curve.head.x} cy={curve.head.y} r="18" fill="var(--color-coral)" stroke="var(--color-ink)" strokeWidth="2" />
              <circle cx={bx + ex * 5.5} cy={by + ey * 5.5} r="3.2" fill="var(--color-parchment)" />
              <circle cx={bx - ex * 5.5} cy={by - ey * 5.5} r="3.2" fill="var(--color-parchment)" />
              <circle cx={bx + ex * 5.5 + ux} cy={by + ey * 5.5 + uy} r="1.4" fill="var(--color-ink)" />
              <circle cx={bx - ex * 5.5 + ux} cy={by - ey * 5.5 + uy} r="1.4" fill="var(--color-ink)" />
              <circle cx={curve.tail.x} cy={curve.tail.y} r="7" fill="var(--color-coral)" />
            </g>
          )
        })}
        <text x="48" y="1036" fill="var(--color-gold)" fontFamily="var(--font-sans)" fontSize="18" fontWeight="600">
          Start
        </text>
        {players.map((player, index) => {
          const moving = mover?.index === index
          const base =
            moving && mover
              ? mover.point
              : player.pos === 0
                ? porchPoint(index, players.length)
                : squareCenter(player.pos)
          const crowd =
            !moving &&
            player.pos !== 0 &&
            players.filter((other, otherIndex) => other.pos === player.pos && mover?.index !== otherIndex).length > 1
          const point = crowd
            ? { x: base.x + SEAT_OFFSET[player.seat].x, y: base.y + SEAT_OFFSET[player.seat].y }
            : base
          const glyph = player.name.trim().charAt(0).toUpperCase() || "?"
          const inkGlyph = player.seat === "gold" || player.seat === "ivory"
          const ring = player.seat === "gold" ? "var(--color-ink)" : "var(--color-gold)"
          return (
            <g key={`${player.seat}-${index}`}>
              {index === active ? (
                <circle cx={point.x} cy={point.y} r={crowd ? 20 : 24} fill="none" stroke={ring} strokeWidth="3" />
              ) : null}
              <circle
                cx={point.x}
                cy={point.y}
                r={crowd ? 14 : 16}
                fill={SEAT_FILL[player.seat]}
                stroke="var(--color-ink)"
                strokeWidth="2.5"
              />
              <text
                x={point.x}
                y={point.y + 5}
                textAnchor="middle"
                fill={inkGlyph ? "var(--color-ink)" : "var(--color-parchment)"}
                fontFamily="var(--font-sans)"
                fontSize="15"
                fontWeight="650"
              >
                {glyph}
              </text>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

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
  gold: "var(--color-primary)",
  jade: "var(--color-fg)",
  coral: "var(--color-danger)",
  ivory: "var(--color-good)",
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

function chevron(n: number, origin: Point, cell: number) {
  if (n === 100) return null
  const row = Math.floor((n - 1) / 10)
  const along = (n - 1) % 10
  const up = along === 9
  const dx = up ? 0 : row % 2 === 0 ? 1 : -1
  const dy = up ? -1 : 0
  const px = -dy
  const py = dx
  const cx = origin.x + cell / 2
  const cy = origin.y + cell - 16
  const tipx = cx + dx * 5
  const tipy = cy + dy * 5
  const bx = cx - dx * 4
  const by = cy - dy * 4
  return `M ${bx + px * 4} ${by + py * 4} L ${tipx} ${tipy} L ${bx - px * 4} ${by - py * 4}`
}

export function Board({ players, active, mover, shake }: Props) {
  const snakes = LINKS.filter((link) => link.kind === "snake")
  const ladders = LINKS.filter((link) => link.kind === "ladder")
  const cell = cellSize()

  return (
    <div className={shake ? "board-frame board-shake" : "board-frame"}>
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} role="img" aria-label="Snakes and ladders board, squares 1 to 100">
        <defs>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor="#03080f" floodOpacity="0.65" />
          </filter>
        </defs>
        <rect x="10" y="10" width="980" height="980" rx="34" fill="var(--color-bg-dim)" />
        <rect x="18" y="18" width="964" height="964" rx="28" fill="none" stroke="var(--color-line)" strokeWidth="3" />
        <rect x="26" y="26" width="948" height="948" rx="22" fill="none" stroke="var(--color-primary)" strokeWidth="1.25" opacity="0.55" />
        {Array.from({ length: 100 }, (_, i) => {
          const n = i + 1
          const origin = squareOrigin(n)
          const link = LINK_AT.get(n)
          const row = Math.floor((n - 1) / 10)
          const light = (row + (n % 2)) % 2 === 0
          const fill =
            n === 100
              ? "color-mix(in srgb, var(--color-primary) 34%, var(--color-surface))"
              : link?.kind === "snake"
                ? "color-mix(in srgb, var(--color-danger) 16%, var(--color-bg))"
                : link?.kind === "ladder"
                  ? "color-mix(in srgb, var(--color-primary) 16%, var(--color-bg))"
                  : light
                    ? "var(--color-surface)"
                    : "color-mix(in srgb, var(--color-bg) 72%, var(--color-surface))"
          return (
            <rect
              key={n}
              x={origin.x + 3}
              y={origin.y + 3}
              width={cell - 6}
              height={cell - 6}
              rx="10"
              fill={fill}
              stroke={n === 100 ? "var(--color-primary)" : "var(--color-line)"}
              strokeWidth={n === 100 ? 1.6 : 1}
            />
          )
        })}
        {ladders.map((link) => {
          const draw = ladderDraw(link)
          const top = squareCenter(link.end)
          const foot = squareCenter(link.start)
          return (
            <g key={`l-${link.start}`} filter="url(#soft)">
              {draw.rails.map((rail, index) => (
                <line
                  key={index}
                  x1={rail.x1}
                  y1={rail.y1}
                  x2={rail.x2}
                  y2={rail.y2}
                  stroke="var(--color-primary)"
                  strokeWidth="4.5"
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
                  stroke="var(--color-fg)"
                  strokeWidth="2.4"
                  strokeLinecap="round"
                  opacity="0.9"
                />
              ))}
              <circle cx={foot.x} cy={foot.y} r="5" fill="var(--color-primary)" />
              <circle cx={top.x} cy={top.y} r="5" fill="var(--color-fg)" stroke="var(--color-primary)" strokeWidth="2" />
            </g>
          )
        })}
        {snakes.map((link) => {
          const curve = linkCurve(link)
          const tx = curve.c1.x - curve.head.x
          const ty = curve.c1.y - curve.head.y
          const len = Math.hypot(tx, ty) || 1
          const angle = Math.round(((Math.atan2(ty, tx) * 180) / Math.PI) * 100) / 100
          return (
            <g key={`s-${link.start}`} filter="url(#soft)">
              <path d={curve.d} fill="none" stroke="color-mix(in srgb, var(--color-bg) 55%, var(--color-danger))" strokeWidth="11" strokeLinecap="round" />
              <path d={curve.d} fill="none" stroke="var(--color-danger)" strokeWidth="7" strokeLinecap="round" />
              <path
                d={curve.d}
                fill="none"
                stroke="color-mix(in srgb, var(--color-fg) 72%, var(--color-danger))"
                strokeWidth="1.6"
                strokeLinecap="round"
                strokeDasharray="2 9"
              />
              <g transform={`translate(${curve.head.x} ${curve.head.y}) rotate(${angle})`}>
                <ellipse cx="8" cy="0" rx="14" ry="9" fill="var(--color-danger)" />
                <ellipse cx="8" cy="0" rx="8" ry="4.2" fill="color-mix(in srgb, var(--color-fg) 28%, var(--color-danger))" />
                <circle cx="14" cy="-3.3" r="2.1" fill="var(--color-fg)" />
                <circle cx="14" cy="3.3" r="2.1" fill="var(--color-fg)" />
                <circle cx="14.8" cy="-3.3" r="0.9" fill="var(--color-bg)" />
                <circle cx="14.8" cy="3.3" r="0.9" fill="var(--color-bg)" />
              </g>
              <circle cx={curve.tail.x} cy={curve.tail.y} r="4.5" fill="var(--color-danger)" />
            </g>
          )
        })}
        {Array.from({ length: 100 }, (_, i) => {
          const n = i + 1
          const origin = squareOrigin(n)
          const link = LINK_AT.get(n)
          const mark = chevron(n, origin, cell)
          return (
            <g key={`n-${n}`}>
              <text
                x={origin.x + 9}
                y={origin.y + 20}
                fill={n === 100 ? "var(--color-fg)" : "var(--color-muted)"}
                fontFamily="var(--font-sans)"
                fontSize={n === 100 ? 18 : 14}
                fontWeight={650}
              >
                {n}
              </text>
              {mark && !link ? (
                <path d={mark} fill="none" stroke="var(--color-line)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              ) : null}
            </g>
          )
        })}
        <rect x="36" y="1004" width="928" height="72" rx="18" fill="var(--color-surface)" stroke="var(--color-line)" />
        <text
          x="56"
          y="1048"
          fill="var(--color-muted)"
          fontFamily="var(--font-sans)"
          fontSize="15"
          fontWeight="650"
          letterSpacing="3"
        >
          START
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
          const ring = player.seat === "gold" ? "var(--color-fg)" : "var(--color-primary)"
          return (
            <g key={`${player.seat}-${index}`} filter="url(#soft)">
              {index === active ? (
                <circle cx={point.x} cy={point.y} r={crowd ? 20 : 24} fill="none" stroke={ring} strokeWidth="2.5" />
              ) : null}
              <circle
                cx={point.x}
                cy={point.y}
                r={crowd ? 14 : 16}
                fill={SEAT_FILL[player.seat]}
                stroke="var(--color-bg)"
                strokeWidth="2.5"
              />
              <text
                x={point.x}
                y={point.y + 5}
                textAnchor="middle"
                fill="var(--color-bg)"
                fontFamily="var(--font-sans)"
                fontSize="15"
                fontWeight="700"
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

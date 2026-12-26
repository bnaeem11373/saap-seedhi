import type { CSSProperties } from "react"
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
import { themeStyle, type ThemeId } from "@/game/themes"

const SEAT_FILL: Record<Seat, string> = {
  gold: "var(--color-seat-gold)",
  jade: "var(--color-seat-jade)",
  coral: "var(--color-seat-coral)",
  ivory: "var(--color-seat-ivory)",
  violet: "var(--color-seat-violet)",
  amber: "var(--color-seat-amber)",
}

const SEAT_OFFSET: Record<Seat, Point> = {
  gold: { x: -16, y: -14 },
  jade: { x: 16, y: -14 },
  coral: { x: -16, y: 14 },
  ivory: { x: 16, y: 14 },
  violet: { x: 0, y: -18 },
  amber: { x: 0, y: 18 },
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
  theme?: ThemeId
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

export function Board({ players, active, mover, shake, champion = false, theme = "night" }: Props) {
  const snakes = LINKS.filter((link) => link.kind === "snake")
  const ladders = LINKS.filter((link) => link.kind === "ladder")
  const cell = cellSize()

  return (
    <div
      className={shake ? "board-frame board-shake" : "board-frame"}
      data-theme={theme}
      style={themeStyle(theme) as CSSProperties | undefined}
    >
      <svg viewBox={`0 0 ${VIEW.w} ${VIEW.h}`} preserveAspectRatio="xMidYMid meet" role="img" aria-label="Snakes and ladders board, squares 1 to 100">
        <defs>
          <filter id="soft" x="-20%" y="-20%" width="140%" height="140%">
            <feDropShadow dx="0" dy="1" stdDeviation="1.2" floodColor="#03080f" floodOpacity="0.65" />
          </filter>
        </defs>
        <rect x="8" y="8" width="984" height="968" rx="34" fill="var(--color-bg-dim)" />
        <rect x="16" y="16" width="968" height="952" rx="28" fill="none" stroke="var(--color-line)" strokeWidth="3" />
        <rect x="24" y="24" width="952" height="936" rx="22" fill="none" stroke="var(--color-primary)" strokeWidth="1.25" opacity="0.55" />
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
                y={origin.y + 27}
                fill={n === 100 ? "var(--color-fg)" : "var(--color-muted)"}
                fontFamily="var(--font-sans)"
                fontSize={n === 100 ? 26 : 21}
                fontWeight={700}
              >
                {n}
              </text>
              {mark && !link ? (
                <path d={mark} fill="none" stroke="var(--color-line)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
              ) : null}
            </g>
          )
        })}
        <rect x="28" y="984" width="944" height="44" rx="14" fill="var(--color-surface)" stroke="var(--color-line)" />
        <text
          x="46"
          y="1012"
          fill="var(--color-muted)"
          fontFamily="var(--font-sans)"
          fontSize="14"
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
          const won = champion && index === active
          const on = index === active
          const cell = cellSize()
          const home = player.pos > 0 && !moving ? squareOrigin(player.pos) : null
          return (
            <g key={`${index}-${player.seat}`} className={won ? "winner-piece" : undefined}>
              {home ? (
                <rect
                  x={home.x + 5}
                  y={home.y + 5}
                  width={cell - 10}
                  height={cell - 10}
                  rx="12"
                  fill={SEAT_FILL[player.seat]}
                  opacity={on ? 0.42 : 0.28}
                />
              ) : null}
              <g filter="url(#soft)">
                <circle cx={point.x} cy={point.y} r={won ? 34 : on ? 28 : 24} fill={SEAT_FILL[player.seat]} opacity={on ? 0.35 : 0.22} />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={won ? 26 : on ? 22 : 18}
                  fill="none"
                  stroke={SEAT_FILL[player.seat]}
                  strokeWidth={on ? 4 : 3}
                />
                <circle
                  cx={point.x}
                  cy={point.y}
                  r={won ? 20 : on ? 16 : 14}
                  fill={SEAT_FILL[player.seat]}
                  stroke="var(--color-bg)"
                  strokeWidth="2.5"
                />
                <text
                  x={point.x}
                  y={point.y + (won ? 6 : 5)}
                  textAnchor="middle"
                  fill="var(--color-bg)"
                  fontFamily="var(--font-sans)"
                  fontSize={won ? 16 : 14}
                  fontWeight="700"
                >
                  {glyph}
                </text>
              </g>
            </g>
          )
        })}
      </svg>
    </div>
  )
}

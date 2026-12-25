export type Seat = "gold" | "jade" | "coral" | "ivory"
export type LinkKind = "snake" | "ladder"

export type Point = { x: number; y: number }

export type Link = {
  start: number
  end: number
  kind: LinkKind
  bow: number
}

export const SEATS: Seat[] = ["gold", "jade", "coral", "ivory"]

/** Classic commercial board: trigger square → where you end. */
export const LINKS: Link[] = [
  { start: 1, end: 38, kind: "ladder", bow: 0 },
  { start: 4, end: 14, kind: "ladder", bow: 0 },
  { start: 9, end: 31, kind: "ladder", bow: 0 },
  { start: 21, end: 42, kind: "ladder", bow: 0 },
  { start: 28, end: 84, kind: "ladder", bow: 0 },
  { start: 36, end: 44, kind: "ladder", bow: 0 },
  { start: 51, end: 67, kind: "ladder", bow: 0 },
  { start: 71, end: 91, kind: "ladder", bow: 0 },
  { start: 80, end: 100, kind: "ladder", bow: 0 },
  { start: 16, end: 6, kind: "snake", bow: 22 },
  { start: 47, end: 26, kind: "snake", bow: -42 },
  { start: 49, end: 11, kind: "snake", bow: 48 },
  { start: 56, end: 53, kind: "snake", bow: -18 },
  { start: 62, end: 19, kind: "snake", bow: 46 },
  { start: 64, end: 60, kind: "snake", bow: 18 },
  { start: 87, end: 24, kind: "snake", bow: -52 },
  { start: 93, end: 73, kind: "snake", bow: 32 },
  { start: 95, end: 75, kind: "snake", bow: -40 },
  { start: 98, end: 78, kind: "snake", bow: 36 },
]

export const LINK_AT = new Map(LINKS.map((link) => [link.start, link]))

export const VIEW = { w: 1000, h: 1040 }
const GRID = { x: 28, y: 28, size: 940 }
const CELL = GRID.size / 10

export function squareCenter(n: number): Point {
  const row = Math.floor((n - 1) / 10)
  const along = (n - 1) % 10
  const col = row % 2 === 0 ? along : 9 - along
  return {
    x: GRID.x + col * CELL + CELL / 2,
    y: GRID.y + (9 - row) * CELL + CELL / 2,
  }
}

export function squareOrigin(n: number): Point {
  const c = squareCenter(n)
  return { x: c.x - CELL / 2, y: c.y - CELL / 2 }
}

export function porchPoint(index: number, count: number): Point {
  const span = Math.max(1, count - 1)
  const left = 500 - Math.min(320, 90 * span)
  const step = count === 1 ? 0 : (Math.min(640, 180 * span)) / span
  return { x: left + step * index, y: 1006 }
}

export type Curve = { head: Point; tail: Point; c1: Point; c2: Point; d: string }

function round(n: number) {
  return Math.round(n * 10) / 10
}

function clampPoint(p: Point): Point {
  return {
    x: Math.min(978, Math.max(22, p.x)),
    y: Math.min(978, Math.max(22, p.y)),
  }
}

export function linkCurve(link: Link): Curve {
  const head = squareCenter(link.start)
  const tail = squareCenter(link.end)
  const dx = tail.x - head.x
  const dy = tail.y - head.y
  const len = Math.hypot(dx, dy) || 1
  const px = -dy / len
  const py = dx / len
  const bow = Math.min(Math.abs(link.bow), len * 0.42) * Math.sign(link.bow || 1)
  const c1 = clampPoint({
    x: head.x + dx * 0.34 + px * bow,
    y: head.y + dy * 0.34 + py * bow,
  })
  const c2 = clampPoint({
    x: head.x + dx * 0.68 - px * bow * 0.4,
    y: head.y + dy * 0.68 - py * bow * 0.4,
  })
  const d = `M ${round(head.x)} ${round(head.y)} C ${round(c1.x)} ${round(c1.y)}, ${round(c2.x)} ${round(c2.y)}, ${round(tail.x)} ${round(tail.y)}`
  return { head, tail, c1, c2, d }
}

export function cubicAt(curve: Curve, t: number): Point {
  const u = 1 - t
  const uu = u * u
  const tt = t * t
  return {
    x: uu * u * curve.head.x + 3 * uu * t * curve.c1.x + 3 * u * tt * curve.c2.x + tt * t * curve.tail.x,
    y: uu * u * curve.head.y + 3 * uu * t * curve.c1.y + 3 * u * tt * curve.c2.y + tt * t * curve.tail.y,
  }
}

export function smoothstep(t: number) {
  const x = Math.min(1, Math.max(0, t))
  return x * x * (3 - 2 * x)
}

export type LadderDraw = {
  rails: [{ x1: number; y1: number; x2: number; y2: number }, { x1: number; y1: number; x2: number; y2: number }]
  rungs: { x1: number; y1: number; x2: number; y2: number }[]
}

export function ladderDraw(link: Link): LadderDraw {
  const a = squareCenter(link.start)
  const b = squareCenter(link.end)
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len = Math.hypot(dx, dy) || 1
  const px = (-dy / len) * 13
  const py = (dx / len) * 13
  const rails: LadderDraw["rails"] = [
    { x1: a.x + px, y1: a.y + py, x2: b.x + px, y2: b.y + py },
    { x1: a.x - px, y1: a.y - py, x2: b.x - px, y2: b.y - py },
  ]
  const rungs: LadderDraw["rungs"] = []
  const steps = Math.max(2, Math.round(len / 36))
  for (let i = 1; i < steps; i++) {
    const t = i / steps
    const x = a.x + dx * t
    const y = a.y + dy * t
    rungs.push({ x1: x + px, y1: y + py, x2: x - px, y2: y - py })
  }
  return { rails, rungs }
}

export function cellSize() {
  return CELL
}

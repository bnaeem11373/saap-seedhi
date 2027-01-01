export type Seat = "gold" | "jade" | "coral" | "ivory" | "violet" | "amber"
export type LinkKind = "snake" | "ladder"

export type Point = { x: number; y: number }

export type Link = {
  start: number
  end: number
  kind: LinkKind
  bow: number
}

export const SEATS: Seat[] = ["gold", "jade", "coral", "ivory", "violet", "amber"]

/** Spread out so neighboring squares are not also snakes or ladders. 98 still drops to 77. */
export const LINKS: Link[] = [
  { start: 3, end: 38, kind: "ladder", bow: 0 },
  { start: 12, end: 31, kind: "ladder", bow: 0 },
  { start: 23, end: 51, kind: "ladder", bow: 0 },
  { start: 36, end: 64, kind: "ladder", bow: 0 },
  { start: 49, end: 72, kind: "ladder", bow: 0 },
  { start: 62, end: 85, kind: "ladder", bow: 0 },
  { start: 75, end: 93, kind: "ladder", bow: 0 },
  { start: 29, end: 7, kind: "snake", bow: 26 },
  { start: 42, end: 16, kind: "snake", bow: -34 },
  { start: 55, end: 33, kind: "snake", bow: 30 },
  { start: 68, end: 46, kind: "snake", bow: -38 },
  { start: 81, end: 58, kind: "snake", bow: 28 },
  { start: 90, end: 70, kind: "snake", bow: -24 },
  { start: 98, end: 77, kind: "snake", bow: 36 },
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
  const left = 130
  const right = 930
  const step = count <= 1 ? 0 : (right - left) / Math.max(1, count - 1)
  return { x: left + step * index, y: 1006 }
}

export type SnakeCurve = { head: Point; tail: Point; d: string; angle: number; at: (t: number) => Point }

function round(n: number) {
  return Math.round(n * 10) / 10
}

function clampPoint(p: Point): Point {
  return {
    x: Math.min(964, Math.max(32, p.x)),
    y: Math.min(964, Math.max(32, p.y)),
  }
}

function cubic(a: Point, b: Point, c: Point, d: Point, t: number): Point {
  const u = 1 - t
  const mix = (k: "x" | "y") => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]
  return { x: mix("x"), y: mix("y") }
}

/** An S-shaped body. The same curve draws the snake and carries a piece down it. */
export function snakeCurve(link: Link): SnakeCurve {
  const head = squareCenter(link.start)
  const tail = squareCenter(link.end)
  const dx = tail.x - head.x
  const dy = tail.y - head.y
  const len = Math.hypot(dx, dy) || 1
  const bow = link.bow * 1.5
  const off = (t: number, side: number) =>
    clampPoint({ x: head.x + dx * t - (dy / len) * bow * side, y: head.y + dy * t + (dx / len) * bow * side })
  const middle = off(0.5, 0)
  const c1 = off(0.18, 1.1)
  const c2 = off(0.36, 1.1)
  const c3 = { x: 2 * middle.x - c2.x, y: 2 * middle.y - c2.y }
  const c4 = off(0.84, -0.9)
  const at2 = (p: Point) => `${round(p.x)} ${round(p.y)}`
  return {
    head,
    tail,
    d: `M ${at2(head)} C ${at2(c1)}, ${at2(c2)}, ${at2(middle)} C ${at2(c3)}, ${at2(c4)}, ${at2(tail)}`,
    angle: round((Math.atan2(c1.y - head.y, c1.x - head.x) * 180) / Math.PI),
    at: (t) => (t < 0.5 ? cubic(head, c1, c2, middle, t * 2) : cubic(middle, c3, c4, tail, t * 2 - 1)),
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
  const px = (-dy / len) * 15
  const py = (dx / len) * 15
  const rails: LadderDraw["rails"] = [
    { x1: a.x + px, y1: a.y + py, x2: b.x + px, y2: b.y + py },
    { x1: a.x - px, y1: a.y - py, x2: b.x - px, y2: b.y - py },
  ]
  const rungs: LadderDraw["rungs"] = []
  const steps = Math.max(2, Math.round(len / 42))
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

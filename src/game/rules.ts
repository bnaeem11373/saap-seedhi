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

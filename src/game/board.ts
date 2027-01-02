import { fairInt } from "./die.ts"
import { squareCenter, snakeCurve, type Board, type Link, type Point } from "./rules.ts"

/** The same seed always gives the same numbers, on every phone. */
/** A number for a new game, from which its board and its cards follow. */
export const newSeed = () => fairInt(0x7fffffff) + 1

export function random(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

/** How many rows each one spans, longest first, and for a snake whether its head must be in the top row. */
const PLAN: { kind: Link["kind"]; rows: number; top?: boolean }[] = [
  { kind: "ladder", rows: 6 },
  { kind: "snake", rows: 5 },
  { kind: "snake", rows: 3, top: true },
  { kind: "ladder", rows: 4 },
  { kind: "snake", rows: 4 },
  { kind: "ladder", rows: 4 },
  { kind: "ladder", rows: 3 },
  { kind: "snake", rows: 3 },
  { kind: "snake", rows: 2, top: true },
  { kind: "ladder", rows: 2 },
  { kind: "ladder", rows: 2 },
  { kind: "snake", rows: 2 },
  { kind: "ladder", rows: 2 },
  { kind: "snake", rows: 1 },
  { kind: "ladder", rows: 1 },
  { kind: "snake", rows: 1 },
]

export const STARS = 10

/** Room between two of them, and between one and a square where another starts or ends. A square is 94 wide. */
const APART = 44
const CLEAR = 54
const TRIES = 130

type Placed = { link: Link; points: Point[] }

const squareAt = (row: number, col: number) => row * 10 + (row % 2 === 0 ? col : 9 - col) + 1
const gap = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y)

function bodyOf(link: Link): Point[] {
  const a = squareCenter(link.start)
  const b = squareCenter(link.end)
  const steps = Math.max(6, Math.round(gap(a, b) / 22))
  const at = link.kind === "snake" ? snakeCurve(link).at : (t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  return Array.from({ length: steps + 1 }, (_, i) => at(i / steps))
}

/** Nothing crosses, and nothing runs over a square where another one starts or ends. */
function fits(next: Placed, placed: Placed[]) {
  const ends = [squareCenter(next.link.start), squareCenter(next.link.end)]
  return placed.every(({ link, points }) => {
    const others = [squareCenter(link.start), squareCenter(link.end)]
    return (
      next.points.every((point) => others.every((end) => gap(point, end) >= CLEAR) && points.every((other) => gap(point, other) >= APART)) &&
      points.every((point) => ends.every((end) => gap(point, end) >= CLEAR))
    )
  })
}

function attempt(next: () => number): Placed[] | null {
  const int = (from: number, to: number) => from + Math.floor(next() * (to - from + 1))
  const placed: Placed[] = []
  const used = new Set([1, 100])
  for (const { kind, rows, top } of PLAN) {
    let found: Placed | null = null
    for (let i = 0; i < TRIES && !found; i++) {
      const low = top ? 9 - rows : int(0, 9 - rows)
      const col = int(0, 9)
      const reach = Math.min(4, rows + 1)
      const over = col + int(-reach, reach)
      if (over < 0 || over > 9) continue
      const bottom = squareAt(low, col)
      const upper = squareAt(low + rows, over)
      if (used.has(bottom) || used.has(upper)) continue
      // A ladder never ends right before the finish, and a snake's head always has a free square on both sides.
      if (kind === "ladder" && upper > 95) continue
      if (kind === "snake" && placed.some(({ link }) => link.kind === "snake" && Math.abs(link.start - upper) < 2)) continue
      const long = gap(squareCenter(bottom), squareCenter(upper))
      const bow = kind === "snake" ? Math.round(Math.min(28, 11 + long / 28)) * (next() < 0.5 ? -1 : 1) : 0
      const link: Link = kind === "snake" ? { start: upper, end: bottom, kind, bow } : { start: bottom, end: upper, kind, bow }
      const body = { link, points: bodyOf(link) }
      if (fits(body, placed)) found = body
    }
    if (!found) return null
    placed.push(found)
    used.add(found.link.start).add(found.link.end)
  }
  return placed
}

function starSquares(next: () => number, placed: Placed[]): number[] {
  const used = new Set(placed.flatMap(({ link }) => [link.start, link.end]))
  const free = Array.from({ length: 92 }, (_, i) => i + 4).filter((n) => !used.has(n))
  // The squares with the most room around them come first, so a star is rarely under a snake.
  const room = new Map(free.map((n) => [n, Math.min(...placed.flatMap(({ points }) => points.map((point) => gap(point, squareCenter(n)))))]))
  const order = free
    .map((n) => ({ n, score: Math.min(60, room.get(n)!) + next() * 12 }))
    .sort((a, b) => b.score - a.score)
  const stars: number[] = []
  // At most one in a row of ten first, then wherever there is still room.
  for (const most of [1, 2]) {
    for (const { n } of order) {
      if (stars.length >= STARS) break
      const row = Math.floor((n - 1) / 10)
      if (stars.includes(n) || stars.filter((star) => Math.floor((star - 1) / 10) === row).length >= most) continue
      if (stars.some((star) => Math.abs(star - n) < 3)) continue
      stars.push(n)
    }
  }
  return stars.sort((a, b) => a - b)
}

/** A new board. Eight ladders, eight snakes and ten card squares, never in the way of each other. */
export function makeBoard(seed: number): Board {
  const next = random(seed)
  let placed: Placed[] | null = null
  while (!placed) placed = attempt(next)
  return {
    links: placed.map(({ link }) => [link.start, link.end, link.bow] as [number, number, number]).sort((a, b) => a[0] - b[0]),
    stars: starSquares(next, placed),
  }
}

/** A board that came over the network. Anything odd in it is not used. */
export function readBoard(raw: unknown): Board | undefined {
  const { links, stars } = (raw ?? {}) as { links?: unknown; stars?: unknown }
  const square = (n: unknown): n is number => typeof n === "number" && Number.isInteger(n) && n >= 1 && n <= 100
  if (!Array.isArray(links) || !Array.isArray(stars) || links.length > 30 || stars.length > 30 || !stars.every(square)) return undefined
  const good = links.every(
    (link) => Array.isArray(link) && square(link[0]) && square(link[1]) && link[0] !== link[1] && typeof link[2] === "number" && Math.abs(link[2]) <= 60,
  )
  return good ? { links: links.map(([start, end, bow]) => [start, end, bow]), stars } : undefined
}

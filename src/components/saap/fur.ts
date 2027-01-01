import type { Point } from "@/game/rules"

/** A line to grow fur along. Distance 0 is the tail end, and the fur lies toward it. */
export type Track = { length: number; at: (distance: number) => Point & { angle: number } }

export function trackOf(points: Point[]): Track {
  const far = [0]
  for (let i = 1; i < points.length; i++) far.push(far[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.y - points[i - 1]!.y))
  const length = far[far.length - 1]!
  const spot = (distance: number): Point => {
    // Past either end it carries on straight.
    let i = 1
    while (i < far.length - 1 && far[i]! < distance) i++
    const a = points[i - 1]!
    const b = points[i]!
    const k = (distance - far[i - 1]!) / (far[i]! - far[i - 1]! || 1)
    return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
  }
  return {
    length,
    at: (distance) => {
      const a = spot(distance - 3)
      const b = spot(distance + 3)
      return { ...spot(distance), angle: Math.atan2(b.y - a.y, b.x - a.x) }
    },
  }
}

/** Reads a path made only of M, C and S. */
export function trackFrom(d: string, backwards = false): Track {
  const points: Point[] = []
  let from: Point = { x: 0, y: 0 }
  let pull: Point = from
  for (const [, command, rest] of d.matchAll(/([MCS])([^MCS]*)/g)) {
    const n = (rest!.match(/-?[\d.]+/g) ?? []).map(Number)
    if (command === "M") {
      from = pull = { x: n[0]!, y: n[1]! }
      points.push(from)
      continue
    }
    const size = command === "C" ? 6 : 4
    for (let i = 0; i < n.length; i += size) {
      const first = command === "C" ? { x: n[i]!, y: n[i + 1]! } : { x: 2 * from.x - pull.x, y: 2 * from.y - pull.y }
      const [x2, y2, x, y] = n.slice(i + size - 4, i + size) as [number, number, number, number]
      for (let step = 1; step <= 24; step++) {
        const t = step / 24
        const u = 1 - t
        points.push({
          x: u ** 3 * from.x + 3 * u * u * t * first.x + 3 * u * t * t * x2 + t ** 3 * x,
          y: u ** 3 * from.y + 3 * u * u * t * first.y + 3 * u * t * t * y2 + t ** 3 * y,
        })
      }
      pull = { x: x2, y: y2 }
      from = { x, y }
    }
  }
  return trackOf(backwards ? points.reverse() : points)
}

/** Always the same for the same tuft, so fur never shimmers while a cat grows. */
const uneven = (n: number) => {
  const wave = Math.sin(n * 127.1 + 31.7) * 43758.5
  return wave - Math.floor(wave)
}
const pair = (x: number, y: number) => `${x.toFixed(1)} ${y.toFixed(1)}`

type Coat = {
  from?: number
  to?: number
  /** Half the thickness. It may change from the tail end, 0, to the head end, 1. */
  half: number | ((part: number) => number)
  tuft: number
  step: number
}

/** The outline of a furry shape: overlapping tufts down both sides and around the end. */
export function fur(track: Track, { from = 0, to = track.length, half, tuft, step }: Coat): string {
  const wide = (distance: number) => (typeof half === "number" ? half : half(Math.min(1, Math.max(0, (distance - from) / (to - from || 1)))))
  const edge = (distance: number, side: number, out: number) => {
    const { x, y, angle } = track.at(distance)
    const off = side * (wide(distance) + out)
    return pair(x - Math.sin(angle) * off, y + Math.cos(angle) * off)
  }
  const count = Math.max(1, Math.round((to - from) / step))
  // Counted from the tail end, so a longer cat only gets more tufts at the head.
  const marks = Array.from({ length: count + 1 }, (_, i) => Math.min(to, from + i * step))
  const side = (way: number) => {
    const list: { root: string; bend: string; tip: string; under: string }[] = []
    for (let i = count; i > 0; i--) {
      const long = tuft * (0.7 + 0.5 * uneven(i * 2 + way))
      list.push({
        root: edge(marks[i]!, way, 0),
        bend: edge(marks[i]! - step * 0.5, way, long * 1.05),
        tip: edge(marks[i - 1]! - step * 0.22, way, long * 0.8),
        under: edge(marks[i - 1]! + step * 0.02, way, long * 0.4),
      })
    }
    return list
  }
  const left = side(1)
  const right = side(-1).reverse()
  let d = `M${left[0]!.root}`
  left.forEach((t, i) => (d += `Q${t.bend} ${t.tip}Q${t.under} ${left[i + 1]?.root ?? edge(from, 1, 0)}`))
  // Around the end.
  const end = track.at(from)
  const r = wide(from)
  const turns = Math.max(2, Math.round((r * Math.PI) / step))
  const around = (part: number, out: number) => {
    const angle = end.angle + Math.PI / 2 + part * Math.PI
    return pair(end.x + Math.cos(angle) * (r + out), end.y + Math.sin(angle) * (r + out))
  }
  for (let i = 0; i < turns; i++) {
    const long = tuft * (0.7 + 0.5 * uneven(i + 91))
    d += `Q${around((i + 0.25) / turns, long * 0.8)} ${around((i + 0.5) / turns, long)}Q${around((i + 0.75) / turns, long * 0.8)} ${around((i + 1) / turns, 0)}`
  }
  right.forEach((t) => (d += `Q${t.under} ${t.tip}Q${t.bend} ${t.root}`))
  return `${d}z`
}

/** Little curls scattered over the coat, like the tufts at its edge. */
export function hairs(track: Track, { from = 0, to = track.length, half, tuft, step }: Coat & { half: number }): string {
  let d = ""
  for (let i = 0; from + i * step < to; i++) {
    const at = from + (i + uneven(i + 7) * 0.6) * step
    const off = (uneven(i * 3 + 5) * 2 - 1) * half * 0.72
    const way = off < 0 ? -1 : 1
    const put = (back: number, out: number) => {
      const { x, y, angle } = track.at(at - tuft * back)
      return pair(x - Math.sin(angle) * (off + way * tuft * out), y + Math.cos(angle) * (off + way * tuft * out))
    }
    d += `M${put(0, 0)}Q${put(1.1, 0.75)} ${put(1.9, 0.35)}Q${put(1.5, 0.15)} ${put(1.3, -0.25)}`
  }
  return d
}

/** Thin at the tip, full in the middle: a ragdoll's tail. */
export const plume = (half: number) => (part: number) => half * (0.45 + 0.55 * Math.sin(Math.PI * Math.min(1, 0.12 + part * 0.7)))

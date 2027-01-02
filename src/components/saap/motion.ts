import { layoutOf, porchPoint, smoothstep, snakeCurve, squareCenter, type Link, type Point } from "@/game/rules"
import type { GameState } from "@/game/machine"

export type Mover = { index: number; point: Point }

/** A piece that swings out stays on the board. */
const within = (value: number, a: number, b: number) => Math.min(Math.max(a, b), Math.max(Math.min(a, b), value))
const [LOW, HIGH] = [squareCenter(1), squareCenter(91)]

/** A card shows first. What it does to the pieces happens in the second half. */
const CARD_MOVES = { from: 0.5, to: 0.94 }

/** The snake of a "Send a snake" card, and how much of it is there. */
export type Sent = { link: Link; shown: number }

export function sentSnake(state: GameState): Sent | null {
  const phase = state.phase
  const move = phase.type === "card" && phase.card === "snake" && phase.why === "played" ? phase.moves[0] : undefined
  if (phase.type !== "card" || !move) return null
  return { link: { start: move.from, end: move.to, kind: "snake", bow: 18 }, shown: smoothstep((phase.t - 0.36) / 0.16) }
}

/** The pieces that are on their way, and where they are right now. */
export function moversOf(state: GameState): Mover[] {
  const phase = state.phase
  if (phase.type === "walking") {
    if (phase.index >= phase.path.length) return []
    const from = phase.fromPos === 0 ? porchPoint(phase.who, state.players.length) : squareCenter(phase.fromPos)
    const to = squareCenter(phase.path[phase.index]!)
    const t = smoothstep(phase.t)
    return [{ index: phase.who, point: { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t } }]
  }
  if (phase.type === "riding") {
    const t = smoothstep(phase.t)
    if (phase.kind === "ladder") {
      const a = squareCenter(phase.from)
      const b = squareCenter(phase.to)
      return [{ index: phase.who, point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } }]
    }
    const link = layoutOf(state.board).at.get(phase.from)
    return [{ index: phase.who, point: link ? snakeCurve(link).at(t) : squareCenter(phase.to) }]
  }
  if (phase.type === "card" && phase.moves.length > 0) {
    const t = smoothstep((phase.t - CARD_MOVES.from) / (CARD_MOVES.to - CARD_MOVES.from))
    const sent = sentSnake(state)
    if (sent) return [{ index: phase.moves[0]!.who, point: snakeCurve(sent.link).at(t) }]
    return phase.moves.map(({ who, from, to }) => {
      const a = squareCenter(from)
      const b = squareCenter(to)
      // Each one swings out to its own side, so they pass each other.
      const swing = Math.sin(t * Math.PI) * 0.22
      const x = a.x + (b.x - a.x) * t - (b.y - a.y) * swing
      const y = a.y + (b.y - a.y) * t + (b.x - a.x) * swing
      return { index: who, point: { x: within(x, LOW.x, HIGH.x), y: within(y, LOW.y, HIGH.y) } }
    })
  }
  return []
}

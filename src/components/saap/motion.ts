import {
  cubicAt,
  linkCurve,
  porchPoint,
  smoothstep,
  squareCenter,
  LINK_AT,
  type Point,
} from "@/game/rules"
import type { GameState } from "@/game/machine"

export function moverPoint(state: GameState): { index: number; point: Point } | null {
  const phase = state.phase
  if (phase.type === "walking") {
    if (phase.index >= phase.path.length) return null
    const from =
      phase.fromPos === 0 ? porchPoint(phase.who, state.players.length) : squareCenter(phase.fromPos)
    const to = squareCenter(phase.path[phase.index])
    const t = smoothstep(phase.t)
    return {
      index: phase.who,
      point: { x: from.x + (to.x - from.x) * t, y: from.y + (to.y - from.y) * t },
    }
  }
  if (phase.type === "riding") {
    const t = smoothstep(phase.t)
    if (phase.kind === "ladder") {
      const a = squareCenter(phase.from)
      const b = squareCenter(phase.to)
      return {
        index: phase.who,
        point: { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t },
      }
    }
    const link = LINK_AT.get(phase.from)
    if (!link) return { index: phase.who, point: squareCenter(phase.to) }
    return { index: phase.who, point: cubicAt(linkCurve(link), t) }
  }
  return null
}

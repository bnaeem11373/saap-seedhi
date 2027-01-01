import { useEffect, useRef, type MouseEvent } from "react"
import { buzz, buzzKind, buzzOn } from "@/game/buzz"
import type { GameState, Player } from "@/game/machine"

/** Online that is you. On a shared phone it is every person, since whoever plays is holding the phone. */
export function isMine(player: Player | undefined, selfId?: string) {
  return player?.kind === "human" && (selfId === undefined || player.id === selfId)
}

/** A small tap for every square your own piece steps on, and for the climb up a ladder. */
export function useStepTouch(state: GameState, selfId?: string) {
  const at = useRef<number[]>([])
  const spots = state.players.map((player) => player.pos)
  useEffect(() => {
    const before = at.current
    at.current = spots
    // Another number of players means a new game or a late arrival, not a move.
    if (before.length !== spots.length) return
    // Snakes, ladders and the win have their own feel, which a step would cut short.
    if (state.phase.type === "riding" || state.phase.type === "won") return
    if (spots.some((pos, index) => pos > 0 && pos !== before[index] && isMine(state.players[index], selfId))) buzz("step")
  }, [spots.join()])

  const climbing = state.phase.type === "riding" && state.phase.kind === "ladder" && isMine(state.players[state.phase.who], selfId)
  useEffect(() => {
    if (climbing) buzz("ladder")
  }, [climbing])
}

/**
 * Lies over the die on iPhones, so the finger lands on a real switch and the phone gives a tap. It stays in place
 * between turns: taking it away while the tap is being handled would also take away the feel.
 */
export function TapSwitch({ onTap }: { onTap?: () => void }) {
  if (buzzKind !== "switch") return null
  const tap = (event: MouseEvent<HTMLLabelElement>) => {
    // The label passes the tap on to its switch, which comes back here as a second click.
    if (event.target !== event.currentTarget) return
    if (!onTap || !buzzOn()) event.preventDefault()
    onTap?.()
  }
  return (
    <label className="tap-switch" aria-hidden="true" onClick={tap}>
      <input type="checkbox" tabIndex={-1} ref={(input) => input?.setAttribute("switch", "")} />
    </label>
  )
}

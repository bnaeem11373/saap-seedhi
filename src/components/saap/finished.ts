import { useEffect, useRef } from "react"
import type { GameState } from "@/game/machine"

/** Runs once per game, when it ends. Opening a screen that already shows a winner does not count. */
export function useFinishedGame(state: GameState, onFinish: (state: GameState) => void) {
  const playedRef = useRef(false)
  const finishRef = useRef(onFinish)
  finishRef.current = onFinish
  const type = state.phase.type

  useEffect(() => {
    if (type === "setup") playedRef.current = false
    else if (type !== "won") playedRef.current = true
    else if (playedRef.current) {
      playedRef.current = false
      finishRef.current(state)
    }
  }, [type])
}

import { cleanPiece } from "@/game/pieces"
import { SEATS, type Seat } from "@/game/rules"

const KEY = "saap-piece"

/** The color and piece this phone's player last picked. An account keeps its own. */
export function rememberedDress(): { seat?: Seat; piece: string } {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "{}") as { seat?: unknown; piece?: unknown }
    return { seat: SEATS.find((seat) => seat === saved.seat), piece: cleanPiece(saved.piece) }
  } catch {
    return { piece: cleanPiece(undefined) }
  }
}

export function rememberDress(change: { seat?: Seat; piece?: string }) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...rememberedDress(), ...change }))
  } catch {
    /* private mode */
  }
}

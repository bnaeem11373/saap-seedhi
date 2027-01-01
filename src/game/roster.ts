import type { Player } from "./machine.ts"
import type { Seat } from "./rules.ts"

/** Give a row a color. Whichever row had it, on screen or not, takes the old one. */
export function pickSeat(rows: Player[], index: number, seat: Seat): Player[] {
  const old = rows[index]?.seat
  if (!old) return rows
  return rows.map((row, at) => (at === index ? { ...row, seat } : row.seat === seat ? { ...row, seat: old } : row))
}

/** Take a row out of the game but keep it at the end, ready to be added back. */
export function dropRow(rows: Player[], index: number): Player[] {
  const gone = rows[index]
  return gone ? [...rows.filter((_, at) => at !== index), gone] : rows
}

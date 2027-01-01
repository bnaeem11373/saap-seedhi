import type { GameState, Player } from "../../game/machine.ts"
import { SEATS, type Seat } from "../../game/rules.ts"
import { isTheme, type ThemeId } from "../../game/themes.ts"

export type Profile = {
  name: string
  seat: Seat
  theme: ThemeId
  sound: boolean
  exact: boolean
  games: number
  wins: number
}

export type ProfileEdit = Partial<Pick<Profile, "name" | "seat" | "theme" | "sound" | "exact">>

export const PROFILE_COLUMNS = "name, seat, theme, sound, exact, games, wins"

export function cleanName(raw: string): string {
  return raw.trim().slice(0, 16).trim()
}

export function readProfile(row: Record<string, unknown>): Profile {
  return {
    name: cleanName(String(row.name ?? "")) || "Player",
    seat: SEATS.find((seat) => seat === row.seat) ?? "gold",
    theme: isTheme(row.theme) ? row.theme : "night",
    sound: row.sound !== false,
    exact: row.exact !== false,
    games: Number(row.games) || 0,
    wins: Number(row.wins) || 0,
  }
}

/** Put the account holder in the first row. Whoever had their color takes the one it frees up. */
export function seatFirst(rows: Player[], me: { name: string; seat: Seat }): Player[] {
  const freed = rows[0]?.seat
  return rows.map((row, index) => {
    if (index === 0) return { ...row, name: me.name, seat: me.seat, kind: "human" as const }
    return freed && row.seat === me.seat ? { ...row, seat: freed } : row
  })
}

/** Did this player win? Null when the game is not over or they were not in it. */
export function resultFor(state: GameState, isMe: (player: Player) => boolean): boolean | null {
  if (state.phase.type !== "won") return null
  const mine = state.players.findIndex((player) => player.kind === "human" && isMe(player))
  return mine < 0 ? null : mine === state.phase.who
}

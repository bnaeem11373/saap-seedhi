import { counts, type GameState, type Player } from "../../game/machine.ts"
import { capName } from "../../game/names.ts"
import { earned } from "../../game/pieces.ts"
import { SEATS, type Seat } from "../../game/rules.ts"
import { isBad, cleanWords } from "../../game/words.ts"
import { toTheme, type ThemeId } from "../../game/themes.ts"

export type Profile = {
  name: string
  /** The username friends add. Null for accounts made before friends existed. */
  handle: string | null
  seat: Seat
  /** What their piece looks like, such as "camel.gold". */
  piece: string
  theme: ThemeId
  sound: boolean
  exact: boolean
  games: number
  wins: number
}

export type ProfileEdit = Partial<Pick<Profile, "name" | "handle" | "seat" | "piece" | "theme" | "sound" | "exact">>

export const PROFILE_COLUMNS = "name, handle, seat, piece, theme, sound, exact, games, wins"

export function cleanName(raw: string): string {
  return capName(raw)
}

/** What a typed username becomes: small letters, numbers, dots and underscores. */
export function cleanHandle(raw: string): string {
  return raw.toLowerCase().replace(/[^a-z0-9._]/g, "").slice(0, 16)
}

export function isHandle(handle: string): boolean {
  return /^[a-z0-9._]{3,16}$/.test(handle)
}

/** Names and usernames other people see must not hold bad words. */
export function isRude(edit: ProfileEdit): boolean {
  return cleanWords(edit.name ?? "") !== (edit.name ?? "") || isBad(edit.handle ?? "")
}

export function readProfile(row: Record<string, unknown>): Profile {
  return {
    name: cleanName(String(row.name ?? "")) || "Player",
    handle: typeof row.handle === "string" ? row.handle : null,
    seat: SEATS.find((seat) => seat === row.seat) ?? "gold",
    piece: earned(row.piece, Number(row.wins) || 0),
    theme: toTheme(row.theme),
    sound: row.sound !== false,
    exact: row.exact !== false,
    games: Number(row.games) || 0,
    wins: Number(row.wins) || 0,
  }
}

/** Put the account holder in the first row. Whoever had their color takes the one it frees up. */
export function seatFirst(rows: Player[], me: { name: string; seat: Seat; piece?: string }): Player[] {
  const freed = rows[0]?.seat
  return rows.map((row, index) => {
    if (index === 0) return { ...row, name: me.name, seat: me.seat, piece: me.piece, kind: "human" as const }
    return freed && row.seat === me.seat ? { ...row, seat: freed } : row
  })
}

/** Did this player win? Null when there is nothing to count: not over, not in it, or a game with bots. */
export function resultFor(state: GameState, isMe: (player: Player) => boolean): boolean | null {
  if (state.phase.type !== "won" || !counts(state.players, state.phase.who)) return null
  const mine = state.players.findIndex((player) => player.kind === "human" && isMe(player))
  return mine < 0 ? null : mine === state.phase.who
}

/** Players with the same number of wins share a place. */
export function rankOf(board: { wins: number }[], wins: number): number {
  return 1 + board.filter((player) => player.wins > wins).length
}

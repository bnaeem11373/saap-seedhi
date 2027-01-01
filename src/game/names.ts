/** The most letters a player name can have. Every screen has room for this many. */
export const NAME_MAX = 15

export function capName(raw: string): string {
  return raw.trim().slice(0, NAME_MAX).trim()
}

import { random } from "./board.ts"
import type { GameState, Player } from "./machine.ts"
import { layoutOf, type Board } from "./rules.ts"

/** Reloaded's four power cards. */
export const CARDS = ["charm", "swap", "twice", "snake"] as const
export type Card = (typeof CARDS)[number]

export const CARD_TEXT: Record<Card, { name: string; what: string }> = {
  charm: { name: "Snake charmer", what: "Blocks the next snake. It works by itself." },
  swap: { name: "Swap places", what: "Trade squares with another player." },
  twice: { name: "Roll twice", what: "You get two turns in a row." },
  snake: { name: "Send a snake", what: "A player you pick slides back 10 squares." },
}

/** How many cards one player can hold. */
export const HAND = 2
export const SLIDE = 10

export const toCard = (raw: unknown): Card | undefined => CARDS.find((card) => card === raw)
export const needsTarget = (card: Card) => card === "swap" || card === "snake"

/** Picks a card from the game's own number, so a replay of the same game gives the same cards. */
export function drawCard(seed: number, turn: number): Card {
  return CARDS[Math.floor(random(seed + turn * 7919)() * CARDS.length)]!
}

/** A card can be played once a turn, before the first roll. */
export function canPlay(state: GameState): boolean {
  return state.phase.type === "turn" && state.board !== undefined && !state.used && state.sixes === 0
}

/** The players a card can be played on. Nobody is pulled back to Start, so both must have left it. */
export function targetsFor(state: GameState, card: Card): number[] {
  const from = state.players[state.current]?.pos ?? 0
  return state.players.flatMap((player, index) => {
    if (index === state.current) return []
    if (card === "swap") return from > 0 && player.pos > 0 && player.pos !== from ? [index] : []
    return card === "snake" && player.pos > 1 ? [index] : []
  })
}

/** What is stopping this card right now, in words for its owner, or null when it can be played. */
export function whyNot(state: GameState, card: Card): string | null {
  if (card === "charm") return "Keep it. It blocks your next snake."
  if (state.used) return "You can play one card a turn."
  if (!canPlay(state)) return "You can play it at the start of your turn."
  if (card === "swap" && state.players[state.current]?.pos === 0) return "You can play it after you leave Start."
  if (needsTarget(card) && targetsFor(state, card).length === 0) return "Nobody to play it on yet."
  return null
}

/** Ten squares back, and further if that is where a snake or a ladder begins, so the slide always ends there. */
export function slideTo(board: Board, pos: number): number {
  const { at } = layoutOf(board)
  let to = Math.max(1, pos - SLIDE)
  while (to > 1 && at.has(to)) to -= 1
  return to
}

/** What a bot plays before it rolls. It goes for whoever is furthest ahead. */
export function botCard(state: GameState): { card: Card; target?: number } | null {
  if (!canPlay(state)) return null
  const me = state.players[state.current]
  const hand = me?.cards ?? []
  if (!me) return null
  const ahead = (card: Card) =>
    targetsFor(state, card)
      .filter((index) => state.players[index]!.pos > me.pos)
      .sort((a, b) => state.players[b]!.pos - state.players[a]!.pos)[0]
  const swap = hand.includes("swap") ? ahead("swap") : undefined
  if (swap !== undefined && state.players[swap]!.pos - me.pos >= 20) return { card: "swap", target: swap }
  const snake = hand.includes("snake") ? ahead("snake") : undefined
  if (snake !== undefined && state.players[snake]!.pos > 20) return { card: "snake", target: snake }
  if (hand.includes("twice") && me.pos > 0 && me.pos < 94) return { card: "twice" }
  return null
}

export const without = (hand: Card[] | undefined, card: Card): Card[] => {
  const at = (hand ?? []).indexOf(card)
  return (hand ?? []).filter((_, index) => index !== at)
}

export const holds = (player: Player | undefined, card: Card) => player?.cards?.includes(card) ?? false

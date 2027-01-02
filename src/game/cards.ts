import { random } from "./board.ts"
import type { GameState, Player } from "./machine.ts"
import { layoutOf, type Board } from "./rules.ts"

/** Reloaded's five power cards. */
export const CARDS = ["charm", "swap", "twice", "snake", "nope"] as const
export type Card = (typeof CARDS)[number]

export const CARD_TEXT: Record<Card, { name: string; what: string }> = {
  charm: { name: "Snake charmer", what: "Blocks the next snake. It works by itself." },
  swap: { name: "Swap places", what: "Trade squares with a player up to 20 squares away." },
  twice: { name: "Roll twice", what: "You get two turns in a row." },
  snake: { name: "Send a snake", what: "A player you pick slides back 10 squares." },
  nope: { name: "Nope", what: "Stops a card that someone plays. You get asked, yes or no." },
}

/** How many cards one player can hold. */
export const HAND = 2
export const SLIDE = 10
/** How far apart two players can be to swap. */
export const REACH = 20

export const toCard = (raw: unknown): Card | undefined => CARDS.find((card) => card === raw)
export const needsTarget = (card: Card) => card === "swap" || card === "snake"
/** These wait in the hand until something happens, so their owner never plays them. */
export const isKept = (card: Card) => card === "charm" || card === "nope"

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
    if (card === "swap") return from > 0 && player.pos > 0 && player.pos !== from && Math.abs(player.pos - from) <= REACH ? [index] : []
    return card === "snake" && player.pos > 1 ? [index] : []
  })
}

/** What is stopping this card right now, in words for its owner, or null when it can be played. */
export function whyNot(state: GameState, card: Card): string | null {
  if (card === "charm") return "Keep it. It blocks your next snake."
  if (card === "nope") return "Keep it. You get asked when someone plays a card."
  if (state.used) return "You can play one card a turn."
  if (!canPlay(state)) return "You can play it at the start of your turn."
  if (card === "swap" && state.players[state.current]?.pos === 0) return "You can play it after you leave Start."
  if (needsTarget(card) && targetsFor(state, card).length === 0) return card === "swap" ? `Nobody is within ${REACH} squares.` : "Nobody to play it on yet."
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
  if (swap !== undefined && state.players[swap]!.pos - me.pos >= 8) return { card: "swap", target: swap }
  const snake = hand.includes("snake") ? ahead("snake") : undefined
  if (snake !== undefined && state.players[snake]!.pos > 20) return { card: "snake", target: snake }
  if (hand.includes("twice") && me.pos > 0 && me.pos < 94) return { card: "twice" }
  return null
}

/** Everyone who can stop a card that was just played. Whoever it is aimed at comes first, then in the order of turns. */
export function whoCanStop(state: GameState, target?: number): number[] {
  const count = state.players.length
  const others = Array.from({ length: count - 1 }, (_, step) => (state.current + 1 + step) % count)
  return others.filter((index) => holds(state.players[index], "nope")).sort((a, b) => Number(b === target) - Number(a === target))
}

/** Whether a bot uses its Nope: when the card costs it squares, or helps someone who is close to winning. */
export function botStops(state: GameState, who: number): boolean {
  const phase = state.phase
  const me = state.players[who]
  const them = state.players[state.current]
  if (phase.type !== "ask" || !me || !them) return false
  if (phase.target === who) return phase.card === "swap" ? me.pos - them.pos >= 5 : !holds(me, "charm")
  return phase.card !== "snake" && them.pos >= 75 && them.pos > me.pos
}

export const without = (hand: Card[] | undefined, card: Card): Card[] => {
  const at = (hand ?? []).indexOf(card)
  return (hand ?? []).filter((_, index) => index !== at)
}

export const holds = (player: Player | undefined, card: Card) => player?.cards?.includes(card) ?? false

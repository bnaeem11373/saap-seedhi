import { NAME_MAX, capName } from "./names.ts"
import { makeBoard } from "./board.ts"
import { CARD_TEXT, HAND, canPlay, drawCard, holds, isKept, needsTarget, slideTo, targetsFor, whoCanStop, without, type Card } from "./cards.ts"
import { layoutOf, type Board, type Seat } from "./rules.ts"

export type PlayerKind = "human" | "house"

export type Player = {
  name: string
  kind: PlayerKind
  seat: Seat
  pos: number
  id?: string
  /** What their piece looks like, as "style" or "style.finish". */
  piece?: string
  /** Reloaded only: the power cards they hold. */
  cards?: Card[]
}

export type CueKind = "dice" | "note" | "bust" | "snake" | "ladder" | "win" | "card" | "charm" | "swap" | "twice" | "sent" | "ask" | "nope"

/** Everything that makes a sound, which is everything but the notes. */
export type SoundKind = Exclude<CueKind, "note">
export const SOUNDS: SoundKind[] = ["dice", "bust", "snake", "ladder", "win", "card", "charm", "swap", "twice", "sent", "ask", "nope"]
export const makesSound = (kind: string): kind is SoundKind => (SOUNDS as string[]).includes(kind)

/** Ids only ever go up, also from one game to the next. A dice cue carries the number rolled. */
export type Cue = { id: number; kind: CueKind; text: string; value?: number }

export type Phase =
  | { type: "setup" }
  | { type: "turn" }
  | { type: "rolling"; value: number; elapsed: number }
  | { type: "walking"; who: number; path: number[]; index: number; t: number; fromPos: number }
  | { type: "riding"; who: number; from: number; to: number; kind: "snake" | "ladder"; t: number }
  /** A card was played, and these players can still say nope to it. Nothing happens until they have answered. */
  | { type: "ask"; card: Card; target?: number; waiting: number[] }
  /** A power card is shown: found on a star, played, or one that blocked something. Moves happen while it shows. */
  | { type: "card"; who: number; card: Card; why: "found" | "played" | "blocked"; target?: number; moves: { who: number; from: number; to: number }[]; t: number }
  | { type: "won"; who: number }

export type GameMode = "classic" | "reloaded"

export type GameState = {
  players: Player[]
  current: number
  phase: Phase
  exact: boolean
  sixes: number
  cues: Cue[]
  banner: string
  wins: Record<string, number>
  /** Online only: one number for everyone in this game, so their accounts can tell they played it together. */
  game?: string
  /** Reloaded only: this game's own board, and the number its cards are drawn from. */
  board?: Board
  seed?: number
  /** Whether the player whose turn it is has played a card, and whether another turn is theirs after this one. */
  used?: boolean
  twice?: boolean
}

export type Action =
  | { type: "hydrate"; exact: boolean; wins: Record<string, number>; name?: string }
  | { type: "start"; players: Player[]; exact: boolean; first?: number; game?: string; mode?: GameMode; seed?: number }
  | { type: "roll"; value: number }
  | { type: "play"; card: Card; target?: number }
  | { type: "answer"; who: number; nope: boolean }
  | { type: "tick"; dt: number; fast: boolean; coast?: boolean }
  | { type: "rematch"; first?: number; game?: string; mode?: GameMode; seed?: number }
  | { type: "setup" }
  /** An online win by someone without an account, kept on this phone. */
  | { type: "count"; name: string }
  | { type: "sync"; state: GameState }

const ROLL_TIME = 0.78
/** How long a card shows, in seconds. */
export const CARD_TIME = 1.9

export const modeOf = (state: GameState): GameMode => (state.board ? "reloaded" : "classic")
/** While something moves on its own, nobody can do anything. */
export const isMoving = (phase: Phase) => phase.type === "rolling" || phase.type === "walking" || phase.type === "riding" || phase.type === "card"

export function defaultRoster(): Player[] {
  return [
    { name: "Player 1", kind: "human", seat: "gold", pos: 0 },
    { name: "Bot", kind: "house", seat: "jade", pos: 0 },
    { name: "Player 3", kind: "human", seat: "coral", pos: 0 },
    { name: "Player 4", kind: "human", seat: "ivory", pos: 0 },
    { name: "Player 5", kind: "human", seat: "violet", pos: 0 },
    { name: "Player 6", kind: "human", seat: "amber", pos: 0 },
  ]
}

export function initialState(): GameState {
  return {
    players: defaultRoster().slice(0, 2),
    current: 0,
    phase: { type: "setup" },
    exact: true,
    sixes: 0,
    cues: [],
    banner: "",
    wins: {},
  }
}

function lastCueId(state: GameState) {
  return state.cues.at(-1)?.id ?? 0
}

/** Clears the last game's cues but keeps counting, so a rematch never reuses an id that was already heard. */
function freshCues(state: GameState): Cue[] {
  return state.cues.length > 0 ? [{ id: lastCueId(state) + 1, kind: "note", text: "" }] : []
}

/** The latest roll. Every phone spins its die once for each id and stops on the value. */
export function lastRoll(state: GameState): { id: number; value: number } {
  const cue = [...state.cues].reverse().find((item) => item.kind === "dice")
  return { id: cue?.id ?? 0, value: cue?.value ?? 1 }
}

/** Names one chance to roll. It changes with every turn, and again for the extra roll after a six. */
export function turnKey(state: GameState): string {
  return `${state.current}:${lastCueId(state)}`
}

function pushCue(state: GameState, kind: CueKind, text: string, banner?: string, value?: number): GameState {
  const id = lastCueId(state) + 1
  const cue: Cue = value === undefined ? { id, kind, text } : { id, kind, text, value }
  const cues = [...state.cues, cue].slice(-24)
  return {
    ...state,
    cues,
    banner: banner !== undefined ? banner : text ? text : state.banner,
  }
}

function setPos(players: Player[], index: number, pos: number) {
  return players.map((player, i) => (i === index ? { ...player, pos } : player))
}

function playerName(state: GameState, index: number) {
  return state.players[index]?.name ?? "Player"
}

function turnBanner(player: Player) {
  if (player.kind === "house") return `${player.name} is rolling`
  return player.name === "You" ? "Your roll" : `${player.name}'s roll`
}

function toTurn(state: GameState, index: number, keepBanner = false): GameState {
  const player = state.players[index]
  return {
    ...state,
    current: index,
    phase: { type: "turn" },
    banner: keepBanner ? state.banner : player ? turnBanner(player) : state.banner,
  }
}

function uniqueNames(players: Player[]): Player[] {
  const seen = new Map<string, number>()
  return players.map((player, index) => {
    const base = capName(player.name) || `Player ${index + 1}`
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    return { ...player, name: n === 1 ? base : `${base.slice(0, NAME_MAX - 2).trim()} ${n}`, pos: 0 }
  })
}

function nextSeat(state: GameState, who: number) {
  return (who + 1) % state.players.length
}

/** The turn is over: the next player goes, or the same one again after "Roll twice". */
function endTurn(state: GameState, who: number, keepBanner = false): GameState {
  const next = { ...state, sixes: 0 }
  if (!state.board) return toTurn(next, nextSeat(state, who), keepBanner)
  if (!state.twice) return toTurn({ ...next, used: false }, nextSeat(state, who), keepBanner)
  const again = toTurn({ ...next, twice: false }, who, true)
  return keepBanner ? again : { ...again, banner: voice(playerName(state, who), "Roll again", `${playerName(state, who)} rolls again`) }
}

function voice(name: string, you: string, other: string) {
  return name === "You" ? you : other
}

function finishRide(state: GameState): GameState {
  const phase = state.phase
  if (phase.type !== "riding") return state
  const players = setPos(state.players, phase.who, phase.to)
  const next = { ...state, players }
  if (phase.to === 100) return win(next, phase.who)
  return endTurn(next, phase.who)
}

function showCard(state: GameState, phase: Omit<Extract<Phase, { type: "card" }>, "type" | "t">, kind: CueKind, text: string): GameState {
  return pushCue({ ...state, phase: { type: "card", t: 0, ...phase } }, kind, text)
}

/** Plays a card from the hand of whoever's turn it is. */
function play(state: GameState, card: Card, target?: number): GameState {
  const who = state.current
  if (!canPlay(state) || !state.board || isKept(card) || !holds(state.players[who], card)) return state
  const aim = needsTarget(card) ? target : undefined
  if (needsTarget(card) && (aim === undefined || !targetsFor(state, card).includes(aim))) return state
  const used = withHand({ ...state, used: true }, who, without(state.players[who]?.cards, card))
  const waiting = whoCanStop(used, aim)
  if (waiting.length === 0) return carryOut(used, card, aim)
  const name = playerName(state, who)
  const other = aim === undefined ? "" : playerName(state, aim)
  const text =
    card === "twice"
      ? voice(name, "You want to roll twice", `${name} wants to roll twice`)
      : card === "swap"
        ? voice(name, `You want to swap with ${other}`, `${name} wants to swap with ${other}`)
        : voice(name, `You send a snake after ${other}`, `${name} sends a snake after ${other}`)
  return pushCue({ ...used, phase: { type: "ask", card, target: aim, waiting } }, "ask", text)
}

/** One of the players with a Nope has decided. The first yes stops the card, and it is used up all the same. */
function answer(state: GameState, who: number, nope: boolean): GameState {
  const phase = state.phase
  if (phase.type !== "ask" || !phase.waiting.includes(who)) return state
  if (nope) {
    const name = playerName(state, who)
    const safe = withHand(state, who, without(state.players[who]?.cards, "nope"))
    const what = `${playerName(state, state.current)}’s ${phase.card === "twice" ? "second turn" : phase.card}`
    return showCard(safe, { who, card: "nope", why: "blocked", moves: [] }, "nope", voice(name, `You say nope to ${what}`, `${name} says nope to ${what}`))
  }
  const waiting = phase.waiting.filter((index) => index !== who)
  return waiting.length > 0 ? { ...state, phase: { ...phase, waiting } } : carryOut(state, phase.card, phase.target)
}

/** Nobody stopped the card, which has already left its player's hand. */
function carryOut(state: GameState, card: Card, target?: number): GameState {
  const who = state.current
  const name = playerName(state, who)
  if (card === "twice") {
    return showCard({ ...state, twice: true }, { who, card, why: "played", moves: [] }, "twice", voice(name, "You roll twice", `${name} rolls twice`))
  }
  if (target === undefined || !state.board) return toTurn(state, who)
  const other = playerName(state, target)
  const there = state.players[target]!.pos
  if (card === "swap") {
    const here = state.players[who]!.pos
    const moves = [{ who, from: here, to: there }, { who: target, from: there, to: here }]
    return showCard(state, { who, card, why: "played", target, moves }, "swap", voice(name, `You swap places with ${other}`, `${name} swaps places with ${other}`))
  }
  if (holds(state.players[target], "charm")) {
    const safe = withHand(state, target, without(state.players[target]?.cards, "charm"))
    return showCard(safe, { who: target, card: "charm", why: "blocked", moves: [] }, "charm", voice(other, "You charm the snake", `${other} charms ${name}’s snake`))
  }
  const to = slideTo(state.board, there)
  return showCard(state, { who, card, why: "played", target, moves: [{ who: target, from: there, to }] }, "sent", `${name}’s snake drags ${other} down to ${to}`)
}

function withHand(state: GameState, who: number, cards: Card[]): GameState {
  return { ...state, players: state.players.map((player, index) => (index === who ? { ...player, cards } : player)) }
}

/** The card has been seen. A played one goes back to its player, who still has to roll. */
function finishCard(state: GameState): GameState {
  const phase = state.phase
  if (phase.type !== "card") return state
  const players = phase.moves.reduce((all, move) => setPos(all, move.who, move.to), state.players)
  const next = { ...state, players }
  if (phase.why === "found") return endTurn(withHand(next, phase.who, [...(players[phase.who]?.cards ?? []), phase.card]), phase.who)
  // A charmer or a Nope that stopped someone else shows in the middle of their turn.
  if (phase.why === "played" || phase.who !== state.current) return toTurn(next, state.current)
  return endTurn(next, phase.who)
}

function land(state: GameState, who: number, square: number, instant: boolean): GameState {
  const name = playerName(state, who)
  const next: GameState = { ...state, players: setPos(state.players, who, square) }
  const { at, stars } = layoutOf(state.board)
  const link = at.get(square)
  const show = (shown: GameState) => (instant ? snap(shown) : shown)
  if (link?.kind === "snake" && holds(next.players[who], "charm")) {
    const safe = withHand(next, who, without(next.players[who]?.cards, "charm"))
    return show(showCard(safe, { who, card: "charm", why: "blocked", moves: [] }, "charm", voice(name, "You charm the snake", `${name} charms the snake`)))
  }
  if (link) {
    const text =
      link.kind === "snake"
        ? voice(name, `You slide down to ${link.end}`, `${name} slides down to ${link.end}`)
        : voice(name, `You climb to ${link.end}`, `${name} climbs to ${link.end}`)
    return show(pushCue({ ...next, phase: { type: "riding", who, from: square, to: link.end, kind: link.kind, t: 0 } }, link.kind, text))
  }
  if (square === 100) return win(next, who)
  if (stars.includes(square) && state.seed !== undefined && (next.players[who]?.cards?.length ?? 0) < HAND) {
    const card = drawCard(state.seed, lastCueId(state))
    return show(showCard(next, { who, card, why: "found", moves: [] }, "card", voice(name, `You found a card: ${CARD_TEXT[card].name}`, `${name} found a card: ${CARD_TEXT[card].name}`)))
  }
  return endTurn(next, who)
}

/**
 * Only games between people count as won or lost, and never a win by a bot. Online a bot only sits in for someone
 * who left, which its id shows, so leaving does not take the win away from whoever stayed.
 */
export function counts(players: Player[], winner: number): boolean {
  const people = players.filter((player) => player.kind === "human" || player.id !== undefined)
  return people.length > 1 && players[winner]?.kind === "human"
}

function win(state: GameState, who: number): GameState {
  const name = playerName(state, who)
  const wins = counts(state.players, who) ? { ...state.wins, [name]: (state.wins[name] ?? 0) + 1 } : state.wins
  return pushCue(
    { ...state, wins, phase: { type: "won", who }, current: who },
    "win",
    voice(name, "You win the board", `${name} wins the board`),
    voice(name, "You win the board", `${name} wins the board`),
  )
}

function finishRolling(state: GameState, value: number, instant: boolean): GameState {
  const who = state.current
  const name = playerName(state, who)
  const from = state.players[who]?.pos ?? 0
  const noted = pushCue(state, "note", voice(name, `You rolled ${value}`, `${name} rolled ${value}`))
  if (value === 6 && state.sixes >= 2) {
    // Three sixes also end a second turn that was still to come.
    return endTurn(
      pushCue(
        noted.board ? { ...noted, twice: false } : noted,
        "bust",
        voice(name, "Three sixes — you lose your turn", `Three sixes — ${name} loses the turn`),
      ),
      who,
      true,
    )
  }
  if (value === 6) {
    const count = state.sixes + 1
    const line = count === 1 ? "Six — roll again" : "Two sixes — roll again"
    return {
      ...toTurn({ ...noted, sixes: count }, who, true),
      banner: voice(name, line, `${name}: ${line}`),
    }
  }
  const span = value + state.sixes * 6
  const rolled: GameState = pushCue(
    { ...noted, sixes: 0 },
    "note",
    state.sixes > 0
      ? voice(name, `You rolled ${value} — moving ${span}`, `${name} rolled ${value} — moving ${span}`)
      : voice(name, `You rolled ${value}`, `${name} rolled ${value}`),
  )
  let dest = from + span
  if (dest > 100) {
    if (state.exact) {
      return endTurn(
        pushCue(
          rolled,
          "bust",
          voice(name, "Too far — you need an exact roll", `Too far — ${name} needs an exact roll`),
        ),
        who,
        true,
      )
    }
    dest = 100
  }
  if (!instant) {
    const path: number[] = []
    for (let square = from + 1; square <= dest; square++) path.push(square)
    if (path.length === 0) return endTurn(rolled, who)
    return {
      ...rolled,
      phase: { type: "walking", who, path, index: 0, t: 0, fromPos: from },
    }
  }
  return land(rolled, who, dest, true)
}

function coastPhase(state: GameState, dt: number): GameState {
  const phase = state.phase
  if (phase.type === "rolling") {
    const elapsed = Math.min(ROLL_TIME - 0.04, phase.elapsed + dt)
    if (elapsed === phase.elapsed) return state
    return { ...state, phase: { ...phase, elapsed } }
  }
  if (phase.type === "walking") {
    const glide = Math.min(1.6, Math.max(0.55, phase.path.length * 0.18)) / Math.max(1, phase.path.length)
    let t = phase.t + dt / glide
    let index = phase.index
    let fromPos = phase.fromPos
    let players = state.players
    const last = Math.max(0, phase.path.length - 1)
    while (t >= 1 && index < last) {
      const landed = phase.path[index]
      players = setPos(players, phase.who, landed)
      fromPos = landed
      index += 1
      t -= 1
    }
    if (index >= last) t = Math.min(t, 0.98)
    return { ...state, players, phase: { ...phase, t, index, fromPos } }
  }
  if (phase.type === "riding") {
    const ride = phase.kind === "snake" ? 0.86 : 0.74
    const t = Math.min(0.98, phase.t + dt / ride)
    if (t === phase.t) return state
    return { ...state, phase: { ...phase, t } }
  }
  if (phase.type === "card") {
    const t = Math.min(0.99, phase.t + dt / CARD_TIME)
    return t === phase.t ? state : { ...state, phase: { ...phase, t } }
  }
  return state
}

function snap(state: GameState): GameState {
  const phase = state.phase
  if (phase.type === "rolling") return finishRolling(state, phase.value, true)
  if (phase.type === "walking") {
    const last = phase.path[phase.path.length - 1] ?? state.players[phase.who]?.pos ?? 0
    return land({ ...state, players: setPos(state.players, phase.who, last) }, phase.who, last, true)
  }
  if (phase.type === "riding") return finishRide(state)
  if (phase.type === "card") return finishCard(state)
  return state
}

/** What changes with the kind of game: Reloaded gets a new board and everyone starts with one card. */
function newGame(players: Player[], mode: GameMode, seed = 1): Pick<GameState, "players" | "board" | "seed" | "used" | "twice"> {
  const fresh = players.map(({ cards: _, ...player }) => ({ ...player, pos: 0 }))
  if (mode === "classic") return { players: fresh, board: undefined, seed: undefined, used: undefined, twice: undefined }
  return { players: fresh.map((player, index) => ({ ...player, cards: [drawCard(seed, -1 - index)] })), board: makeBoard(seed), seed, used: false, twice: false }
}

function seatIndex(count: number, first?: number) {
  if (count <= 1) return 0
  if (first == null) return 0
  const index = Math.floor(first)
  return ((index % count) + count) % count
}

export function reducer(state: GameState, action: Action): GameState {
  switch (action.type) {
    case "hydrate": {
      if (state.phase.type !== "setup") return state
      const name = capName(action.name ?? "")
      const players = name
        ? state.players.map((player, index) => (index === 0 ? { ...player, name } : player))
        : state.players
      return { ...state, exact: action.exact, wins: action.wins, players }
    }
    case "start": {
      const players = uniqueNames(action.players).slice(0, 6)
      if (players.length < 2) return state
      const current = seatIndex(players.length, action.first)
      const next: GameState = {
        ...state,
        ...newGame(players, action.mode ?? "classic", action.seed),
        current,
        phase: { type: "turn" },
        exact: action.exact,
        sixes: 0,
        cues: freshCues(state),
        banner: turnBanner(players[current]),
        game: action.game,
      }
      return next
    }
    case "roll": {
      if (state.phase.type !== "turn") return state
      const value = Math.min(6, Math.max(1, Math.floor(action.value)))
      return pushCue(
        { ...state, phase: { type: "rolling", value, elapsed: 0 } },
        "dice",
        "",
        undefined,
        value,
      )
    }
    case "play":
      return play(state, action.card, action.target)
    case "answer":
      return answer(state, action.who, action.nope)
    case "tick": {
      if (action.coast) return coastPhase(state, action.dt)
      const phase = state.phase
      if (!isMoving(phase)) return state
      // Even without animation the die is rolled first, so the piece never moves before the number shows.
      // A card always shows for its full time, or nobody could read it.
      if (action.dt > 0.8 || (action.fast && phase.type !== "rolling" && phase.type !== "card")) return snap(state)
      if (phase.type === "card") {
        const t = phase.t + action.dt / CARD_TIME
        return t < 1 ? { ...state, phase: { ...phase, t } } : finishCard(state)
      }
      if (phase.type === "rolling") {
        const elapsed = phase.elapsed + action.dt
        if (elapsed < ROLL_TIME) return { ...state, phase: { ...phase, elapsed } }
        return finishRolling(state, phase.value, action.fast)
      }
      if (phase.type === "walking") {
        const glide = Math.min(1.6, Math.max(0.55, phase.path.length * 0.18)) / phase.path.length
        let t = phase.t + action.dt / glide
        let index = phase.index
        let fromPos = phase.fromPos
        let players = state.players
        while (t >= 1 && index < phase.path.length) {
          const landed = phase.path[index]
          players = setPos(players, phase.who, landed)
          fromPos = landed
          index += 1
          t -= 1
        }
        if (index >= phase.path.length) {
          const last = phase.path[phase.path.length - 1]
          return land({ ...state, players }, phase.who, last, false)
        }
        return { ...state, players, phase: { ...phase, t, index, fromPos } }
      }
      if (phase.type !== "riding") return state
      const ride = phase.kind === "snake" ? 0.86 : 0.74
      const t = phase.t + action.dt / ride
      if (t < 1) return { ...state, phase: { ...phase, t } }
      return finishRide(state)
    }
    case "rematch": {
      if (state.phase.type === "setup") return state
      const { players } = state
      const current = seatIndex(players.length, action.first)
      return {
        ...state,
        ...newGame(players, action.mode ?? modeOf(state), action.seed),
        current,
        phase: { type: "turn" },
        sixes: 0,
        cues: freshCues(state),
        banner: turnBanner(players[current]),
        game: action.game,
      }
    }
    case "setup":
      return { ...state, phase: { type: "setup" }, banner: "" }
    case "count":
      return { ...state, wins: { ...state.wins, [action.name]: (state.wins[action.name] ?? 0) + 1 } }
    case "sync":
      return action.state
    default:
      return state
  }
}

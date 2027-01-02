import { capName } from "./names.ts"
import { cleanWords } from "./words.ts"
import { SEATS, type Seat } from "./rules.ts"
import { toCard, type Card } from "./cards.ts"
import { makeBoard, readBoard } from "./board.ts"
import { makesSound, reducer, type GameMode, type GameState, type Phase, type Player, type SoundKind } from "./machine.ts"
import { cleanPiece } from "./pieces.ts"

/** Goes up when phones with an older page open could no longer follow a Reloaded game. 2 is the Nope card. */
export const RULES_VERSION = 2

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

/** The code is also the key that room messages are scrambled with, so it must not be guessable from earlier ones. */
export function makeCode(): string {
  return [...crypto.getRandomValues(new Uint8Array(4))].map((byte) => ALPHABET[byte % ALPHABET.length]).join("")
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4)
}

export type Someone = { id: string; name: string; seat?: string; piece?: string }

/** Everyone in the order they came, the host first. Guests know their own place from the host's list. */
export function inOrder(self: Someone, others: Someone[], place: number): Someone[] {
  const at = place < 0 ? others.length : Math.min(place, others.length)
  return [...others.slice(0, at), self, ...others.slice(at)]
}

/** No two players share a color. Whoever came first keeps the one they want, and the next one gets a free color. */
export function playersFrom(everyone: Someone[]): Player[] {
  const used = new Set<Seat>()
  return everyone.slice(0, 6).map((peer) => {
    const wanted = SEATS.find((seat) => seat === peer.seat && !used.has(seat))
    const seat = wanted ?? SEATS.find((seat) => !used.has(seat)) ?? "gold"
    used.add(seat)
    return {
      id: peer.id,
      name: cleanWords(capName(peer.name)) || "Player",
      kind: "human" as const,
      seat,
      piece: cleanPiece(peer.piece),
      pos: 0,
    }
  })
}

/** The game with these players' names taken out, for someone who blocked them. */
export function hideNames(state: GameState, ids: string[]): GameState {
  const names = state.players.filter((player) => player.id && ids.includes(player.id)).map((player) => player.name)
  if (names.length === 0) return state
  const hide = (text: string) => names.reduce((next, name) => next.replaceAll(name, "Player"), text)
  return {
    ...state,
    players: state.players.map((player) => (player.id && ids.includes(player.id) ? { ...player, name: "Player" } : player)),
    banner: hide(state.banner),
    cues: state.cues.map((cue) => ({ ...cue, text: hide(cue.text) })),
  }
}

export function isMyTurn(state: GameState, selfId: string): boolean {
  if (state.phase.type !== "turn") return false
  const player = state.players[state.current]
  return Boolean(player && player.kind === "human" && player.id === selfId)
}

export type SoundCue = { id: number; kind: SoundKind }

export const REACTIONS = ["😂", "😱", "🐍", "👏", "🎉", "😡"] as const
export type Reaction = (typeof REACTIONS)[number]

export type Wire =
  /** turn is the chance to roll this tap was for, so a late one can't use up the next. */
  | { t: "roll"; turn?: string }
  /** A guest plays a power card. target is the place in the list of players. */
  | { t: "play"; turn: string; card: Card; target?: number }
  /** A guest with a Nope says whether they use it on the card that was just played. */
  | { t: "answer"; turn: string; nope: boolean }
  /** What the host has picked while everyone waits for the start. */
  | { t: "lobby"; mode: GameMode }
  /** A guest who just opened the page asks for the game as it stands. */
  | { t: "catchup" }
  | { t: "react"; id: string; by: string; emoji: Reaction }
  | { t: "state"; seq: number; state: GameState }
  | { t: "motion"; seq: number; players: Player[]; phase: Phase; banner: string; cue?: SoundCue | null; roll?: { id: number; value: number }; seed?: number }

export function parseWire(data: unknown): Wire | null {
  if (!data || typeof data !== "object") return null
  const msg = data as {
    t?: string
    seq?: unknown
    state?: GameState
    players?: Player[]
    phase?: Phase
    banner?: string
    cue?: SoundCue | null
    roll?: { id?: unknown; value?: unknown } | null
    turn?: unknown
    id?: unknown
    by?: unknown
    emoji?: unknown
    card?: unknown
    target?: unknown
    mode?: unknown
    nope?: unknown
    seed?: unknown
  }
  if (msg.t === "roll") return typeof msg.turn === "string" ? { t: "roll", turn: msg.turn } : { t: "roll" }
  if (msg.t === "catchup") return { t: "catchup" }
  if (msg.t === "lobby") return { t: "lobby", mode: msg.mode === "reloaded" ? "reloaded" : "classic" }
  if (msg.t === "play") {
    const card = toCard(msg.card)
    return card && typeof msg.turn === "string" ? { t: "play", turn: msg.turn, card, target: typeof msg.target === "number" ? msg.target : undefined } : null
  }
  if (msg.t === "answer") return typeof msg.turn === "string" ? { t: "answer", turn: msg.turn, nope: msg.nope === true } : null
  if (msg.t === "react") {
    const emoji = REACTIONS.find((item) => item === msg.emoji)
    return emoji && typeof msg.id === "string" && typeof msg.by === "string" ? { t: "react", id: msg.id, by: msg.by, emoji } : null
  }
  if (msg.t === "state" && typeof msg.seq === "number" && msg.state && Array.isArray(msg.state.players)) {
    const board = readBoard(msg.state.board)
    return { t: "state", seq: msg.seq, state: board ? { ...msg.state, board } : { ...msg.state, board: undefined } }
  }
  if (
    msg.t === "motion" &&
    typeof msg.seq === "number" &&
    Array.isArray(msg.players) &&
    msg.phase &&
    typeof msg.phase === "object" &&
    typeof msg.banner === "string"
  ) {
    return {
      t: "motion",
      seq: msg.seq,
      players: msg.players,
      phase: msg.phase,
      banner: msg.banner,
      cue: soundCue(msg.cue),
      roll: diceRoll(msg.roll),
      seed: typeof msg.seed === "number" ? msg.seed : undefined,
    }
  }
  return null
}

function diceRoll(roll: { id?: unknown; value?: unknown } | null | undefined) {
  if (!roll || typeof roll.id !== "number" || typeof roll.value !== "number") return undefined
  return roll.value >= 1 && roll.value <= 6 ? { id: roll.id, value: roll.value } : undefined
}

function soundCue(cue: SoundCue | null | undefined): SoundCue | null {
  if (!cue || typeof cue.id !== "number" || !makesSound(cue.kind)) return null
  return { id: cue.id, kind: cue.kind }
}

export function applyNet(state: GameState, seen: number, msg: Wire): { state: GameState; seen: number } | null {
  if ((msg.t !== "state" && msg.t !== "motion") || msg.seq <= seen) return null
  if (msg.t === "motion") {
    if (phaseBehind(state.phase, msg.phase)) return null
    return {
      seen: msg.seq,
      state: {
        ...state,
        players: msg.players,
        phase: msg.phase,
        banner: msg.banner,
        // The message with the new board got lost. The same number makes the same board here.
        ...(msg.seed === state.seed ? {} : { seed: msg.seed, board: msg.seed === undefined ? undefined : makeBoard(msg.seed) }),
      },
    }
  }
  return { seen: msg.seq, state: msg.state }
}

/** Guest already glided past this snapshot, so a late frame must not rewind the piece. */
function phaseBehind(local: Phase, incoming: Phase): boolean {
  if (local.type !== incoming.type) return false
  if (local.type === "rolling" && incoming.type === "rolling") {
    return incoming.value === local.value && incoming.elapsed + 0.03 < local.elapsed
  }
  if (local.type === "walking" && incoming.type === "walking") {
    if (incoming.who !== local.who || incoming.path.join() !== local.path.join()) return false
    if (incoming.index < local.index) return true
    return incoming.index === local.index && incoming.t + 0.03 < local.t
  }
  if (local.type === "riding" && incoming.type === "riding") {
    return (
      incoming.who === local.who &&
      incoming.from === local.from &&
      incoming.to === local.to &&
      incoming.t + 0.03 < local.t
    )
  }
  if (local.type === "card" && incoming.type === "card") {
    return incoming.who === local.who && incoming.card === local.card && incoming.why === local.why && incoming.t + 0.03 < local.t
  }
  return false
}

/** Host and guest end on the same squares when the guest applies the host's commits. */
export function playSameRoll(value: number): { host: GameState; guest: GameState } {
  const players = playersFrom([{ id: "a", name: "Ada" }, { id: "b", name: "Bo" }])
  let host = reducer(reducer({ ...blank(), players }, { type: "start", players, exact: true }), {
    type: "roll",
    value,
  })
  host = reducer(host, { type: "tick", dt: 2, fast: true })
  const guest = applyNet(blank(), 0, { t: "state", seq: 1, state: host })
  return { host, guest: guest?.state ?? blank() }
}

function blank(): GameState {
  return {
    players: [],
    current: 0,
    phase: { type: "setup" },
    exact: true,
    sixes: 0,
    cues: [],
    banner: "",
    wins: {},
  }
}

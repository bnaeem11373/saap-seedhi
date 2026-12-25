import { SEATS } from "./rules.ts"
import { reducer, type GameState, type Phase, type Player } from "./machine.ts"

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"

export function makeCode(): string {
  let code = ""
  for (let i = 0; i < 4; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)]
  return code
}

export function normalizeCode(raw: string): string {
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4)
}

export function playersFromPeers(self: { id: string; name: string }, peers: { id: string; name: string }[]): Player[] {
  const all = [self, ...peers.filter((peer) => peer.id !== self.id)]
  all.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return all.slice(0, 4).map((peer, index) => ({
    id: peer.id,
    name: peer.name.trim().slice(0, 16) || "Player",
    kind: "human" as const,
    seat: SEATS[index],
    pos: 0,
  }))
}

export function isMyTurn(state: GameState, selfId: string): boolean {
  if (state.phase.type !== "turn") return false
  const player = state.players[state.current]
  return Boolean(player && player.kind === "human" && player.id === selfId)
}

export type Wire =
  | { t: "roll" }
  | { t: "state"; seq: number; state: GameState }
  | { t: "motion"; seq: number; players: Player[]; phase: Phase; banner: string }

const MOVE = new Set(["rolling", "walking", "riding"])

export function parseWire(data: unknown): Wire | null {
  if (!data || typeof data !== "object") return null
  const msg = data as { t?: string; seq?: unknown; state?: GameState; players?: Player[]; phase?: Phase; banner?: string }
  if (msg.t === "roll") return { t: "roll" }
  if (msg.t === "state" && typeof msg.seq === "number" && msg.state && Array.isArray(msg.state.players)) {
    return { t: "state", seq: msg.seq, state: msg.state }
  }
  if (
    msg.t === "motion" &&
    typeof msg.seq === "number" &&
    Array.isArray(msg.players) &&
    msg.phase &&
    typeof msg.phase === "object" &&
    typeof msg.banner === "string"
  ) {
    return { t: "motion", seq: msg.seq, players: msg.players, phase: msg.phase, banner: msg.banner }
  }
  return null
}

export function applyNet(state: GameState, seen: number, msg: Wire): { state: GameState; seen: number } | null {
  if (msg.t === "roll" || msg.seq < seen) return null
  if (msg.t === "motion") {
    const settled = state.phase.type === "turn" || state.phase.type === "won" || state.phase.type === "setup"
    if (settled && MOVE.has(msg.phase.type)) return null
    return {
      seen: msg.seq,
      state: { ...state, players: msg.players, phase: msg.phase, banner: msg.banner },
    }
  }
  return { seen: msg.seq, state: msg.state }
}

/** Host and guest end on the same squares when the guest applies the host's commits. */
export function playSameRoll(value: number): { host: GameState; guest: GameState } {
  const players = playersFromPeers({ id: "a", name: "Ada" }, [{ id: "b", name: "Bo" }])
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
    cues: [],
    banner: "",
    wins: {},
  }
}

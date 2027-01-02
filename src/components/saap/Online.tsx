import { useEffect, useReducer, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, Ellipsis, Mic, MicOff, Volume2, VolumeX } from "lucide-react"
import { playCue, unlockAudio } from "@/game/audio"
import { newSeed } from "@/game/board"
import { buzz } from "@/game/buzz"
import { botCard, botStops, canPlay, drawCard, type Card } from "@/game/cards"
import { fairInt, rollDie } from "@/game/die"
import { NAME_MAX, capName } from "@/game/names"
import { initialState, isMoving, lastRoll, makesSound, modeOf, reducer, turnKey, type GameMode, type GameState, type Player } from "@/game/machine"
import {
  RULES_VERSION,
  applyNet,
  hideNames,
  inOrder,
  isMyTurn,
  makeCode,
  normalizeCode,
  parseWire,
  playersFrom,
  type Reaction,
  type SoundCue,
  type Wire,
} from "@/game/online"
import { earned } from "@/game/pieces"
import type { Seat } from "@/game/rules"
import { hostPeerId } from "@/lib/multiplayer/peer-room"
import { useP2PRoom } from "@/lib/multiplayer/use-p2p-room"
import { splitTheme, type ThemeId } from "@/game/themes"
import { resultFor, type Profile } from "@/lib/account/profile"
import { rememberDress, rememberedDress } from "./dress"
import { useFinishedGame } from "./finished"
import { inviteAddress } from "./invite"
import { FitText } from "./fit"
import { LeaveButton } from "./Leave"
import { rememberedName, rememberName } from "./name"
import { LookRow } from "./LookPicker"
import { ReactButton, useReactions } from "./Reactions"
import { Coin } from "./Coin"
import { ModePicker } from "./ModePicker"
import { PieceButton, type Dress } from "./PiecePicker"
import { AgreeLine, PlayerSheet } from "./Safety"
import { ShareButton } from "./ShareButton"
import { Table } from "./Table"

/** Someone who hasn't rolled by then gets rolled for, so one person can't hold up the game. */
const TURN_SECONDS = 20
const WARN_SECONDS = 10
/** Someone with a Nope who has not answered by then lets the card happen. */
const NOPE_SECONDS = 10
/** How long a tap waits for the host before the player may tap again. */
const ASK_MS = 3000
const REACT_GAP_MS = 400

function gameNumber(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()
  const hex = [...crypto.getRandomValues(new Uint8Array(16))].map((byte) => byte.toString(16).padStart(2, "0")).join("")
  return hex.replace(/^(.{8})(.{4})(.{4})(.{4})/, "$1-$2-$3-$4-")
}

export function OnlineEntry({
  tools,
  invited,
  onBack,
  onJoin,
  theme,
  onTheme,
}: {
  tools: ReactNode
  /** The room code from an invite link. */
  invited: string | null
  onBack: () => void
  onJoin: (room: { code: string; name: string; host: boolean }) => void
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
}) {
  const [name, setName] = useState(rememberedName)
  const [code, setCode] = useState(invited ?? "")
  const readyName = capName(name)
  const readyCode = normalizeCode(code)

  return (
    <form
      className="screen screen-plain"
      onSubmit={(event) => {
        event.preventDefault()
        if (!readyName || readyCode.length < 4) return
        unlockAudio()
        onJoin({ code: readyCode, name: readyName, host: false })
      }}
    >
      <div className="screen-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
          <ChevronLeft size={20} />
        </button>
        <div className="tools">{tools}</div>
      </div>
      <div className="screen-body">
        <div>
          <h1 className="text-[2.35rem]">{invited ? "You’re invited" : "Play a friend"}</h1>
          <p className="text-muted">{invited ? "Type your name to join the room." : "Host a room and share the link, or join theirs."}</p>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">Your name</span>
          <input
            className="field"
            value={name}
            maxLength={NAME_MAX}
            autoFocus={invited !== null}
            onChange={(event) => {
              setName(event.target.value)
              rememberName(event.target.value)
            }}
          />
        </label>
        <button
          type="button"
          className={invited ? "btn hidden" : "btn"}
          disabled={!readyName}
          onClick={() => {
            unlockAudio()
            onJoin({ code: makeCode(), name: readyName, host: true })
          }}
        >
          Host a room
        </button>
        <div className="flex flex-col gap-1.5">
          <label htmlFor="room-code" className="font-semibold">
            Room code
          </label>
          <div className="flex gap-2.5">
            <input
              id="room-code"
              className="field min-w-0 flex-1 uppercase"
              value={code}
              maxLength={4}
              autoComplete="off"
              onChange={(event) => setCode(normalizeCode(event.target.value))}
            />
            <button type="submit" className={invited ? "btn px-7" : "btn btn-soft px-7"} disabled={!readyName || readyCode.length < 4}>
              Join
            </button>
          </div>
        </div>
        <AgreeLine doing="playing online" />
        <div className="card">
          <LookRow value={theme} onChange={onTheme} />
        </div>
      </div>
    </form>
  )
}

type MatchProps = {
  code: string
  name: string
  host: boolean
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  sound: boolean
  onSound: () => void
  me: Profile | null
  /** Wins of this player so far, from the account or this phone. */
  wins: number
  /** The kind of game this phone hosts. */
  kind: GameMode
  onKind: (kind: GameMode) => void
  /** Keeps a signed-in player's new piece in their account. */
  onPiece: (piece: string) => void
  onResult: (won: boolean) => void
  /** Tells the account about this game: first that it began, then how it ended. */
  onPlay?: (game: string, won?: boolean) => void
  onLeave: () => void
}

export function OnlineMatch(props: MatchProps) {
  return <Match key={`${props.code}:${props.name}:${props.host}`} {...props} />
}

function Match({ code, name, host, theme, onTheme, sound, onSound, me, wins, kind, onKind, onPiece, onResult, onPlay, onLeave }: MatchProps) {
  const net = useP2PRoom({ room: code, name, host })
  const [dress, setDress] = useState<Partial<Dress>>(() => (me ? { seat: me.seat, piece: me.piece } : rememberedDress()))
  const dressedRef = useRef(false)
  /** What the host picked, on a guest's phone. */
  const [hosted, setHosted] = useState<GameMode>("classic")
  const [tally, setTally] = useState({ cue: 0, wins: 0 })
  const [about, setAbout] = useState<string | null>(null)
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [shake, setShake] = useState(false)
  const stateRef = useRef(state)
  // Starts from the clock, so guests still listen to a host who refreshed the page.
  const seqRef = useRef(Date.now())
  const seenRef = useRef(0)
  const heardRef = useRef(new Set<number>())
  const soundRef = useRef(sound)
  const joinedRef = useRef(false)
  const lookRef = useRef(splitTheme(theme).look)
  const [netRoll, setNetRoll] = useState({ id: 0, value: 1 })
  const [asked, setAsked] = useState<{ turn: string; card?: boolean } | null>(null)
  const [answered, setAnswered] = useState<string | null>(null)
  const reactions = useReactions()
  const reactedRef = useRef(0)
  const syncedRef = useRef(new Set<string>())
  const starterRef = useRef(0)
  // An account can take a moment to load. Its piece is used unless another one was picked here by then.
  useEffect(() => {
    if (me && !dressedRef.current) setDress({ seat: me.seat, piece: me.piece })
  }, [me?.seat, me?.piece])
  const piece = earned(dress.piece, wins)
  useEffect(() => net.setDress({ seat: dress.seat, piece, rules: RULES_VERSION }), [net.setDress, dress.seat, piece])

  useFinishedGame(state, (finished) => {
    const won = resultFor(finished, (player) => player.id === net.selfId)
    if (won === null) return
    onResult(won)
    if (won) setTally({ cue: finished.cues.at(-1)?.id ?? 0, wins: wins + 1 })
    if (finished.game) onPlay?.(finished.game, won)
  })
  const playing = state.phase.type !== "setup" && state.players.some((player) => player.id === net.selfId && player.kind === "human") ? state.game : undefined
  const reports = onPlay !== undefined
  useEffect(() => {
    if (playing) onPlay?.(playing)
  }, [playing, reports])

  stateRef.current = state
  soundRef.current = sound
  lookRef.current = splitTheme(theme).look

  const hear = (cue: { id: number; kind: string }) => {
    if (heardRef.current.has(cue.id)) return
    heardRef.current.add(cue.id)
    if (soundRef.current && makesSound(cue.kind)) playCue(cue.kind, lookRef.current)
    if (cue.kind === "snake" || cue.kind === "win") buzz(cue.kind)
    if (cue.kind === "sent") buzz("snake")
  }

  const animating = isMoving(state.phase)

  useEffect(() => {
    if (!animating) return
    let frame = 0
    let last = performance.now()
    const loop = (now: number) => {
      const raw = (now - last) / 1000
      last = now
      const dt = raw > 0.25 ? raw : Math.min(0.05, raw)
      // Never fast: the host sets the pace for everyone, so one phone's motion setting must not cut a roll short.
      dispatch({ type: "tick", dt, fast: false, coast: !host })
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [animating, host])

  const commitKey = `${state.phase.type}:${state.current}:${state.banner}:${state.players.map((player) => `${player.pos}${player.kind}`).join(".")}:${state.cues.at(-1)?.id ?? 0}:${state.phase.type === "ask" ? state.phase.waiting.join() : ""}`

  useEffect(() => {
    if (!host) return
    const current = stateRef.current
    if (current.phase.type === "setup" || isMoving(current.phase)) return
    seqRef.current += 1
    net.send({ t: "state", seq: seqRef.current, state: current } satisfies Wire)
  }, [host, commitKey, net.send])

  useEffect(() => {
    if (!host || !animating) return
    const sendMotion = () => {
      const current = stateRef.current
      // The move can end just before this timer stops. Guests get the finished turn as a whole state instead.
      if (!isMoving(current.phase)) return
      seqRef.current += 1
      net.broadcast({
        t: "motion",
        seq: seqRef.current,
        players: current.players,
        phase: current.phase,
        banner: current.banner,
        cue: audibleCue(current),
        roll: lastRoll(current),
        seed: current.seed,
      } satisfies Wire)
    }
    sendMotion()
    const timer = window.setInterval(sendMotion, 50)
    return () => window.clearInterval(timer)
  }, [host, animating, net.broadcast])

  useEffect(() => {
    if (!host || state.phase.type === "setup") return
    for (const peer of net.peers) {
      if (peer.connectionState !== "connected") {
        syncedRef.current.delete(peer.id)
        continue
      }
      if (syncedRef.current.has(peer.id)) continue
      syncedRef.current.add(peer.id)
      seqRef.current += 1
      net.send({ t: "state", seq: seqRef.current, state: stateRef.current } satisfies Wire, peer.id)
    }
  }, [host, net.peers, net.send, state.phase.type])

  useEffect(() => {
    return net.onMessage((from, data) => {
      const msg = parseWire(data)
      if (!msg) return
      if (msg.t === "react") {
        reactions.show(msg.id, msg.by, msg.emoji)
        return
      }
      if (host) {
        // In the middle of a move there is no need: the finished turn goes out to everyone in a moment.
        if (msg.t === "catchup" && stateRef.current.phase.type !== "setup" && !isMoving(stateRef.current.phase)) {
          seqRef.current += 1
          net.send({ t: "state", seq: seqRef.current, state: stateRef.current } satisfies Wire, from)
        }
        if (msg.t === "play") {
          const now = stateRef.current
          const player = now.players[now.current]
          if (msg.turn === turnKey(now) && player?.id === from && player.kind === "human" && canPlay(now)) {
            dispatch({ type: "play", card: msg.card, target: msg.target })
          }
          return
        }
        if (msg.t === "answer") {
          const now = stateRef.current
          const who = now.players.findIndex((player) => player.id === from && player.kind === "human")
          if (who >= 0 && msg.turn === turnKey(now)) dispatch({ type: "answer", who, nope: msg.nope })
          return
        }
        if (msg.t !== "roll" || (msg.turn !== undefined && msg.turn !== turnKey(stateRef.current))) return
        const current = stateRef.current
        const player = current.players[current.current]
        if (current.phase.type === "turn" && player?.id === from && player.kind === "human") {
          dispatch({ type: "roll", value: rollDie() })
        }
        return
      }
      // A message that took a slower road can arrive after newer ones. Using it would spin the die again.
      if (msg.t === "lobby") {
        setHosted(msg.mode)
        return
      }
      if ((msg.t !== "state" && msg.t !== "motion") || msg.seq <= seenRef.current) return
      const rolled = msg.t === "state" ? lastRoll(msg.state) : msg.roll
      if (rolled) setNetRoll((prev) => (prev.id === rolled.id && prev.value === rolled.value ? prev : rolled))
      if (msg.t === "state" && lastRoll(msg.state).id === 0) heardRef.current.clear()
      if (msg.t === "motion" && msg.cue) hear(msg.cue)
      const next = applyNet(stateRef.current, seenRef.current, msg)
      // Counts as seen even when it changes nothing here, or an older message could still get in after it.
      seenRef.current = msg.seq
      if (!next) return
      // The next message can come before the screen is drawn again, and builds on this one.
      stateRef.current = next.state
      dispatch({ type: "sync", state: next.state })
    })
  }, [host, net.onMessage, reactions.show])

  // After a refresh the host may not notice that this phone was gone, so ask for the game. A few tries, since the
  // connection may still be opening. In a room that hasn't started nobody answers.
  const outside = state.phase.type === "setup"
  useEffect(() => {
    if (host || !outside || !net.joined) return
    let tries = 0
    const ask = () => {
      tries += 1
      net.send({ t: "catchup" } satisfies Wire)
      if (tries >= 5) window.clearInterval(timer)
    }
    const timer = window.setInterval(ask, 1500)
    ask()
    return () => window.clearInterval(timer)
  }, [host, outside, net.joined, net.send])

  useEffect(() => {
    if (state.phase.type === "setup") return
    // Coming back in the middle of a game, everything so far has been heard.
    if (!joinedRef.current && state.cues.length > 2) for (const cue of state.cues) heardRef.current.add(cue.id)
    joinedRef.current = true
    for (const cue of state.cues) hear(cue)
  }, [state.cues])

  const snakeId = [...state.cues].reverse().find((cue) => cue.kind === "snake")?.id ?? 0
  useEffect(() => {
    if (!snakeId) return
    setShake(true)
    const timer = window.setTimeout(() => setShake(false), 460)
    return () => window.clearTimeout(timer)
  }, [snakeId])

  const current = state.players[state.current]
  useEffect(() => {
    if (!host || state.phase.type !== "turn" || current?.kind !== "house") return
    const timer = window.setTimeout(() => {
      const card = botCard(state)
      dispatch(card ? { type: "play", ...card } : { type: "roll", value: rollDie() })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [host, state.phase, state.current, current?.kind])

  const ask = state.phase.type === "ask" ? turnKey(state) : null
  useEffect(() => {
    const phase = state.phase
    if (!host || phase.type !== "ask") return
    const bot = phase.waiting.find((index) => state.players[index]?.kind === "house")
    if (bot === undefined) return
    const timer = window.setTimeout(() => dispatch({ type: "answer", who: bot, nope: botStops(state, bot) }), 1100)
    return () => window.clearTimeout(timer)
  }, [host, state.phase])
  useEffect(() => {
    if (!host || !ask) return
    const timer = window.setTimeout(() => {
      const now = stateRef.current
      if (now.phase.type !== "ask" || turnKey(now) !== ask) return
      for (const who of now.phase.waiting) dispatch({ type: "answer", who, nope: false })
    }, NOPE_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [host, ask])

  const seenLive = useRef(new Set<string>())
  useEffect(() => {
    for (const peer of net.peers) {
      if (peer.connectionState === "connected") seenLive.current.add(peer.id)
    }
  }, [net.peers])

  useEffect(() => {
    if (!host || state.phase.type !== "turn") return
    const player = state.players[state.current]
    if (!player?.id || player.kind !== "human" || player.id === net.selfId) return
    const peer = net.peers.find((item) => item.id === player.id)
    if (peer && peer.connectionState !== "closed" && peer.connectionState !== "failed") return
    if (!peer && !seenLive.current.has(player.id)) return
    const players = state.players.map((seat, index) =>
      index === state.current ? { ...seat, kind: "house" as const } : seat,
    )
    dispatch({
      type: "sync",
      state: { ...state, players, banner: `${player.name} left — rolling for them` },
    })
  }, [host, net.peers, net.selfId, state])

  const lobby = state.phase.type === "setup"
  const mine = isMyTurn(state, net.selfId)
  const connected = net.peers.filter((peer) => peer.connectionState === "connected")
  const others = net.peers.map((peer) => ({ id: peer.id, name: peer.name, seat: peer.seat, piece: peer.piece }))
  const self = { id: net.selfId, name, seat: dress.seat, piece }
  const roster = playersFrom(net.full ? others : inOrder(self, others, net.place))
  const given = roster.find((player) => player.id === net.selfId)?.seat
  // Keeps the color this phone was given, so it doesn't jump to another one when somebody ahead picks a new one.
  const settled = lobby && net.joined && net.place >= 0 && !net.full
  useEffect(() => {
    if (!settled || !given || given === dress.seat) return
    const timer = window.setTimeout(() => setDress((now) => ({ ...now, seat: given })), 600)
    return () => window.clearTimeout(timer)
  }, [settled, given, dress.seat])

  // Guests see which game the host has picked, also those who come in later.
  const room = connected.map((peer) => peer.id).join()
  useEffect(() => {
    if (host && lobby && room) net.send({ t: "lobby", mode: kind } satisfies Wire)
  }, [host, lobby, room, kind, net.send])
  /** A phone that still has an older page open can't follow a Reloaded game with the cards of today. */
  const old = connected.find((peer) => (peer.rules ?? 0) < RULES_VERSION)
  // Everyone is without a version for a moment after they connect.
  const [stale, setStale] = useState(false)
  useEffect(() => {
    setStale(false)
    if (!old) return
    const timer = window.setTimeout(() => setStale(true), 4000)
    return () => window.clearTimeout(timer)
  }, [old?.id])

  useEffect(() => {
    if (!host || state.phase.type !== "turn") return
    if (state.players.some((player) => player.pos !== 0)) return
    const ids = new Set(state.players.map((player) => player.id))
    const arrived = roster.filter((player) => player.id && !ids.has(player.id))
    if (arrived.length === 0 || state.players.length + arrived.length > 6) return
    const players = roster.slice(0, 6).map((player) => {
      const existing = state.players.find((seat) => seat.id === player.id)
      if (existing) return { ...existing, name: player.name, seat: player.seat, piece: player.piece }
      const cards = state.seed === undefined ? undefined : [drawCard(state.seed, -1 - state.players.length)]
      return { ...player, kind: "human" as const, pos: 0, cards }
    })
    const current = Math.min(state.current, Math.max(0, players.length - 1))
    dispatch({
      type: "sync",
      state: { ...state, players, current, phase: { type: "turn" }, banner: `${players[current]?.name ?? "Player"} to play` },
    })
  }, [host, roster, state])
  const rolled = host ? lastRoll(state) : netRoll

  const turn = state.phase.type === "turn" && current?.kind === "human" ? turnKey(state) : null
  const secondsLeft = useSecondsLeft(turn, TURN_SECONDS)
  const nopeLeft = useSecondsLeft(ask, NOPE_SECONDS)
  const myPlace = state.players.findIndex((player) => player.id === net.selfId && player.kind === "human")
  const mayStop = ask !== null && ask !== answered && state.phase.type === "ask" && state.phase.waiting.includes(myPlace)

  useEffect(() => {
    if (!host || !turn) return
    const timer = window.setTimeout(() => {
      if (turnKey(stateRef.current) === turn) dispatch({ type: "roll", value: rollDie() })
    }, TURN_SECONDS * 1000)
    return () => window.clearTimeout(timer)
  }, [host, turn])

  useEffect(() => {
    if (mine) buzz("turn")
  }, [mine, turn])

  useEffect(() => {
    if (!asked) return
    const timer = window.setTimeout(() => setAsked(null), ASK_MS)
    return () => window.clearTimeout(timer)
  }, [asked])
  useEffect(() => {
    if (!turn) setAsked(null)
  }, [turn])
  const asking = asked !== null && asked.turn === turn

  useEffect(() => {
    if (mayStop) buzz("turn")
  }, [mayStop])
  // If the host never got the answer, the question comes back.
  useEffect(() => {
    if (!answered) return
    const timer = window.setTimeout(() => setAnswered(null), ASK_MS)
    return () => window.clearTimeout(timer)
  }, [answered])

  const start = () => {
    if (!host || roster.length < 2) return
    const players: Player[] = roster.map((player) => ({ ...player, kind: "human", pos: 0 }))
    const first = fairInt(players.length)
    starterRef.current = first
    dispatch({ type: "start", players, exact: true, first, game: gameNumber(), mode: kind, seed: newSeed() })
  }

  const play = (card: Card, target?: number) => {
    unlockAudio()
    if (host) {
      if (mine) dispatch({ type: "play", card, target })
      return
    }
    if (!mine || !turn || asking) return
    setAsked({ turn, card: true })
    net.send({ t: "play", turn, card, target } satisfies Wire)
  }

  const answer = (nope: boolean) => {
    unlockAudio()
    if (!mayStop || !ask) return
    if (host) {
      dispatch({ type: "answer", who: myPlace, nope })
      return
    }
    setAnswered(ask)
    net.send({ t: "answer", turn: ask, nope } satisfies Wire)
  }

  const roll = () => {
    unlockAudio()
    if (host) {
      if (!mine) return
      dispatch({ type: "roll", value: rollDie() })
      return
    }
    if (!mine || !turn || asking) return
    setAsked({ turn })
    net.send({ t: "roll", turn } satisfies Wire)
  }

  const react = (emoji: Reaction) => {
    const now = Date.now()
    if (now - reactedRef.current < REACT_GAP_MS) return
    reactedRef.current = now
    const id = `${net.selfId}-${now}`
    reactions.show(id, net.selfId, emoji)
    net.send({ t: "react", id, by: net.selfId, emoji } satisfies Wire)
  }

  const soundButton = (
    <button
      type="button"
      className="icon-btn"
      aria-pressed={sound}
      aria-label={sound ? "Mute sound" : "Turn sound on"}
      onClick={() => {
        unlockAudio()
        onSound()
      }}
    >
      {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
    </button>
  )
  const nameFor = (id: string | undefined, known: string) => (id && net.blocked.includes(id) ? "Blocked player" : known)
  const sheet = about ? (
    <PlayerSheet
      name={net.peers.find((peer) => peer.id === about)?.name ?? state.players.find((player) => player.id === about)?.name ?? "Player"}
      room={code}
      muted={net.muted.includes(about)}
      blocked={net.blocked.includes(about)}
      onMute={() => net.toggleMute(about)}
      onBlock={() => net.toggleBlock(about)}
      onRemove={
        host && net.peers.some((peer) => peer.id === about)
          ? () => {
              net.remove(about)
              setAbout(null)
            }
          : undefined
      }
      onClose={() => setAbout(null)}
    />
  ) : null
  const micButton = <MicButton on={net.mic} toggle={() => net.setMic(!net.mic)} />

  if (net.out) {
    return (
      <main className="shell">
        <div className="screen screen-plain">
          <div className="screen-body">
            <h1 className="text-[2.35rem]">You’re out of this room</h1>
            <p className="text-muted">The host removed you.</p>
            <button type="button" className="btn" onClick={onLeave}>
              Back to the start
            </button>
          </div>
        </div>
      </main>
    )
  }

  if (lobby) {
    const before = roster.findIndex((player) => player.id === net.selfId)
    const taken = (seat: Seat) => roster.slice(0, Math.max(0, before)).some((player) => player.seat === seat)
    return (
      <main className="shell">
        <div className="screen screen-plain">
          <div className="screen-head">
            <LeaveButton onLeave={onLeave} />
            <div className="tools">
              {soundButton}
              {micButton}
            </div>
          </div>
          <div className="screen-body">
            <div className="room-top">
              <div>
                <p className="text-muted">Room code</p>
                <h1 className="room-code" data-testid="room-code">
                  {code}
                </h1>
              </div>
              <p className="text-muted">
                {!net.joined
                  ? "Connecting…"
                  : net.full
                    ? "This room is full, but you can watch."
                  : host || net.peers.some((peer) => peer.id === hostPeerId(code))
                    ? roster.length < 6 ? `${roster.length} of 6 here. Others can still join.` : "6 of 6 here. The room is full."
                    : "Looking for this room. The host needs to have it open."}
              </p>
              <ShareButton
                className="btn btn-invite"
                label="Invite friends"
                text="Play Saap Seedhi with me. Tap to join my room:"
                url={inviteAddress(code)}
              />
            </div>
            <ul className="card">
              {roster.map((player) => {
                const peer = net.peers.find((item) => item.id === player.id)
                const here = player.id === net.selfId
                const ok = here || peer?.connectionState === "connected"
                const id = player.id
                return (
                  <li key={player.id} className="player-row">
                    {here ? (
                      <PieceButton
                        seat={player.seat}
                        piece={piece}
                        name={player.name}
                        wins={wins}
                        taken={taken}
                        onPick={(change) => {
                          dressedRef.current = true
                          setDress((now) => ({ ...now, ...change }))
                          rememberDress(change)
                          if (change.piece) onPiece(change.piece)
                        }}
                      />
                    ) : (
                      <span className="coin-btn">
                        <Coin seat={player.seat} name={nameFor(id, player.name)} piece={player.piece} />
                      </span>
                    )}
                    <FitText text={nameFor(id, player.name)} className="flex-1 font-semibold" />
                    {!here && id ? <MoreButton name={nameFor(id, player.name)} onOpen={() => setAbout(id)} /> : null}
                    <span className="pl-3 pr-4 text-muted">{here ? "You" : ok ? "Here" : "Connecting"}</span>
                  </li>
                )
              })}
            </ul>
            <ModePicker value={host ? kind : hosted} onChange={host ? onKind : undefined} />
            <div className="card">
              <LookRow value={theme} onChange={onTheme} />
            </div>
          </div>
          <div className="screen-foot">
            {host && old && stale && kind === "reloaded" ? (
              <p className="pb-2 text-center text-sm" role="status">
                {nameFor(old.id, old.name)} has an older version open. Ask them to refresh the page, or play Classic.
              </p>
            ) : null}
            {host ? (
              <button type="button" className="btn" disabled={connected.length < 1 || (kind === "reloaded" && old !== undefined)} onClick={start}>
                {connected.length < 1 ? "Waiting for players" : `Start game with ${roster.length}`}
              </button>
            ) : (
              <p className="text-center text-muted">Waiting for the host to start.</p>
            )}
          </div>
          {sheet}
        </div>
      </main>
    )
  }

  const again = (next: GameMode) => {
    const first = (starterRef.current + 1) % Math.max(1, state.players.length)
    starterRef.current = first
    onKind(next)
    dispatch({ type: "rematch", first, game: gameNumber(), mode: next, seed: newSeed() })
  }
  const otherKind: GameMode = modeOf(state) === "classic" ? "reloaded" : "classic"
  const seat = state.players.findIndex((player) => player.id === net.selfId)

  return (
    <>
    <Table
      state={hideNames(state, net.blocked)}
      look={splitTheme(theme).look}
      shake={shake}
      selfId={net.selfId}
      die={{ value: rolled.value, rollKey: rolled.id, waiting: asking }}
      action={
        state.phase.type === "won"
          ? host
            ? { label: "Rematch", onClick: () => again(modeOf(state)) }
            : { label: "Waiting for host" }
          : animating || asking
            ? { label: asking && asked.card ? "Playing" : state.phase.type === "rolling" || asking ? "Rolling" : "Moving" }
            : mine
              ? { label: secondsLeft ? `Tap to roll · ${secondsLeft}` : "Tap to roll", roll: true, onClick: roll }
              : { label: secondsLeft ? `Rolls in ${secondsLeft}` : "Waiting" }
      }
      also={host && !(otherKind === "reloaded" && old) ? { label: otherKind === "reloaded" ? "Play Reloaded" : "Play Classic", onClick: () => again(otherKind) } : undefined}
      hand={seat < 0 ? undefined : { who: seat, live: mine && !asking, onPlay: play }}
      nope={mayStop ? { who: myPlace, named: false, seconds: nopeLeft, onAnswer: answer } : undefined}
      winnerWins={tally.cue === state.cues.at(-1)?.id ? tally.wins : undefined}
      left={
        <>
          <LeaveButton onLeave={onLeave} />
          <span className="shrink-0 text-muted">
            <span className="max-[24rem]:hidden">Room </span>
            {code}
          </span>
        </>
      }
      right={
        <>
          <ReactButton onPick={react} />
          {soundButton}
          {micButton}
        </>
      }
      reactions={reactions.shown.filter((item) => !net.blocked.includes(item.by) && state.players.some((player) => player.id === item.by))}
      others={{
        quiet: [...net.muted, ...net.blocked],
        open: setAbout,
      }}
    />
    {sheet}
    </>
  )
}

/** Counts down the end of a turn. Null until the last few seconds. */
function useSecondsLeft(turn: string | null, total: number): number | null {
  const [left, setLeft] = useState<number | null>(null)
  useEffect(() => {
    setLeft(null)
    if (!turn) return
    const ends = Date.now() + total * 1000
    const timer = window.setInterval(() => {
      const seconds = Math.ceil((ends - Date.now()) / 1000)
      setLeft(seconds > WARN_SECONDS ? null : Math.max(1, seconds))
    }, 250)
    return () => window.clearInterval(timer)
  }, [turn, total])
  return turn ? left : null
}

function MoreButton({ name, onOpen }: { name: string; onOpen: () => void }) {
  return (
    <button type="button" className="quiet-btn" aria-label={`Mute, report or block ${name}`} onClick={onOpen}>
      <Ellipsis size={16} />
    </button>
  )
}

function MicButton({ on, toggle }: { on: boolean; toggle: () => void }) {
  return (
    <button
      type="button"
      className={on ? "icon-btn icon-btn-on" : "icon-btn"}
      aria-pressed={on}
      aria-label={on ? "Turn microphone off" : "Turn microphone on"}
      onClick={() => {
        unlockAudio()
        toggle()
      }}
    >
      {on ? <Mic size={18} /> : <MicOff size={18} />}
    </button>
  )
}

function audibleCue(state: GameState): SoundCue | null {
  for (let i = state.cues.length - 1; i >= 0; i--) {
    const cue = state.cues[i]
    if (makesSound(cue.kind)) return { id: cue.id, kind: cue.kind }
  }
  return null
}

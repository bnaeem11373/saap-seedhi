import { useEffect, useReducer, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, Mic, MicOff, Volume2, VolumeX } from "lucide-react"
import { playCue, unlockAudio } from "@/game/audio"
import { fairInt, rollDie } from "@/game/die"
import { initialState, reducer, type GameState, type Player } from "@/game/machine"
import {
  applyNet,
  isMyTurn,
  makeCode,
  normalizeCode,
  parseWire,
  playersFromPeers,
  type SoundCue,
  type Wire,
} from "@/game/online"
import type { Seat } from "@/game/rules"
import { useP2PRoom } from "@/lib/multiplayer/use-p2p-room"
import type { Look, ThemeId } from "@/game/themes"
import { resultFor } from "@/lib/account/profile"
import { useFinishedGame } from "./finished"
import { LeaveButton } from "./Leave"
import { rememberedName, rememberName } from "./name"
import { LookRow } from "./LookPicker"
import { ColorDot } from "./Setup"
import { Table } from "./Table"

export function OnlineEntry({
  tools,
  onBack,
  onJoin,
  theme,
  onTheme,
}: {
  tools: ReactNode
  onBack: () => void
  onJoin: (room: { code: string; name: string; host: boolean }) => void
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
}) {
  const [name, setName] = useState(rememberedName)
  const [code, setCode] = useState("")
  const readyName = name.trim().slice(0, 16)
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
          <h1 className="text-[2.35rem]">Play a friend</h1>
          <p className="text-muted">Host a room and read them the code, or join theirs.</p>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="font-semibold">Your name</span>
          <input
            className="field"
            value={name}
            maxLength={16}
            onChange={(event) => {
              setName(event.target.value)
              rememberName(event.target.value)
            }}
          />
        </label>
        <button
          type="button"
          className="btn"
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
            <button type="submit" className="btn btn-soft px-7" disabled={!readyName || readyCode.length < 4}>
              Join
            </button>
          </div>
        </div>
        <div className="card">
          <LookRow value={theme} onChange={onTheme} />
        </div>
      </div>
    </form>
  )
}

export function OnlineMatch({
  code,
  name,
  host,
  look,
  theme,
  onTheme,
  favorite,
  onResult,
  onLeave,
}: {
  code: string
  name: string
  host: boolean
  look: Look
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  favorite?: Seat
  onResult?: (won: boolean) => void
  onLeave: () => void
}) {
  return <Match key={`${code}:${name}:${host}`} code={code} name={name} host={host} look={look} theme={theme} onTheme={onTheme} favorite={favorite} onResult={onResult} onLeave={onLeave} />
}

function Match({
  code,
  name,
  host,
  look,
  theme,
  onTheme,
  favorite,
  onResult,
  onLeave,
}: {
  code: string
  name: string
  host: boolean
  look: Look
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  favorite?: Seat
  onResult?: (won: boolean) => void
  onLeave: () => void
}) {
  const net = useP2PRoom({ room: code, name, host })
  const [claim, setClaim] = useState<Seat | null>(null)
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [sound, setSound] = useState(true)
  const [shake, setShake] = useState(false)
  const stateRef = useRef(state)
  const seqRef = useRef(0)
  const seenRef = useRef(0)
  const heardRef = useRef(new Set<number>())
  const soundRef = useRef(true)
  const reduceRef = useRef(false)
  const [netRoll, setNetRoll] = useState<{ id: number; value: number } | null>(null)
  const syncedRef = useRef(new Set<string>())
  const starterRef = useRef(0)
  // Start with the account's favorite color until they pick another one in the lobby.
  useEffect(() => {
    if (!favorite || claim) return
    setClaim(favorite)
    net.setSeat(favorite)
  }, [favorite])

  useFinishedGame(state, (finished) => {
    const won = resultFor(finished, (player) => player.id === net.selfId)
    if (won !== null) onResult?.(won)
  })

  stateRef.current = state
  soundRef.current = sound

  const hear = (cue: { id: number; kind: string }) => {
    if (heardRef.current.has(cue.id)) return
    heardRef.current.add(cue.id)
    if (!soundRef.current || cue.kind === "note") return
    if (cue.kind === "dice" || cue.kind === "snake" || cue.kind === "ladder" || cue.kind === "win" || cue.kind === "bust") {
      playCue(cue.kind)
    }
  }

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => {
      reduceRef.current = media.matches
    }
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  const animating =
    state.phase.type === "rolling" || state.phase.type === "walking" || state.phase.type === "riding"

  useEffect(() => {
    if (!animating) return
    let frame = 0
    let last = performance.now()
    const loop = (now: number) => {
      const raw = (now - last) / 1000
      last = now
      const dt = raw > 0.25 ? raw : Math.min(0.05, raw)
      dispatch({ type: "tick", dt, fast: reduceRef.current, coast: !host })
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [animating, host])

  const commitKey = `${state.phase.type}:${state.current}:${state.banner}:${state.players.map((player) => `${player.pos}${player.kind}`).join(".")}:${state.cues.at(-1)?.id ?? 0}`

  useEffect(() => {
    if (!host) return
    const current = stateRef.current
    if (
      current.phase.type === "setup" ||
      current.phase.type === "rolling" ||
      current.phase.type === "walking" ||
      current.phase.type === "riding"
    ) {
      return
    }
    seqRef.current += 1
    net.send({ t: "state", seq: seqRef.current, state: current } satisfies Wire)
  }, [host, commitKey, net.send])

  useEffect(() => {
    if (!host || !animating) return
    const sendMotion = () => {
      const current = stateRef.current
      seqRef.current += 1
      net.broadcast({
        t: "motion",
        seq: seqRef.current,
        players: current.players,
        phase: current.phase,
        banner: current.banner,
        cue: audibleCue(current),
        face: dieFace(current),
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
      if (host) {
        if (msg.t !== "roll") return
        const current = stateRef.current
        const player = current.players[current.current]
        if (current.phase.type === "turn" && player?.id === from && player.kind === "human") {
          dispatch({ type: "roll", value: rollDie() })
        }
        return
      }
      if (!host && msg.t === "motion" && msg.cue?.kind === "dice" && typeof msg.face === "number") {
        const id = msg.cue.id
        const value = msg.face
        setNetRoll((prev) => (prev && prev.id === id && prev.value === value ? prev : { id, value }))
      }
      if (!host && msg.t === "motion" && msg.cue) hear(msg.cue)
      const next = applyNet(stateRef.current, seenRef.current, msg)
      if (!next) return
      seenRef.current = next.seen
      dispatch({ type: "sync", state: next.state })
    })
  }, [host, net.onMessage])

  useEffect(() => {
    const arm = () => unlockAudio()
    window.addEventListener("pointerdown", arm)
    return () => window.removeEventListener("pointerdown", arm)
  }, [])

  useEffect(() => {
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
      dispatch({ type: "roll", value: rollDie() })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [host, state.phase, state.current, current?.kind])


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
  const roster = playersFromPeers(
    { id: net.selfId, name, seat: claim ?? undefined },
    net.peers.map((peer) => ({ id: peer.id, name: peer.name, seat: peer.seat })),
  )

  useEffect(() => {
    if (!host || state.phase.type !== "turn") return
    if (state.players.some((player) => player.pos !== 0)) return
    const ids = new Set(state.players.map((player) => player.id))
    const arrived = roster.filter((player) => player.id && !ids.has(player.id))
    if (arrived.length === 0 || state.players.length + arrived.length > 6) return
    const players = roster.slice(0, 6).map((player) => {
      const existing = state.players.find((seat) => seat.id === player.id)
      return existing ? { ...existing, name: player.name, seat: player.seat } : { ...player, kind: "human" as const, pos: 0 }
    })
    const current = Math.min(state.current, Math.max(0, players.length - 1))
    dispatch({
      type: "sync",
      state: { ...state, players, current, phase: { type: "turn" }, banner: `${players[current]?.name ?? "Player"} to play` },
    })
  }, [host, roster, state])
  const localRollId = diceCueId(state)
  const rollKey = Math.max(localRollId, netRoll?.id ?? 0)
  const dieValue =
    state.phase.type === "rolling"
      ? state.phase.value
      : netRoll && netRoll.id > localRollId
        ? netRoll.value
        : lastDie(state)

  const start = () => {
    if (!host || roster.length < 2) return
    const players: Player[] = roster.map((player) => ({ ...player, kind: "human", pos: 0 }))
    const first = fairInt(players.length)
    starterRef.current = first
    dispatch({ type: "start", players, exact: true, first })
  }

  const roll = () => {
    unlockAudio()
    if (host) {
      if (!mine) return
      dispatch({ type: "roll", value: rollDie() })
      return
    }
    net.send({ t: "roll" } satisfies Wire)
  }

  const soundButton = (
    <button
      type="button"
      className="icon-btn"
      aria-pressed={sound}
      aria-label={sound ? "Mute sound" : "Turn sound on"}
      onClick={() => {
        unlockAudio()
        setSound((on) => !on)
      }}
    >
      {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
    </button>
  )
  const micButton = <MicButton on={net.mic} toggle={() => net.setMic(!net.mic)} />

  if (lobby) {
    const taken = (seat: Seat) => roster.some((player) => player.id !== net.selfId && player.seat === seat)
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
            <div>
              <p className="text-muted">Room code</p>
              <h1 className="text-[3.4rem] tracking-[0.12em]" data-testid="room-code">
                {code}
              </h1>
              <p className="text-muted">{net.joined ? `${roster.length} of 6 here. Others can still join.` : "Connecting…"}</p>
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
                      <ColorDot
                        seat={player.seat}
                        taken={taken}
                        onPick={(seat) => {
                          setClaim(seat)
                          net.setSeat(seat)
                        }}
                      />
                    ) : (
                      <span className="color-btn">
                        <span style={{ background: `var(--color-seat-${player.seat})` }} />
                      </span>
                    )}
                    <span className="min-w-0 flex-1 truncate font-semibold">{player.name}</span>
                    {!here && id ? <QuietButton muted={net.muted.includes(id)} toggle={() => net.toggleMute(id)} /> : null}
                    <span className="pl-3 pr-4 text-muted">{here ? "You" : ok ? "Here" : "Connecting"}</span>
                  </li>
                )
              })}
            </ul>
            <div className="card">
              <LookRow value={theme} onChange={onTheme} />
            </div>
          </div>
          <div className="screen-foot">
            {host ? (
              <button type="button" className="btn" disabled={connected.length < 1} onClick={start}>
                {connected.length < 1 ? "Waiting for players" : `Start game with ${roster.length}`}
              </button>
            ) : (
              <p className="text-center text-muted">Waiting for the host to start.</p>
            )}
          </div>
        </div>
      </main>
    )
  }

  const rematch = () => {
    const first = (starterRef.current + 1) % Math.max(1, state.players.length)
    starterRef.current = first
    dispatch({ type: "rematch", first })
  }

  return (
    <Table
      look={look}
      state={state}
      shake={shake}
      selfId={net.selfId}
      die={{ value: dieValue, rollKey }}
      action={
        state.phase.type === "won"
          ? host
            ? { label: "Rematch", onClick: rematch }
            : { label: "Waiting for host" }
          : mine && !animating
            ? { label: "Roll", roll: true, onClick: roll }
            : { label: animating ? "Moving" : "Waiting" }
      }
      left={
        <>
          <LeaveButton onLeave={onLeave} />
          <span className="truncate text-muted">Room {code}</span>
        </>
      }
      right={
        <>
          {soundButton}
          {micButton}
        </>
      }
      extra={(player) =>
        player.id && player.id !== net.selfId && player.kind !== "house" ? (
          <QuietButton muted={net.muted.includes(player.id)} toggle={() => player.id && net.toggleMute(player.id)} />
        ) : null
      }
    />
  )
}

function QuietButton({ muted, toggle }: { muted: boolean; toggle: () => void }) {
  return (
    <button
      type="button"
      className="quiet-btn"
      aria-pressed={muted}
      aria-label={muted ? "Hear this player again" : "Mute this player on your phone"}
      onClick={toggle}
    >
      {muted ? <VolumeX size={14} /> : <Volume2 size={14} />}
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

function diceCueId(state: GameState) {
  for (let i = state.cues.length - 1; i >= 0; i--) {
    if (state.cues[i].kind === "dice") return state.cues[i].id
  }
  return 0
}

function dieFace(state: GameState) {
  if (state.phase.type === "rolling") return state.phase.value
  return lastDie(state)
}

function audibleCue(state: GameState): SoundCue | null {
  for (let i = state.cues.length - 1; i >= 0; i--) {
    const cue = state.cues[i]
    if (cue.kind === "dice" || cue.kind === "snake" || cue.kind === "ladder" || cue.kind === "win" || cue.kind === "bust") {
      return { id: cue.id, kind: cue.kind }
    }
  }
  return null
}

function lastDie(state: GameState) {
  if (state.phase.type === "rolling") return state.phase.value
  for (let i = state.cues.length - 1; i >= 0; i--) {
    const match = state.cues[i].text.match(/rolled (\d)/)
    if (match) return Number(match[1])
  }
  return 1
}

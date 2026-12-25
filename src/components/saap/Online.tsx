import { useEffect, useReducer, useRef, useState } from "react"
import { Dices, Volume2, VolumeX } from "lucide-react"
import { playCue, unlockAudio } from "@/game/audio"
import { initialState, reducer, type GameState, type Player } from "@/game/machine"
import {
  applyNet,
  isMyTurn,
  makeCode,
  normalizeCode,
  parseWire,
  playersFromPeers,
  type Wire,
} from "@/game/online"
import { useP2PRoom } from "@/lib/multiplayer/use-p2p-room"
import { Board } from "./Board"
import { Dice } from "./Dice"
import { moverPoint } from "./motion"

export function OnlineEntry({
  onBack,
  onJoin,
}: {
  onBack: () => void
  onJoin: (room: { code: string; name: string; host: boolean }) => void
}) {
  const [name, setName] = useState("")
  const [code, setCode] = useState("")
  const readyName = name.trim().slice(0, 16)
  const readyCode = normalizeCode(code)

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        if (!readyName || readyCode.length < 4) return
        unlockAudio()
        onJoin({ code: readyCode, name: readyName, host: false })
      }}
    >
      <div>
        <p className="kicker">Online</p>
        <h2 className="font-sans text-2xl font-semibold leading-tight tracking-tight">Play a friend</h2>
        <p className="text-sm text-muted">Host a room and read them the code, or join theirs.</p>
      </div>
      <input
        value={name}
        maxLength={16}
        placeholder="Your name"
        aria-label="Your name"
        className="rounded-xl bg-bg px-3 py-2 text-fg ring-1 ring-line outline-none"
        onChange={(event) => setName(event.target.value)}
      />
      <button
        type="button"
        className="h-12 rounded-full bg-primary text-base font-semibold text-bg disabled:opacity-50"
        disabled={!readyName}
        onClick={() => {
          unlockAudio()
          onJoin({ code: makeCode(), name: readyName, host: true })
        }}
      >
        Host a room
      </button>
      <div className="flex gap-2">
        <input
          value={code}
          maxLength={4}
          placeholder="Code"
          aria-label="Room code"
          className="min-w-0 flex-1 rounded-xl bg-bg px-3 py-2 text-fg uppercase ring-1 ring-line outline-none"
          onChange={(event) => setCode(normalizeCode(event.target.value))}
        />
        <button
          type="submit"
          className="h-11 rounded-full border border-line px-4 text-sm font-semibold disabled:opacity-50"
          disabled={!readyName || readyCode.length < 4}
        >
          Join
        </button>
      </div>
      <button type="button" className="h-11 rounded-full text-sm text-muted" onClick={onBack}>
        Play on this screen
      </button>
    </form>
  )
}

export function OnlineMatch({
  code,
  name,
  host,
  onLeave,
}: {
  code: string
  name: string
  host: boolean
  onLeave: () => void
}) {
  return <Match key={`${code}:${name}:${host}`} code={code} name={name} host={host} onLeave={onLeave} />
}

function Match({
  code,
  name,
  host,
  onLeave,
}: {
  code: string
  name: string
  host: boolean
  onLeave: () => void
}) {
  const net = useP2PRoom({ room: code, name })
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [sound, setSound] = useState(true)
  const [shake, setShake] = useState(false)
  const stateRef = useRef(state)
  const seqRef = useRef(0)
  const seenRef = useRef(0)
  const playedRef = useRef(0)
  const reduceRef = useRef(false)
  const syncedRef = useRef(new Set<string>())
  stateRef.current = state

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
    if (!host || !animating) return
    let frame = 0
    let last = performance.now()
    const loop = (now: number) => {
      const raw = (now - last) / 1000
      last = now
      const dt = raw > 0.25 ? raw : Math.min(0.05, raw)
      dispatch({ type: "tick", dt, fast: reduceRef.current })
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
    const timer = window.setInterval(() => {
      const current = stateRef.current
      seqRef.current += 1
      net.broadcast({
        t: "motion",
        seq: seqRef.current,
        players: current.players,
        phase: current.phase,
        banner: current.banner,
      } satisfies Wire)
    }, 50)
    return () => window.clearInterval(timer)
  }, [host, animating, net.broadcast])

  useEffect(() => {
    if (!host || state.phase.type === "setup") return
    for (const peer of net.peers) {
      if (peer.connectionState !== "connected" || syncedRef.current.has(peer.id)) continue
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
          dispatch({ type: "roll", value: 1 + Math.floor(Math.random() * 6) })
        }
        return
      }
      const next = applyNet(stateRef.current, seenRef.current, msg)
      if (!next) return
      seenRef.current = next.seen
      dispatch({ type: "sync", state: next.state })
    })
  }, [host, net.onMessage])

  useEffect(() => {
    const fresh = state.cues.filter((cue) => cue.id > playedRef.current)
    if (fresh.length === 0) return
    playedRef.current = state.cues[state.cues.length - 1]?.id ?? playedRef.current
    if (!sound) return
    for (const cue of fresh) {
      if (cue.kind === "note") continue
      playCue(cue.kind)
    }
  }, [state.cues, sound])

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
      dispatch({ type: "roll", value: 1 + Math.floor(Math.random() * 6) })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [host, state.phase, state.current, current?.kind])

  useEffect(() => {
    if (!host || state.phase.type !== "turn") return
    const player = state.players[state.current]
    if (!player || player.kind !== "human" || player.id === net.selfId) return
    const peer = net.peers.find((item) => item.id === player.id)
    const gone = !peer || peer.connectionState === "failed" || peer.connectionState === "disconnected" || peer.connectionState === "closed"
    if (!gone) return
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
  const roster = playersFromPeers({ id: net.selfId, name }, net.peers.map((peer) => ({ id: peer.id, name: peer.name })))
  const dieValue = state.phase.type === "rolling" ? state.phase.value : lastDie(state)
  const log = state.cues.filter((cue) => cue.text).slice(-3).reverse()

  const start = () => {
    if (!host || roster.length < 2) return
    const players: Player[] = roster.map((player) => ({ ...player, kind: "human", pos: 0 }))
    dispatch({ type: "start", players, exact: true })
  }

  const roll = () => {
    unlockAudio()
    if (host) {
      if (!mine) return
      dispatch({ type: "roll", value: 1 + Math.floor(Math.random() * 6) })
      return
    }
    net.send({ t: "roll" } satisfies Wire)
  }

  return (
    <main className="min-h-dvh">
      <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-2 pt-2 sm:px-5 sm:pt-5">
        <div>
          <p className="kicker">Online</p>
          <h1 className="font-sans text-3xl font-bold leading-none tracking-tight text-fg">Saap Seedhi</h1>
        </div>
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full border border-line bg-bg text-fg"
          aria-pressed={sound}
          aria-label={sound ? "Mute sound" : "Turn sound on"}
          onClick={() => {
            unlockAudio()
            setSound((on) => !on)
          }}
        >
          {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
        </button>
      </header>
      <div className="stage">
        <Board
          players={lobby ? [] : state.players}
          active={lobby ? -1 : state.phase.type === "won" ? state.phase.who : state.current}
          mover={lobby ? null : moverPoint(state)}
          shake={shake}
        />
        <section className="panel flex flex-col gap-3">
          <div className="flex items-end justify-between gap-3">
            <div>
              <p className="kicker">Room</p>
              <p className="font-sans text-4xl font-bold tracking-[0.18em] text-fg" data-testid="room-code">
                {code}
              </p>
            </div>
            <p className="text-sm text-muted">{net.joined ? "Connected" : "Connecting…"}</p>
          </div>
          {lobby ? (
            <>
              <ul className="flex flex-col gap-1.5">
                {roster.map((player) => {
                  const peer = net.peers.find((item) => item.id === player.id)
                  const here = player.id === net.selfId
                  const ok = here || peer?.connectionState === "connected"
                  return (
                    <li key={player.id} className="flex items-center gap-2 rounded-xl px-2 py-2">
                      <span className={`size-3 shrink-0 rounded-full ${ok ? "bg-primary" : "bg-danger"}`} />
                      <span className="min-w-0 flex-1 truncate font-medium">{player.name}</span>
                      <span className="text-xs text-muted">{here ? "You" : ok ? "In" : "Connecting"}</span>
                    </li>
                  )
                })}
              </ul>
              {host ? (
                <button
                  type="button"
                  className="h-12 rounded-full bg-primary text-base font-semibold text-bg disabled:opacity-50"
                  disabled={connected.length < 1}
                  onClick={start}
                >
                  {connected.length < 1 ? "Waiting for a friend" : "Start match"}
                </button>
              ) : (
                <p className="text-sm text-muted">Waiting for the host to start.</p>
              )}
              <p className="text-sm text-muted">
                {net.peers.some((peer) => peer.connectionState === "failed")
                  ? "A direct link failed. Try the same Wi-Fi, or host again."
                  : "Read the code to the other phone."}
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="kicker">{state.phase.type === "won" ? "Winner" : "Now"}</p>
                  <h2 className="truncate font-sans text-2xl font-semibold leading-tight text-fg">
                    {state.phase.type === "won" ? state.players[state.phase.who]?.name : current?.name}
                  </h2>
                  <p className="min-h-6 text-sm text-muted" aria-live="polite">
                    {state.banner}
                  </p>
                </div>
                <Dice value={dieValue} spinning={state.phase.type === "rolling"} />
              </div>
              {state.phase.type === "won" && host ? (
                <button
                  type="button"
                  className="h-12 rounded-full bg-primary text-base font-semibold text-bg"
                  onClick={() => dispatch({ type: "rematch" })}
                >
                  Rematch
                </button>
              ) : (
                <button
                  type="button"
                  className={
                    mine
                      ? "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-bg"
                      : "inline-flex h-12 items-center justify-center gap-2 rounded-full border border-line text-base font-semibold disabled:opacity-70"
                  }
                  disabled={!mine || animating}
                  onClick={roll}
                >
                  <Dices size={18} />
                  {mine ? "Roll" : animating ? "Moving" : `Waiting for ${current?.name ?? "them"}`}
                </button>
              )}
              <ul className="flex flex-col gap-1.5">
                {state.players.map((player, index) => (
                  <li
                    key={player.id ?? player.seat}
                    className={
                      state.phase.type !== "won" && index === state.current
                        ? "flex items-center gap-2 rounded-xl bg-primary/10 px-2 py-2 ring-1 ring-primary/60"
                        : "flex items-center gap-2 rounded-xl px-2 py-2"
                    }
                  >
                    <span className="min-w-0 flex-1 truncate font-medium">
                      {player.name}
                      {player.id === net.selfId ? " (you)" : ""}
                    </span>
                    {player.kind === "house" ? (
                      <span className="text-xs font-semibold uppercase tracking-wide text-primary">Bot</span>
                    ) : null}
                    <span className="shrink-0 text-sm tabular-nums text-muted">{player.pos === 0 ? "Start" : player.pos}</span>
                  </li>
                ))}
              </ul>
              {log.length > 0 ? (
                <ul className="flex flex-col gap-1 text-sm text-muted">
                  {log.map((cue) => (
                    <li key={cue.id}>{cue.text}</li>
                  ))}
                </ul>
              ) : null}
            </>
          )}
          <button type="button" className="h-11 rounded-full border border-line text-sm" onClick={onLeave}>
            Leave room
          </button>
        </section>
      </div>
    </main>
  )
}

function lastDie(state: GameState) {
  if (state.phase.type === "rolling") return state.phase.value
  for (let i = state.cues.length - 1; i >= 0; i--) {
    const match = state.cues[i].text.match(/rolled (\d)/)
    if (match) return Number(match[1])
  }
  return 1
}

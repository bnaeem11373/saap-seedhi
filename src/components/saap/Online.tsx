import { useEffect, useReducer, useRef, useState } from "react"
import { Dices, Mic, MicOff, Volume2, VolumeX } from "lucide-react"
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
import { SEATS, type Seat } from "@/game/rules"
import { useP2PRoom } from "@/lib/multiplayer/use-p2p-room"
import { themeStyle, type ThemeId } from "@/game/themes"
import { Board } from "./Board"
import { resultFor } from "@/lib/account/profile"
import { Dice } from "./Dice"
import { useFinishedGame } from "./finished"
import { LeaveButton } from "./Leave"
import { rememberedName, rememberName } from "./name"
import { ThemePicker } from "./ThemePicker"
import { WinPop } from "./WinPop"
import { moverPoint } from "./motion"

export function OnlineEntry({
  onBack,
  onJoin,
  theme,
  onTheme,
}: {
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
      <ThemePicker value={theme} onChange={onTheme} />
      <input
        value={name}
        maxLength={16}
        placeholder="Your name"
        aria-label="Your name"
        className="rounded-xl bg-bg px-3 py-2 text-fg ring-1 ring-line outline-none"
        onChange={(event) => {
          setName(event.target.value)
          rememberName(event.target.value)
        }}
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
  theme,
  onTheme,
  favorite,
  onResult,
  onLeave,
}: {
  code: string
  name: string
  host: boolean
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  favorite?: Seat
  onResult?: (won: boolean) => void
  onLeave: () => void
}) {
  return <Match key={`${code}:${name}:${host}`} code={code} name={name} host={host} theme={theme} onTheme={onTheme} favorite={favorite} onResult={onResult} onLeave={onLeave} />
}

function Match({
  code,
  name,
  host,
  theme,
  onTheme,
  favorite,
  onResult,
  onLeave,
}: {
  code: string
  name: string
  host: boolean
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  favorite?: Seat
  onResult?: (won: boolean) => void
  onLeave: () => void
}) {
  const net = useP2PRoom({ room: code, name, host })
  const [claim, setClaim] = useState<Seat | null>(null)
  const [colorOpen, setColorOpen] = useState(false)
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
  const mineSeat = roster.find((player) => player.id === net.selfId)?.seat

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

  if (lobby) {
    const taken = (seat: Seat) => roster.some((player) => player.id !== net.selfId && player.seat === seat)
    return (
      <main
        className="shell"
        data-turn={mineSeat}
        style={{ ["--turn" as string]: `var(--color-seat-${mineSeat ?? "gold"})`, ...themeStyle(theme) }}
      >
        <header className="mx-auto flex w-full max-w-[32rem] items-center justify-between gap-3 px-3 pt-3">
          <div>
            <p className="kicker">Online</p>
            <h1 className="font-sans text-3xl font-bold leading-none tracking-tight text-fg">Saap Seedhi</h1>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <MicButton on={net.mic} toggle={() => net.setMic(!net.mic)} />
            <button
              type="button"
              className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-bg text-fg"
              aria-pressed={sound}
              aria-label={sound ? "Mute sound" : "Turn sound on"}
              onClick={() => {
                unlockAudio()
                setSound((on) => !on)
              }}
            >
              {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          </div>
        </header>
        <div className="settings">
          <div>
            <p className="kicker">Room</p>
            <p className="font-sans text-4xl font-bold tracking-[0.18em] text-fg" data-testid="room-code">
              {code}
            </p>
            <p className="text-sm text-muted">{net.joined ? "Connected" : "Connecting…"}</p>
          </div>
          <ul className="flex flex-col gap-1">
            {roster.map((player) => {
              const peer = net.peers.find((item) => item.id === player.id)
              const here = player.id === net.selfId
              const ok = here || peer?.connectionState === "connected"
              const id = player.id
              return (
                <li key={player.id} className="flex items-center gap-2 rounded-xl px-1 py-1">
                  {player.id === net.selfId ? (
                    <SeatDot
                      seat={player.seat}
                      open={colorOpen}
                      taken={taken}
                      onToggle={() => setColorOpen((open) => !open)}
                      onClose={() => setColorOpen(false)}
                      onPick={(seat) => {
                        setClaim(seat)
                        net.setSeat(seat)
                        setColorOpen(false)
                      }}
                    />
                  ) : (
                    <span
                      className="size-8 shrink-0 rounded-full"
                      style={{ background: `var(--color-seat-${player.seat})` }}
                    />
                  )}
                  <span className="min-w-0 flex-1 truncate font-medium">{player.name}</span>
                  {!here && id ? <QuietButton muted={net.muted.includes(id)} toggle={() => net.toggleMute(id)} /> : null}
                  <span className="text-xs text-muted">{here ? "You" : ok ? "In" : "Connecting"}</span>
                </li>
              )
            })}
          </ul>
          <ThemePicker value={theme} onChange={onTheme} />
          {host ? (
            <button
              type="button"
              className="h-12 rounded-full bg-primary text-base font-semibold text-bg disabled:opacity-50"
              disabled={connected.length < 1}
              onClick={start}
            >
              {connected.length < 1 ? "Waiting for players" : `Start match · ${roster.length}`}
            </button>
          ) : (
            <p className="text-sm text-muted">Waiting for the host to start.</p>
          )}
          <p className="text-sm text-muted">
            {roster.length} of 6 in this room. Others can still join with the code.
          </p>
          <LeaveButton label="Leave room" onLeave={onLeave} />
        </div>
      </main>
    )
  }

  const turnSeat = state.phase.type === "won" ? state.players[state.phase.who]?.seat : current?.seat
  const won = state.phase.type === "won"

  return (
    <main
      className="shell"
      data-turn={turnSeat}
      data-won={won ? "true" : undefined}
      style={{ ["--turn" as string]: `var(--color-seat-${turnSeat ?? "gold"})`, ...themeStyle(theme) }}
    >
      <header className="flex items-center justify-between gap-3 px-3 pt-2">
        <div className="min-w-0">
          <p className="kicker">Room {code}</p>
          <h1 className="font-sans text-xl font-bold leading-none tracking-tight text-fg">Saap Seedhi</h1>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <LeaveButton onLeave={onLeave} />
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
          <MicButton on={net.mic} toggle={() => net.setMic(!net.mic)} />
        </div>
      </header>
      <div className="play">
        <div className="play-board">
          <Board
            players={state.players}
            active={state.phase.type === "won" ? state.phase.who : state.current}
            mover={moverPoint(state)}
            shake={shake}
            champion={won}
            theme={theme}
          />
          {state.phase.type === "won" && turnSeat ? (
            <WinPop name={state.players[state.phase.who]?.name ?? "Winner"} seat={turnSeat} />
          ) : null}
        </div>
        <section className="dock">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="kicker">{state.phase.type === "won" ? "Winner" : "Now"}</p>
              <h2
                className={
                  won
                    ? "truncate font-sans text-3xl font-extrabold leading-none tracking-tight"
                    : "truncate font-sans text-xl font-bold leading-tight"
                }
                style={{ color: `var(--color-seat-${turnSeat ?? "gold"})` }}
              >
                {state.phase.type === "won" ? state.players[state.phase.who]?.name : current?.name}
              </h2>
            </div>
            <p className="min-w-0 flex-1 truncate text-right text-sm text-muted" aria-live="polite">
              {state.banner}
            </p>
          </div>
          <ul className="chip-row" data-count={state.players.length}>
            {state.players.map((player, index) => (
              <li
                key={player.id ?? `${player.seat}-${index}`}
                data-on={
                  (state.phase.type === "won" && index === state.phase.who) ||
                  (state.phase.type !== "won" && index === state.current)
                    ? "true"
                    : undefined
                }
                style={{ ["--seat" as string]: `var(--color-seat-${player.seat})` }}
                className="min-w-0"
              >
                <span className="flex items-center gap-1.5">
                  <span
                    className="size-3.5 shrink-0 rounded-full"
                    style={{ background: `var(--color-seat-${player.seat})` }}
                  />
                  <span className="min-w-0 flex-1 truncate text-sm font-semibold">
                    {player.name}
                    {player.id === net.selfId ? " (you)" : ""}
                  </span>
                  {player.id && player.id !== net.selfId && player.kind !== "house" ? (
                    <QuietButton muted={net.muted.includes(player.id)} toggle={() => player.id && net.toggleMute(player.id)} />
                  ) : null}
                </span>
                <span className="block text-sm font-medium tabular-nums text-fg">
                  {player.kind === "house" ? "Bot · " : ""}
                  {player.pos === 0 ? "Start" : player.pos}
                </span>
              </li>
            ))}
          </ul>
          <div className="flex items-center gap-2">
            <Dice value={dieValue} spinning={state.phase.type === "rolling"} rollKey={rollKey} />
            {state.phase.type === "won" && host ? (
              <button
                type="button"
                className="h-12 flex-1 rounded-full bg-primary text-base font-semibold text-bg"
                onClick={() => {
                  const first = (starterRef.current + 1) % Math.max(1, state.players.length)
                  starterRef.current = first
                  dispatch({ type: "rematch", first })
                }}
              >
                Rematch
              </button>
            ) : (
              <button
                type="button"
                className={
                  mine
                    ? "inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-bg"
                    : "inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-line text-base font-semibold disabled:opacity-70"
                }
                disabled={!mine || animating}
                onClick={roll}
              >
                <Dices size={18} />
                {mine ? "Roll" : animating ? "Moving" : `Waiting`}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}


function SeatDot({
  seat,
  open,
  taken,
  onToggle,
  onPick,
  onClose,
}: {
  seat: Seat
  open: boolean
  taken: (seat: Seat) => boolean
  onToggle: () => void
  onPick: (seat: Seat) => void
  onClose: () => void
}) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="size-8 shrink-0 rounded-full ring-2 ring-offset-2 ring-offset-bg ring-fg/80"
        style={{ background: `var(--color-seat-${seat})` }}
        aria-label={`Your color ${seat}`}
        aria-expanded={open}
        onClick={() => {
          const box = buttonRef.current?.getBoundingClientRect()
          if (!box) return
          const top = window.innerHeight - box.bottom < 88 ? box.top - 76 : box.bottom + 6
          setPlace({ top, left: box.left })
          onToggle()
        }}
      />
      {open && place ? (
        <>
          <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Close colors" onClick={onClose} />
          <span
            className="fixed z-40 grid w-[6.6rem] grid-cols-3 gap-1.5 rounded-2xl border border-line bg-surface p-2"
            style={{ top: place.top, left: place.left }}
          >
            {SEATS.map((option) => {
              const used = taken(option)
              return (
                <button
                  key={option}
                  type="button"
                  aria-label={option}
                  aria-pressed={option === seat}
                  disabled={used}
                  className={`size-6 justify-self-center rounded-full disabled:opacity-20 ${option === seat ? "ring-2 ring-fg ring-offset-2 ring-offset-surface" : ""}`}
                  style={{ background: `var(--color-seat-${option})` }}
                  onClick={() => onPick(option)}
                />
              )
            })}
          </span>
        </>
      ) : null}
    </>
  )
}

function QuietButton({ muted, toggle }: { muted: boolean; toggle: () => void }) {
  return (
    <button
      type="button"
      className="grid size-7 shrink-0 place-items-center rounded-full border border-line bg-bg text-fg"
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
      className={
        on
          ? "grid size-11 shrink-0 place-items-center rounded-full bg-primary text-bg"
          : "grid size-11 shrink-0 place-items-center rounded-full border border-line bg-bg text-fg"
      }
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

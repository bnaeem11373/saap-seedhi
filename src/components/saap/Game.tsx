import { useEffect, useReducer, useRef, useState } from "react"
import { Bot, Dices, RotateCcw, Users, Volume2, VolumeX } from "lucide-react"
import { playCue, unlockAudio } from "@/game/audio"
import {
  defaultRoster,
  initialState,
  reducer,
  type Player,
  type PlayerKind,
} from "@/game/machine"
import { SEATS, type Seat } from "@/game/rules"
import { Board } from "./Board"
import { Dice } from "./Dice"
import { moverPoint } from "./motion"

const MEMORY_KEY = "saap-seedhi-v1"

type Memory = {
  wins: Record<string, number>
  sound: boolean
  exact: boolean
}

const SEAT_CLASS: Record<Seat, string> = {
  gold: "bg-gold",
  jade: "bg-jade",
  coral: "bg-coral",
  ivory: "bg-parchment",
}

function loadMemory(): Memory | null {
  try {
    const raw = localStorage.getItem(MEMORY_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<Memory>
    return {
      wins: parsed.wins && typeof parsed.wins === "object" ? parsed.wins : {},
      sound: parsed.sound !== false,
      exact: parsed.exact !== false,
    }
  } catch {
    return null
  }
}

function saveMemory(memory: Memory) {
  try {
    localStorage.setItem(MEMORY_KEY, JSON.stringify(memory))
  } catch {
    /* ignore quota */
  }
}

function rollDie() {
  return 1 + Math.floor(Math.random() * 6)
}

export function SaapSeedhi() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [sound, setSound] = useState(true)
  const [ready, setReady] = useState(false)
  const [shake, setShake] = useState(false)
  const reduceRef = useRef(false)
  const playedRef = useRef(0)

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)")
    const apply = () => {
      reduceRef.current = media.matches
    }
    apply()
    media.addEventListener("change", apply)
    return () => media.removeEventListener("change", apply)
  }, [])

  useEffect(() => {
    const memory = loadMemory()
    if (memory) {
      dispatch({ type: "hydrate", exact: memory.exact, wins: memory.wins })
      setSound(memory.sound)
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    saveMemory({ wins: state.wins, sound, exact: state.exact })
  }, [ready, state.wins, state.exact, sound])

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
      dispatch({ type: "tick", dt, fast: reduceRef.current })
      frame = requestAnimationFrame(loop)
    }
    frame = requestAnimationFrame(loop)
    return () => cancelAnimationFrame(frame)
  }, [animating])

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
  const canRoll = state.phase.type === "turn" && current?.kind === "human"

  useEffect(() => {
    if (state.phase.type !== "turn" || current?.kind !== "house") return
    const timer = window.setTimeout(() => {
      unlockAudio()
      dispatch({ type: "roll", value: rollDie() })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [state.phase, state.current, current?.kind])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space") return
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
      if (!canRoll) return
      event.preventDefault()
      unlockAudio()
      dispatch({ type: "roll", value: rollDie() })
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [canRoll])

  const dieValue = state.phase.type === "rolling" ? state.phase.value : lastDie(state.cues)
  const spinning = state.phase.type === "rolling"
  const log = state.cues.filter((cue) => cue.text).slice(-3).reverse()
  const mover = moverPoint(state)
  const activeIndex = state.phase.type === "won" ? state.phase.who : state.phase.type === "setup" ? -1 : state.current

  return (
    <main className="min-h-dvh">
      <header className="mx-auto flex w-full max-w-[1120px] items-center justify-between gap-3 px-3 pt-3 sm:px-5 sm:pt-5">
        <div>
          <p className="text-xs font-medium uppercase tracking-widest text-gold">From the back of the Ludo board</p>
          <h1 className="font-display text-3xl leading-none text-parchment sm:text-4xl">Saap Seedhi</h1>
        </div>
        <button
          type="button"
          className="grid size-11 place-items-center rounded-full bg-ink text-parchment ring-1 ring-gold/40"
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
        <Board players={state.phase.type === "setup" ? [] : state.players} active={activeIndex} mover={mover} shake={shake} />
        <section className="panel flex flex-col gap-3">
          {state.phase.type === "setup" ? (
            <Setup
              initialPlayers={state.players}
              exact={state.exact}
              wins={state.wins}
              onStart={(players, exact) => {
                unlockAudio()
                dispatch({ type: "start", players, exact })
              }}
            />
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-xs font-medium uppercase tracking-widest text-gold">
                    {state.phase.type === "won" ? "Winner" : "Now"}
                  </p>
                  <h2 className="truncate font-display text-2xl leading-tight text-parchment">
                    {state.phase.type === "won"
                      ? state.players[state.phase.who]?.name
                      : current?.name}
                  </h2>
                  <p className="min-h-6 text-sm text-parchment/80" aria-live="polite">
                    {state.banner}
                  </p>
                </div>
                <Dice value={dieValue} spinning={spinning} />
              </div>
              {state.phase.type === "won" ? (
                <button
                  type="button"
                  className="h-12 rounded-full bg-gold text-base font-semibold text-ink"
                  onClick={() => dispatch({ type: "rematch" })}
                >
                  Rematch
                </button>
              ) : (
                <button
                  type="button"
                  className={
                    canRoll
                      ? "inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gold text-base font-semibold text-ink"
                      : "inline-flex h-12 items-center justify-center gap-2 rounded-full text-base font-semibold ring-1 ring-gold/40 disabled:opacity-70"
                  }
                  disabled={!canRoll}
                  onClick={() => {
                    unlockAudio()
                    dispatch({ type: "roll", value: rollDie() })
                  }}
                >
                  <Dices size={18} />
                  {canRoll ? "Roll" : animating ? "Moving" : current?.kind === "house" ? `${current.name} rolling` : "Moving"}
                </button>
              )}
              <ul className="flex flex-col gap-1.5">
                {state.players.map((player, index) => {
                  const onTurn = state.phase.type !== "won" && index === state.current
                  const wins = state.wins[player.name] ?? 0
                  return (
                    <li
                      key={`${player.seat}-${index}`}
                      className={
                        onTurn
                          ? "flex items-center gap-2 rounded-xl bg-parchment/10 px-2 py-2 ring-1 ring-gold/50"
                          : "flex items-center gap-2 rounded-xl px-2 py-2"
                      }
                    >
                      <span className={`size-3 shrink-0 rounded-full ${SEAT_CLASS[player.seat]} ring-1 ring-ink`} />
                      <span className="min-w-0 flex-1 truncate font-medium">{player.name}</span>
                      {player.kind === "house" ? <Bot size={14} className="shrink-0 text-gold" aria-label="Rolls itself" /> : null}
                      <span className="shrink-0 text-sm tabular-nums text-parchment/75">
                        {player.pos === 0 ? "Start" : player.pos}
                      </span>
                      {wins > 0 ? (
                        <span className="shrink-0 text-xs tabular-nums text-gold">{wins}</span>
                      ) : null}
                    </li>
                  )
                })}
              </ul>
              {log.length > 0 ? (
                <ul className="flex flex-col gap-1 text-sm text-parchment/70">
                  {log.map((cue) => (
                    <li key={cue.id}>{cue.text}</li>
                  ))}
                </ul>
              ) : null}
              <div className="flex gap-2">
                <button
                  type="button"
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full ring-1 ring-gold/40"
                  onClick={() => dispatch({ type: "rematch" })}
                >
                  <RotateCcw size={16} />
                  Reset
                </button>
                <button
                  type="button"
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-full ring-1 ring-gold/40"
                  onClick={() => dispatch({ type: "setup" })}
                >
                  <Users size={16} />
                  Players
                </button>
              </div>
            </>
          )}
        </section>
      </div>
    </main>
  )
}

function lastDie(cues: { kind: string; text: string }[]) {
  for (let i = cues.length - 1; i >= 0; i--) {
    const match = cues[i].text.match(/rolled (\d)/)
    if (match) return Number(match[1])
  }
  return 1
}

function Setup({
  initialPlayers,
  exact,
  wins,
  onStart,
}: {
  initialPlayers: Player[]
  exact: boolean
  wins: Record<string, number>
  onStart: (players: Player[], exact: boolean) => void
}) {
  const [count, setCount] = useState(Math.min(4, Math.max(2, initialPlayers.length)))
  const [rows, setRows] = useState<Player[]>(() => {
    const base = defaultRoster()
    return base.map((player, index) => initialPlayers[index] ?? player)
  })
  const [exactFinish, setExactFinish] = useState(exact)

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(event) => {
        event.preventDefault()
        onStart(
          rows.slice(0, count).map((player, index) => ({ ...player, seat: SEATS[index] })),
          exactFinish,
        )
      }}
    >
      <div>
        <p className="text-xs font-medium uppercase tracking-widest text-gold">Pass and play</p>
        <h2 className="font-display text-2xl leading-tight">Who’s at the board?</h2>
        <p className="text-sm text-parchment/75">House rolls for itself. Everyone else takes a turn on this screen.</p>
      </div>
      <div className="grid grid-cols-3 gap-2" role="group" aria-label="Number of players">
        {[2, 3, 4].map((n) => (
          <button
            key={n}
            type="button"
            className={
              count === n
                ? "h-11 rounded-full bg-gold font-semibold text-ink"
                : "h-11 rounded-full ring-1 ring-gold/40"
            }
            onClick={() => setCount(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex flex-col gap-2">
        {rows.slice(0, count).map((player, index) => (
          <div key={SEATS[index]} className="flex items-center gap-2">
            <span className={`size-3 shrink-0 rounded-full ${SEAT_CLASS[SEATS[index]]} ring-1 ring-ink`} />
            <input
              value={player.name}
              maxLength={16}
              aria-label={`Player ${index + 1} name`}
              className="min-w-0 flex-1 rounded-xl bg-ink px-3 py-2 text-parchment ring-1 ring-gold/30 outline-none"
              onChange={(event) => {
                const name = event.target.value
                setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, name } : row)))
              }}
            />
            <KindSwitch
              kind={player.kind}
              onChange={(kind) => {
                setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, kind } : row)))
              }}
            />
            {(wins[player.name] ?? 0) > 0 ? (
              <span className="w-4 text-right text-xs tabular-nums text-gold">{wins[player.name]}</span>
            ) : null}
          </div>
        ))}
      </div>
      <label className="flex items-start gap-3 text-sm">
        <input
          type="checkbox"
          className="mt-1 size-4 accent-gold"
          checked={exactFinish}
          onChange={(event) => setExactFinish(event.target.checked)}
        />
        <span>
          Exact roll to finish
          <span className="block text-parchment/70">Otherwise any roll that reaches 100 wins.</span>
        </span>
      </label>
      <button type="submit" className="h-12 rounded-full bg-gold text-base font-semibold text-ink">
        Start match
      </button>
      <p className="text-sm text-parchment/70">
        Jade ladders climb. Coral snakes drop you. Land on the square — passing over doesn’t count. A 1 off the start
        hits the ladder to 38.
      </p>
    </form>
  )
}

function KindSwitch({ kind, onChange }: { kind: PlayerKind; onChange: (kind: PlayerKind) => void }) {
  return (
    <div className="flex shrink-0 rounded-full ring-1 ring-gold/40">
      <button
        type="button"
        className={kind === "human" ? "h-10 rounded-full bg-gold px-3 text-sm font-semibold text-ink" : "h-10 rounded-full px-3 text-sm"}
        onClick={() => onChange("human")}
      >
        You
      </button>
      <button
        type="button"
        className={kind === "house" ? "h-10 rounded-full bg-gold px-3 text-sm font-semibold text-ink" : "h-10 rounded-full px-3 text-sm"}
        onClick={() => onChange("house")}
      >
        House
      </button>
    </div>
  )
}

import { useEffect, useLayoutEffect, useReducer, useRef, useState, type ReactNode } from "react"
import { Dices, RotateCcw, Volume2, VolumeX } from "lucide-react"
import { playCue, unlockAudio } from "@/game/audio"
import { fairInt, rollDie } from "@/game/die"
import { defaultRoster, initialState, reducer, type Player, type PlayerKind } from "@/game/machine"
import { SEATS, type Seat } from "@/game/rules"
import { isTheme, themeStyle, type ThemeId } from "@/game/themes"
import { resultFor, seatFirst, type Profile } from "@/lib/account/profile"
import { useAccount } from "@/lib/account/use-account"
import { AccountButton, AccountSheet } from "./Account"
import { Board } from "./Board"
import { Dice } from "./Dice"
import { useFinishedGame } from "./finished"
import { InstallButton } from "./InstallButton"
import { ThemePicker } from "./ThemePicker"
import { LeaveButton, SureButton } from "./Leave"
import { rememberedName, rememberName } from "./name"
import { WinPop } from "./WinPop"
import { moverPoint } from "./motion"
import { OnlineEntry, OnlineMatch } from "./Online.tsx"

const MEMORY_KEY = "saap-seedhi-v1"

type Memory = {
  wins: Record<string, number>
  sound: boolean
  exact: boolean
  name: string
  theme: ThemeId
}

const SEAT_CLASS: Record<Seat, string> = {
  gold: "bg-seat-gold",
  jade: "bg-seat-jade",
  coral: "bg-seat-coral",
  ivory: "bg-seat-ivory",
  violet: "bg-seat-violet",
  amber: "bg-seat-amber",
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
      name: typeof parsed.name === "string" ? parsed.name.trim().slice(0, 16) : "",
      theme: isTheme(parsed.theme) ? parsed.theme : "night",
    }
  } catch {
    return null
  }
}

function saveMemory(memory: Omit<Memory, "name">) {
  try {
    const name = rememberedName()
    localStorage.setItem(MEMORY_KEY, JSON.stringify({ ...memory, ...(name ? { name } : {}) }))
  } catch {
    /* ignore quota */
  }
}

function readRoom(): { code: string; name: string; host: boolean } | null {
  try {
    const raw = localStorage.getItem("saap-room") || sessionStorage.getItem("saap-room")
    if (!raw) return null
    const saved = JSON.parse(raw) as { code?: string; name?: string; host?: boolean; at?: number }
    if (!saved.code || !saved.name) return null
    if (typeof saved.at === "number" && Date.now() - saved.at > 2 * 60 * 60 * 1000) {
      localStorage.removeItem("saap-room")
      sessionStorage.removeItem("saap-room")
      return null
    }
    return { code: saved.code, name: saved.name, host: Boolean(saved.host) }
  } catch {
    return null
  }
}

function writeRoom(next: { code: string; name: string; host: boolean }) {
  localStorage.setItem("saap-room", JSON.stringify({ ...next, at: Date.now() }))
  sessionStorage.removeItem("saap-room")
}

function clearRoom() {
  localStorage.removeItem("saap-room")
  sessionStorage.removeItem("saap-room")
}

function useScreenHeight() {
  useLayoutEffect(() => {
    const apply = () => {
      const viewport = window.visualViewport
      const reported = [window.innerHeight, document.documentElement.clientHeight, viewport?.height ?? window.innerHeight]
      const height = Math.round(Math.min(...reported))
      const top = Math.round(viewport?.offsetTop ?? 0)
      document.documentElement.style.setProperty("--app-h", `${height}px`)
      document.documentElement.style.setProperty("--app-top", `${top}px`)
    }
    apply()
    window.visualViewport?.addEventListener("resize", apply)
    window.visualViewport?.addEventListener("scroll", apply)
    window.addEventListener("resize", apply)
    return () => {
      window.visualViewport?.removeEventListener("resize", apply)
      window.visualViewport?.removeEventListener("scroll", apply)
      window.removeEventListener("resize", apply)
    }
  }, [])
}

export function SaapSeedhi() {
  const [state, dispatch] = useReducer(reducer, undefined, initialState)
  const [sound, setSound] = useState(true)
  const [ready, setReady] = useState(false)
  const [shake, setShake] = useState(false)
  const [link, setLink] = useState<{ code: string; name: string; host: boolean } | null>(null)
  const [picking, setPicking] = useState(false)
  const [theme, setTheme] = useState<ThemeId>("night")
  const [booting, setBooting] = useState(true)
  const account = useAccount()
  const { profile } = account
  const [accountOpen, setAccountOpen] = useState(false)
  const reduceRef = useRef(false)
  const playedRef = useRef(0)
  const starterRef = useRef(0)
  useScreenHeight()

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
    const timer = window.setTimeout(() => setBooting(false), 3000)
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const saved = readRoom()
    if (saved) setLink(saved)
  }, [])

  useEffect(() => {
    const memory = loadMemory()
    if (memory) {
      dispatch({ type: "hydrate", exact: memory.exact, wins: memory.wins, name: memory.name })
      setSound(memory.sound)
      setTheme(memory.theme)
    }
    setReady(true)
  }, [])

  useEffect(() => {
    if (!ready) return
    saveMemory({ wins: state.wins, sound, exact: state.exact, theme })
  }, [ready, state.wins, state.exact, sound, theme])

  const signedIn = profile !== null
  useEffect(() => {
    if (!ready || !profile) return
    setTheme(profile.theme)
    setSound(profile.sound)
  }, [ready, signedIn])

  useEffect(() => {
    if (profile) rememberName(profile.name)
  }, [profile?.name])

  useEffect(() => {
    if (account.returned) setAccountOpen(true)
  }, [account.returned])

  useFinishedGame(state, (finished) => {
    if (!profile) return
    const won = resultFor(finished, (player) => player.name === profile.name)
    if (won !== null) void account.recordGame(won)
  })

  const pickTheme = (next: ThemeId) => {
    setTheme(next)
    if (profile) void account.save({ theme: next })
  }
  const toggleSound = () => {
    setSound(!sound)
    if (profile) void account.save({ sound: !sound })
  }

  const animating = state.phase.type === "rolling" || state.phase.type === "walking" || state.phase.type === "riding"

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
  const mover = moverPoint(state)
  const activeIndex = state.phase.type === "won" ? state.phase.who : state.phase.type === "setup" ? -1 : state.current

  if (booting) return <Splash />

  if (link) {
    return (
      <OnlineMatch
        code={link.code}
        name={link.name}
        host={link.host}
        theme={theme}
        onTheme={pickTheme}
        favorite={profile?.seat}
        onResult={profile ? (won) => void account.recordGame(won) : undefined}
        onLeave={() => {
          clearRoom()
          setLink(null)
        }}
      />
    )
  }

  if (state.phase.type === "setup") {
    return (
      <main className="shell" style={themeStyle(theme)}>
        <header className="mx-auto flex w-full max-w-[32rem] items-center justify-between gap-3 px-3 pt-2">
          <div>
            <p className="kicker">From the back of the Ludo board</p>
            <h1 className="font-sans text-2xl font-bold leading-none tracking-tight text-fg">Saap Seedhi</h1>
          </div>
          <SoundButton sound={sound} onToggle={toggleSound} />
        </header>
        <div className="settings">
          {picking ? (
            <OnlineEntry
              onBack={() => setPicking(false)}
              theme={theme}
              onTheme={pickTheme}
              onJoin={(next) => {
                unlockAudio()
                try {
                  writeRoom(next)
                } catch {
                  /* private mode */
                }
                setLink(next)
              }}
            />
          ) : (
            <Setup
              initialPlayers={state.players}
              exact={state.exact}
              wins={state.wins}
              me={profile}
              accountButton={<AccountButton account={account} onOpen={() => setAccountOpen(true)} />}
              theme={theme}
              onTheme={pickTheme}
              onOnline={() => setPicking(true)}
              onStart={(players, exact) => {
                unlockAudio()
                rememberName(players[0]?.name ?? "")
                if (profile && profile.exact !== exact) void account.save({ exact })
                const first = fairInt(players.length)
                starterRef.current = first
                dispatch({ type: "start", players, exact, first })
              }}
            />
          )}
        </div>
        {accountOpen ? (
          <AccountSheet account={account} settings={{ theme, sound, exact: state.exact }} onClose={() => setAccountOpen(false)} />
        ) : null}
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
      <header className="flex items-center justify-between gap-2 px-3 pt-1.5">
        <h1 className="font-sans text-xl font-bold leading-none tracking-tight text-fg">Saap Seedhi</h1>
        <div className="flex items-center gap-2">
          <SureButton
            className="grid size-11 place-items-center rounded-full border border-line bg-bg text-fg"
            ariaLabel="Restart"
            onYes={() => {
              const first = (starterRef.current + 1) % Math.max(1, state.players.length)
              starterRef.current = first
              dispatch({ type: "rematch", first })
            }}
          >
            <RotateCcw size={16} />
          </SureButton>
          <LeaveButton onLeave={() => dispatch({ type: "setup" })} />
          <SoundButton sound={sound} onToggle={toggleSound} />
        </div>
      </header>
      <div className="play">
        <div className="play-board">
          <Board players={state.players} active={activeIndex} mover={mover} shake={shake} champion={won} theme={theme} />
          {state.phase.type === "won" && turnSeat ? (
            <WinPop name={state.players[state.phase.who]?.name ?? "Winner"} seat={turnSeat} />
          ) : null}
        </div>
        <section className="dock">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="kicker">{won ? "Winner" : "Now"}</p>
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
            {state.players.map((player, index) => {
              const on =
                (state.phase.type !== "won" && index === state.current) ||
                (state.phase.type === "won" && index === state.phase.who)
              return (
                <li
                  key={`${player.seat}-${index}`}
                  data-on={on ? "true" : undefined}
                  style={{ ["--seat" as string]: `var(--color-seat-${player.seat})` }}
                  className="min-w-0"
                >
                  <span className="flex items-center gap-1.5">
                    <span className={`size-3.5 shrink-0 rounded-full ${SEAT_CLASS[player.seat]}`} />
                    <span className="truncate text-sm font-semibold">{player.name}</span>
                  </span>
                  <span className="block text-sm font-medium tabular-nums text-fg">
                    {player.kind === "house" ? "Bot · " : ""}
                    {player.pos === 0 ? "Start" : player.pos}
                  </span>
                </li>
              )
            })}
          </ul>
          <div className="flex items-center gap-2">
            <Dice value={dieValue} spinning={spinning} rollKey={diceCueId(state.cues)} />
            {won ? (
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
                  canRoll
                    ? "inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-primary text-base font-semibold text-bg"
                    : "inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full border border-line text-base font-semibold disabled:opacity-70"
                }
                disabled={!canRoll}
                onClick={() => {
                  unlockAudio()
                  dispatch({ type: "roll", value: rollDie() })
                }}
              >
                <Dices size={18} />
                {canRoll ? "Roll" : animating ? "Moving" : current?.kind === "house" ? "Bot rolling" : "Moving"}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}

function Splash() {
  return (
    <main className="shell splash" aria-busy="true" aria-live="polite">
      <svg className="splash-mark" viewBox="0 0 220 168" aria-hidden="true">
        <defs>
          <linearGradient id="snake-body" x1="0" y1="1" x2="1" y2="0">
            <stop offset="0%" stopColor="#c04555" />
            <stop offset="55%" stopColor="#f07178" />
            <stop offset="100%" stopColor="#ffd0d4" />
          </linearGradient>
          <radialGradient id="tile" cx="50%" cy="40%" r="70%">
            <stop offset="0%" stopColor="#12324c" />
            <stop offset="100%" stopColor="#071422" />
          </radialGradient>
        </defs>
        <rect x="16" y="10" width="188" height="148" rx="32" fill="url(#tile)" stroke="#1e4664" strokeWidth="2" />
        <path
          d="M40 128c18-6 22-28 8-36-16-8-10-30 8-36 14-5 18-22 8-30"
          fill="none"
          stroke="url(#snake-body)"
          strokeWidth="9"
          strokeLinecap="round"
        />
        <circle cx="62" cy="24" r="8" fill="#f07178" />
        <circle cx="65" cy="22" r="2.2" fill="#071422" />
        <path d="M58 18c4-6 10-6 14-1" fill="none" stroke="#ffd0d4" strokeWidth="2" strokeLinecap="round" />
        <path d="M128 38v96M160 38v96" stroke="#38bdf8" strokeWidth="5" strokeLinecap="round" />
        <path d="M128 52h32M128 72h32M128 92h32M128 112h32" stroke="#e7f4ff" strokeWidth="3.5" strokeLinecap="round" />
        <circle cx="96" cy="118" r="13" fill="#f5c451" />
        <circle cx="96" cy="118" r="8" fill="none" stroke="#071422" strokeWidth="2" />
      </svg>
      <div>
        <p className="kicker">From the back of the Ludo board</p>
        <h1 className="mt-2 font-sans text-4xl font-bold leading-none tracking-tight text-fg">Saap Seedhi</h1>
      </div>
      <div className="load-track" role="progressbar" aria-label="Loading" aria-valuemin={0} aria-valuemax={3}>
        <div className="load-bar" />
      </div>
    </main>
  )
}

function SoundButton({ sound, onToggle }: { sound: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="grid size-11 shrink-0 place-items-center rounded-full border border-line bg-bg text-fg"
      aria-pressed={sound}
      aria-label={sound ? "Mute sound" : "Turn sound on"}
      onClick={() => {
        unlockAudio()
        onToggle()
      }}
    >
      {sound ? <Volume2 size={18} /> : <VolumeX size={18} />}
    </button>
  )
}

function diceCueId(cues: { id: number; kind: string }[]) {
  for (let i = cues.length - 1; i >= 0; i--) {
    if (cues[i].kind === "dice") return cues[i].id
  }
  return 0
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
  me,
  accountButton,
  theme,
  onTheme,
  onStart,
  onOnline,
}: {
  initialPlayers: Player[]
  exact: boolean
  wins: Record<string, number>
  me: Profile | null
  accountButton: ReactNode
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  onStart: (players: Player[], exact: boolean) => void
  onOnline: () => void
}) {
  const [count, setCount] = useState(Math.min(6, Math.max(2, initialPlayers.length)))
  const [rows, setRows] = useState<Player[]>(() => {
    const base = defaultRoster()
    return base.map((player, index) => initialPlayers[index] ?? player)
  })
  const [exactFinish, setExactFinish] = useState(exact)
  const [openColor, setOpenColor] = useState<number | null>(null)

  const signedIn = me !== null
  useEffect(() => {
    if (me) setRows((current) => seatFirst(current, me))
  }, [me?.name, me?.seat])
  useEffect(() => {
    if (me) setExactFinish(me.exact)
  }, [signedIn])

  return (
    <form
      className="flex min-h-0 flex-1 flex-col gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        onStart(rows.slice(0, count), exactFinish)
      }}
    >
      <div className="flex items-center justify-between gap-3">
        <div>
          <p className="kicker">Pass and play</p>
          <h2 className="font-sans text-lg font-semibold leading-tight tracking-tight">Who’s at the board?</h2>
        </div>
        {accountButton}
      </div>
      <ThemePicker value={theme} onChange={onTheme} />
      <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Number of players">
        {[2, 3, 4, 5, 6].map((n) => (
          <button
            key={n}
            type="button"
            className={
              count === n
                ? "h-9 rounded-full bg-primary text-sm font-semibold text-bg"
                : "h-9 rounded-full border border-line text-sm"
            }
            onClick={() => setCount(n)}
          >
            {n}
          </button>
        ))}
      </div>
      <div className="flex min-h-0 flex-col gap-1.5">
        {rows.slice(0, count).map((player, index) => (
          <div key={index} className="grid grid-cols-[2rem_minmax(0,1fr)_7.6rem_1rem] items-center gap-1.5">
            <ColorDot
              seat={player.seat}
              open={openColor === index}
              taken={(seat) => rows.slice(0, count).some((other, otherIndex) => otherIndex !== index && other.seat === seat)}
              onToggle={() => setOpenColor((current) => (current === index ? null : index))}
              onPick={(seat) => {
                setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, seat } : row)))
                setOpenColor(null)
              }}
              onClose={() => setOpenColor(null)}
            />
            <input
              value={player.name}
              maxLength={16}
              aria-label={`Player ${index + 1} name`}
              className="min-w-0 rounded-xl bg-bg px-3 py-1.5 text-sm text-fg ring-1 ring-line outline-none"
              onChange={(event) => {
                const name = event.target.value
                if (index === 0) rememberName(name)
                setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, name } : row)))
              }}
            />
            <KindSwitch
              kind={player.kind}
              onChange={(kind) => {
                setRows((current) => current.map((row, rowIndex) => (rowIndex === index ? { ...row, kind } : row)))
              }}
            />
            <span className="text-right text-xs tabular-nums text-primary">{(me && player.name === me.name ? me.wins : wins[player.name]) || ""}</span>
          </div>
        ))}
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-0.5 size-4 accent-primary"
          checked={exactFinish}
          onChange={(event) => setExactFinish(event.target.checked)}
        />
        <span>
          Exact roll to finish
          <span className="block text-xs text-muted">A six rolls again. Three sixes loses the turn.</span>
        </span>
      </label>
      <button type="submit" className="h-11 rounded-full bg-primary text-base font-semibold text-bg">
        Start match
      </button>
      <button type="button" className="h-9 rounded-full border border-line text-sm font-semibold" onClick={onOnline}>
        Play online
      </button>
      <InstallButton />
    </form>
  )
}

function ColorDot({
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
        className={`size-8 rounded-full ${SEAT_CLASS[seat]} ring-2 ring-offset-2 ring-offset-bg ring-fg/80`}
        aria-label={`Color ${seat}`}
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
          <div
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
                  className={`size-6 justify-self-center rounded-full ${SEAT_CLASS[option]} ${option === seat ? "ring-2 ring-fg ring-offset-2 ring-offset-surface" : ""} disabled:opacity-20`}
                  onClick={() => onPick(option)}
                />
              )
            })}
          </div>
        </>
      ) : null}
    </>
  )
}

function KindSwitch({ kind, onChange }: { kind: PlayerKind; onChange: (kind: PlayerKind) => void }) {
  return (
    <div className="grid w-full grid-cols-2 rounded-full border border-line">
      <button
        type="button"
        className={kind === "human" ? "h-8 rounded-full bg-primary text-xs font-semibold text-bg" : "h-8 rounded-full text-xs"}
        onClick={() => onChange("human")}
      >
        Player
      </button>
      <button
        type="button"
        className={kind === "house" ? "h-8 rounded-full bg-primary text-xs font-semibold text-bg" : "h-8 rounded-full text-xs"}
        onClick={() => onChange("house")}
      >
        Bot
      </button>
    </div>
  )
}

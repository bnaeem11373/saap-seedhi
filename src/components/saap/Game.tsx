import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react"
import { RotateCcw, Volume2, VolumeX } from "lucide-react"
import { playCue, unlockAudio } from "@/game/audio"
import { fairInt, rollDie } from "@/game/die"
import { initialState, reducer } from "@/game/machine"
import { DEFAULT_THEME, toTheme, type ThemeId } from "@/game/themes"
import { useFriends } from "@/lib/account/friends"
import { resultFor } from "@/lib/account/profile"
import { useAccount } from "@/lib/account/use-account"
import { AccountButton, AccountSheet } from "./Account"
import { useFinishedGame } from "./finished"
import { useLook } from "./look"
import { LeaveButton, SureButton } from "./Leave"
import { rememberedName, rememberName } from "./name"
import { FriendsRow, People, type PeopleTab } from "./People"
import { Setup } from "./Setup"
import { Splash } from "./Splash"
import { Table } from "./Table"
import { OnlineEntry, OnlineMatch } from "./Online.tsx"

const MEMORY_KEY = "saap-seedhi-v1"

type Memory = {
  wins: Record<string, number>
  sound: boolean
  exact: boolean
  name: string
  theme: ThemeId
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
      theme: toTheme(parsed.theme),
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
  const [theme, setTheme] = useState<ThemeId>(() => loadMemory()?.theme ?? DEFAULT_THEME)
  const { look, mode } = useLook(theme)
  const [booting, setBooting] = useState(true)
  const account = useAccount()
  const { profile } = account
  const friends = useFriends(account.status === "ready")
  const [accountOpen, setAccountOpen] = useState(false)
  const [tab, setTab] = useState<PeopleTab>("profile")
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
    const timer = window.setTimeout(() => setBooting(false), 1600)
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

  if (booting) return <Splash look={look} mode={mode} />

  if (link) {
    return (
      <OnlineMatch
        code={link.code}
        name={link.name}
        host={link.host}
        look={look}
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

  const openAccount = (next: PeopleTab) => {
    setTab(next)
    setAccountOpen(true)
  }
  const tools = (
    <>
      <SoundButton sound={sound} onToggle={toggleSound} />
      <AccountButton account={account} onOpen={() => openAccount("profile")} />
    </>
  )

  if (state.phase.type === "setup") {
    const people = accountOpen && profile
    return (
      <main className="shell">
        {people ? (
          <People account={account} profile={profile} friends={friends} tab={tab} onTab={setTab} onBack={() => setAccountOpen(false)} />
        ) : null}
        {/* Stays mounted behind the profile page, so the players already set up are still there on the way back. */}
        <div className={people ? "hidden" : "contents"}>
          {picking ? (
            <OnlineEntry
              tools={tools}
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
              look={look}
              mode={mode}
              tools={tools}
              friends={<FriendsRow friends={friends} onOpen={() => openAccount("friends")} />}
              initialPlayers={state.players}
              exact={state.exact}
              wins={state.wins}
              me={profile}
              theme={theme}
              onTheme={pickTheme}
              onName={rememberName}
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
        {accountOpen && !people ? (
          <AccountSheet account={account} settings={{ theme, sound, exact: state.exact }} onClose={() => setAccountOpen(false)} />
        ) : null}
      </main>
    )
  }

  const rematch = () => {
    const first = (starterRef.current + 1) % Math.max(1, state.players.length)
    starterRef.current = first
    dispatch({ type: "rematch", first })
  }
  const roll = () => {
    unlockAudio()
    dispatch({ type: "roll", value: rollDie() })
  }

  return (
    <Table
      look={look}
      state={state}
      shake={shake}
      die={{ value: dieValue, rollKey: diceCueId(state.cues) }}
      action={
        state.phase.type === "won"
          ? { label: "Rematch", onClick: rematch }
          : canRoll
            ? { label: "Roll", roll: true, onClick: roll }
            : { label: !animating && current?.kind === "house" ? "Bot rolling" : "Moving" }
      }
      left={<LeaveButton onLeave={() => dispatch({ type: "setup" })} />}
      right={
        <>
          <SureButton className="icon-btn" ariaLabel="Restart" onYes={rematch}>
            <RotateCcw size={17} />
          </SureButton>
          <SoundButton sound={sound} onToggle={toggleSound} />
        </>
      }
    />
  )
}

function SoundButton({ sound, onToggle }: { sound: boolean; onToggle: () => void }) {
  return (
    <button
      type="button"
      className="icon-btn"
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

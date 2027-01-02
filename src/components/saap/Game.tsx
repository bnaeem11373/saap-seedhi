import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react"
import { RotateCcw, Volume2, VolumeX } from "lucide-react"
import { playCue, unlockAudio } from "@/game/audio"
import { buzz } from "@/game/buzz"
import { fairInt, rollDie } from "@/game/die"
import { initialState, lastRoll, reducer, turnKey } from "@/game/machine"
import { capName } from "@/game/names"
import { DEFAULT_THEME, toTheme, type ThemeId } from "@/game/themes"
import { useFriends } from "@/lib/account/friends"
import { resultFor } from "@/lib/account/profile"
import { useAccount } from "@/lib/account/use-account"
import { useFinishedGame } from "./finished"
import { firstGuide, guideClosed, HomeGuide, useInstall, type Guide } from "./HomeGuide"
import { useLook } from "./look"
import { clearInvite, invitedRoom } from "./invite"
import { LeaveButton, SureButton } from "./Leave"
import { rememberedName, rememberName } from "./name"
import { NavBar, People, type Page } from "./People"
import { Setup } from "./Setup"
import { Splash } from "./Splash"
import { splashMs } from "./splash-motion"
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
      name: typeof parsed.name === "string" ? capName(parsed.name) : "",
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
      // An open keyboard covers part of the page. The bottom bar gives up its room while someone types.
      document.documentElement.toggleAttribute("data-keyboard", window.innerHeight - height > 150)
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
  const [page, setPage] = useState<Page>("home")
  const install = useInstall()
  const [asked, setAsked] = useState(false)
  const [greet, setGreet] = useState<Guide | null>(() => firstGuide(readRoom() !== null))
  const enterRoom = (room: { code: string; name: string; host: boolean }) => {
    clearInvite()
    try {
      writeRoom(room)
    } catch {
      /* private mode */
    }
    setLink(room)
  }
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
    const timer = window.setTimeout(() => setBooting(false), splashMs())
    return () => window.clearTimeout(timer)
  }, [])

  useEffect(() => {
    const saved = readRoom()
    const code = invitedRoom()
    if (!code || saved?.code === code) {
      clearInvite()
      if (saved) setLink(saved)
      return
    }
    const name = rememberedName()
    if (name && !/^Player \d$/.test(name)) enterRoom({ code, name, host: false })
    else setPicking(true)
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
    if (account.returned) setPage("profile")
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
    for (const cue of fresh) {
      if (cue.kind === "note") continue
      if (sound) playCue(cue.kind, look)
      if (cue.kind === "snake" || cue.kind === "win") buzz(cue.kind)
    }
  }, [state.cues, sound, look])

  const snakeId = [...state.cues].reverse().find((cue) => cue.kind === "snake")?.id ?? 0
  useEffect(() => {
    if (!snakeId) return
    setShake(true)
    const timer = window.setTimeout(() => setShake(false), 460)
    return () => window.clearTimeout(timer)
  }, [snakeId])

  const current = state.players[state.current]
  const canRoll = state.phase.type === "turn" && current?.kind === "human"

  // On a shared phone everyone is watching already. Buzz only for someone playing alone against bots.
  const myTurn = canRoll && state.players.filter((player) => player.kind === "human").length === 1 ? turnKey(state) : null
  useEffect(() => {
    if (myTurn) buzz("turn")
  }, [myTurn])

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

  const rolled = lastRoll(state)

  if (booting) return <Splash look={look} mode={mode} onSkip={() => setBooting(false)} />

  if (link) {
    return (
      <OnlineMatch
        code={link.code}
        name={link.name}
        host={link.host}
        theme={theme}
        onTheme={pickTheme}
        sound={sound}
        onSound={toggleSound}
        favorite={profile?.seat}
        onResult={profile ? (won) => void account.recordGame(won) : undefined}
        onPlay={profile ? (game, won) => void account.playGame(game, won) : undefined}
        onLeave={() => {
          clearRoom()
          setLink(null)
        }}
      />
    )
  }

  const tools = <SoundButton sound={sound} onToggle={toggleSound} />

  if (state.phase.type === "setup") {
    const nav = <NavBar page={page} friends={friends} onPage={setPage} />
    // The guide that opens by itself waits until it is known whether this player is signed in.
    const waits = account.status === "loading" || (greet === "tip" && account.status !== "out")
    const guide = asked ? "steps" : waits ? null : greet
    const closeGuide = () => {
      if (guide) guideClosed(guide)
      setAsked(false)
      setGreet(null)
    }
    return (
      <main className="shell">
        {page === "home" ? null : (
          <>
            <People account={account} friends={friends} settings={{ theme, sound, exact: state.exact }} page={page} onPage={setPage} />
            {nav}
          </>
        )}
        {/* Stays mounted behind the other pages, so the players already set up are still there on the way back. */}
        <div className={page === "home" ? "contents" : "hidden"}>
          {picking ? (
            <OnlineEntry
              tools={tools}
              invited={invitedRoom()}
              onBack={() => {
                clearInvite()
                setPicking(false)
              }}
              theme={theme}
              onTheme={pickTheme}
              onJoin={(next) => {
                unlockAudio()
                enterRoom(next)
              }}
            />
          ) : (
            <Setup
              look={look}
              mode={mode}
              tools={tools}
              nav={nav}
              initialPlayers={state.players}
              exact={state.exact}
              wins={state.wins}
              me={profile}
              theme={theme}
              onTheme={pickTheme}
              onName={rememberName}
              onOnline={() => setPicking(true)}
              onInstall={
                install.installed
                  ? undefined
                  : () => {
                      unlockAudio()
                      if (sound) playCue("ladder", look)
                      setAsked(true)
                    }
              }
              guide={
                guide ? (
                  <HomeGuide
                    kind={guide}
                    signedIn={account.status !== "out"}
                    onAdd={install.oneTap ? () => void install.add().then((done) => done && closeGuide()) : undefined}
                    onSignIn={() => {
                      closeGuide()
                      // If Google can't be reached, that page says so.
                      setPage("profile")
                      return account.signIn()
                    }}
                    onClose={closeGuide}
                  />
                ) : null
              }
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
      state={state}
      look={look}
      shake={shake}
      die={{ value: rolled.value, rollKey: rolled.id }}
      action={
        state.phase.type === "won"
          ? { label: "Rematch", onClick: rematch }
          : canRoll
            ? { label: "Tap to roll", roll: true, onClick: roll }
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

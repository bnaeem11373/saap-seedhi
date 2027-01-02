import { useEffect, useLayoutEffect, useReducer, useRef, useState } from "react"
import { RotateCcw, Volume2, VolumeX } from "lucide-react"
import { playCue, unlockAudio } from "@/game/audio"
import { buzz } from "@/game/buzz"
import { newSeed } from "@/game/board"
import { botCard, botStops } from "@/game/cards"
import { fairInt, rollDie } from "@/game/die"
import { initialState, isMoving, lastRoll, makesSound, modeOf, reducer, turnKey, type GameMode } from "@/game/machine"
import { capName } from "@/game/names"
import { DEFAULT_THEME, toTheme, type ThemeId } from "@/game/themes"
import { earned } from "@/game/pieces"
import { useFriends } from "@/lib/account/friends"
import { resultFor } from "@/lib/account/profile"
import { useAccount } from "@/lib/account/use-account"
import { useFinishedGame } from "./finished"
import { firstGuide, guideClosed, HomeGuide, isInstalled, useInstall, type Guide } from "./HomeGuide"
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
  kind: GameMode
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
      kind: parsed.kind === "reloaded" ? "reloaded" : "classic",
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
      const root = document.documentElement
      const app = isInstalled()
      const reported = [window.innerHeight, viewport?.height ?? window.innerHeight]
      // An iPhone's home screen app grows by the status bar just after it opens, and only this one stays short.
      if (!app) reported.push(root.clientHeight)
      const height = Math.round(Math.min(...reported))
      const top = Math.round(viewport?.offsetTop ?? 0)
      root.style.setProperty("--app-h", `${height}px`)
      root.style.setProperty("--app-top", `${top}px`)
      // An open keyboard covers part of the page. The bottom bar gives up its room while someone types.
      root.toggleAttribute("data-keyboard", window.innerHeight - height > 150)
      const notch = app ? parseFloat(getComputedStyle(root).scrollPaddingTop) || 0 : 0
      root.toggleAttribute("data-notch", notch > 40)
      // If it never grows, nothing can be drawn in the strip below, so the strip takes the color of the bottom bar.
      root.toggleAttribute("data-short", notch > 0 && Math.abs(window.screen.height - window.innerHeight - notch) < 3)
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
  const [kind, setKind] = useState<GameMode>(() => loadMemory()?.kind ?? "classic")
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
    saveMemory({ wins: state.wins, sound, exact: state.exact, theme, kind })
  }, [ready, state.wins, state.exact, sound, theme, kind])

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

  /** How many games the last winner has won, for the rim that a win can unlock. */
  const [tally, setTally] = useState({ cue: 0, wins: 0 })
  useFinishedGame(state, (finished) => {
    const winner = finished.phase.type === "won" ? finished.players[finished.phase.who]?.name : undefined
    const won = profile ? resultFor(finished, (player) => player.name === profile.name) : null
    const total = won && profile ? profile.wins + 1 : winner ? (finished.wins[winner] ?? 0) : 0
    setTally({ cue: finished.cues.at(-1)?.id ?? 0, wins: total })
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

  const animating = isMoving(state.phase)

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
      if (!makesSound(cue.kind)) continue
      if (sound) playCue(cue.kind, look)
      if (cue.kind === "snake" || cue.kind === "win") buzz(cue.kind)
      if (cue.kind === "sent") buzz("snake")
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
  // Bots answer first. People then get asked one after the other, as they share the phone.
  const waiting = state.phase.type === "ask" ? state.phase.waiting : []
  const bot = waiting.find((index) => state.players[index]?.kind === "house")
  const asker = bot === undefined ? waiting[0] : undefined

  // On a shared phone everyone is watching already. Buzz only for someone playing alone against bots.
  const myTurn = canRoll && state.players.filter((player) => player.kind === "human").length === 1 ? turnKey(state) : null
  useEffect(() => {
    if (myTurn) buzz("turn")
  }, [myTurn])

  useEffect(() => {
    if (state.phase.type !== "turn" || current?.kind !== "house") return
    const timer = window.setTimeout(() => {
      unlockAudio()
      const card = botCard(state)
      dispatch(card ? { type: "play", ...card } : { type: "roll", value: rollDie() })
    }, 700)
    return () => window.clearTimeout(timer)
  }, [state.phase, state.current, current?.kind])

  useEffect(() => {
    if (bot === undefined) return
    const timer = window.setTimeout(() => dispatch({ type: "answer", who: bot, nope: botStops(state, bot) }), 1100)
    return () => window.clearTimeout(timer)
  }, [state.phase, bot])

  useEffect(() => {
    if (asker !== undefined) buzz("turn")
  }, [asker])

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.code !== "Space") return
      const target = event.target
      if (target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement) return
      // An open sheet has its own buttons to press.
      if (!canRoll || document.querySelector('[role="dialog"]')) return
      event.preventDefault()
      unlockAudio()
      dispatch({ type: "roll", value: rollDie() })
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [canRoll])

  const rolled = lastRoll(state)
  const savePiece = (piece: string) => {
    if (profile) void account.save({ piece: earned(piece, profile.wins) })
  }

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
        me={profile}
        wins={profile ? profile.wins : (state.wins[link.name] ?? 0)}
        kind={kind}
        onKind={setKind}
        onPiece={savePiece}
        onResult={(won) => {
          if (profile) void account.recordGame(won)
          else if (won) dispatch({ type: "count", name: link.name })
        }}
        onPlay={profile ? (game, won) => void account.playGame(game, won) : undefined}
        onLeave={() => {
          clearRoom()
          setLink(null)
        }}
      />
    )
  }

  const people = state.players.flatMap((player, index) => (player.kind === "human" ? [index] : []))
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
              kind={kind}
              onKind={setKind}
              wins={state.wins}
              me={profile}
              onPiece={savePiece}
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
                dispatch({ type: "start", players, exact, first, mode: kind, seed: newSeed() })
              }}
            />
          )}
        </div>
      </main>
    )
  }

  const again = (next: GameMode) => {
    const first = (starterRef.current + 1) % Math.max(1, state.players.length)
    starterRef.current = first
    setKind(next)
    dispatch({ type: "rematch", first, mode: next, seed: newSeed() })
  }
  const rematch = () => again(modeOf(state))
  const otherKind: GameMode = modeOf(state) === "classic" ? "reloaded" : "classic"
  // On a shared phone these are the cards of whoever plays, and during a bot's turn of the next person.
  const holder = people.find((index) => index >= state.current) ?? people[0]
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
            : { label: waiting.length > 0 ? "Waiting" : !animating && current?.kind === "house" ? "Bot rolling" : "Moving" }
      }
      also={{ label: otherKind === "reloaded" ? "Play Reloaded" : "Play Classic", onClick: () => again(otherKind) }}
      hand={holder === undefined ? undefined : { who: holder, live: canRoll && holder === state.current, onPlay: (card, target) => dispatch({ type: "play", card, target }) }}
      nope={asker === undefined ? undefined : { who: asker, named: people.length > 1, onAnswer: (yes) => dispatch({ type: "answer", who: asker, nope: yes }) }}
      winnerWins={tally.cue === state.cues.at(-1)?.id ? tally.wins : undefined}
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

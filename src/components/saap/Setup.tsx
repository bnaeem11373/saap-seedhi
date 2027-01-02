import { useEffect, useRef, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, Globe, Plus, SlidersHorizontal, Smartphone, X } from "lucide-react"
import { defaultRoster, type Player } from "@/game/machine"
import { dropRow, pickSeat } from "@/game/roster"
import { SEATS, type Seat } from "@/game/rules"
import type { Look, Mode, ThemeId } from "@/game/themes"
import { seatFirst, type Profile } from "@/lib/account/profile"
import { NameInput } from "./fit"
import { LookSheet, Switch } from "./LookPicker"
import { LegalLinks } from "./Safety"
import { MenuArt } from "./Splash"

type Props = {
  look: Look
  mode: Mode
  initialPlayers: Player[]
  exact: boolean
  wins: Record<string, number>
  me: Profile | null
  tools: ReactNode
  /** The bar at the bottom of the start screen. */
  nav: ReactNode
  theme: ThemeId
  onTheme: (theme: ThemeId) => void
  onName: (name: string) => void
  onStart: (players: Player[], exact: boolean) => void
  onOnline: () => void
  /** Opens the home screen guide. Not there once the game is installed. */
  onInstall?: () => void
  /** The home screen guide, when it is open. */
  guide: ReactNode
}

export function Setup({ look, mode, initialPlayers, exact, wins, me, tools, nav, theme, onTheme, onName, onStart, onOnline, onInstall, guide }: Props) {
  const [count, setCount] = useState(Math.min(6, Math.max(2, initialPlayers.length)))
  const [rows, setRows] = useState<Player[]>(() => defaultRoster().map((player, index) => initialPlayers[index] ?? player))
  const [exactFinish, setExactFinish] = useState(exact)
  const [step, setStep] = useState<"menu" | "players">("menu")
  const [lookOpen, setLookOpen] = useState(false)

  const signedIn = me !== null
  useEffect(() => {
    if (me) setRows((current) => seatFirst(current, me))
  }, [me?.name, me?.seat])
  useEffect(() => {
    if (me) setExactFinish(me.exact)
  }, [signedIn])

  const shown = rows.slice(0, count)
  const edit = (index: number, change: Partial<Player>) => {
    if (index === 0 && change.name !== undefined) onName(change.name)
    setRows((current) => current.map((row, at) => (at === index ? { ...row, ...change } : row)))
  }
  const recolor = (index: number, seat: Seat) => setRows((current) => pickSeat(current, index, seat))
  const remove = (index: number) => {
    setRows((current) => [...dropRow(current.slice(0, count), index), ...current.slice(count)])
    setCount(count - 1)
  }
  const add = () => setCount((current) => Math.min(6, current + 1))
  const winsFor = (name: string) => (me && name === me.name ? me.wins : wins[name]) || 0

  const exactRow = <Switch label="Exact roll to finish" note="A six rolls again. Three sixes loses the turn." on={exactFinish} onChange={setExactFinish} />

  const list = (
    <ul className="card">
      {shown.map((player, index) => (
        <li key={index} className="player-row">
          <ColorDot seat={player.seat} onPick={(seat) => recolor(index, seat)} />
          <NameInput value={player.name} label={`Player ${index + 1} name`} onChange={(name) => edit(index, { name })} />
          {player.kind === "human" && winsFor(player.name) ? <span className="whitespace-nowrap text-sm text-muted max-[24rem]:hidden">{winsFor(player.name)} won</span> : null}
          <KindButton player={player} onChange={(kind) => edit(index, { kind })} />
          <button type="button" className="row-x" aria-label={`Remove ${player.name}`} disabled={count <= 2} onClick={() => remove(index)}>
            <X size={17} />
          </button>
        </li>
      ))}
      {count < 6 ? (
        <li>
          <button type="button" className="row-item text-primary" onClick={add}>
            <Plus size={24} />
            <span className="font-semibold">Add a player</span>
          </button>
        </li>
      ) : null}
    </ul>
  )

  if (step === "menu") {
    return (
      <>
        <div className="screen menu">
          <div className="menu-top">
            <MenuArt look={look} mode={mode} />
            <div className="tools">{tools}</div>
          </div>
          <div className="screen-body">
            <h1 className="text-[2.75rem]">Saap Seedhi</h1>
            <button type="button" className="big-btn big-btn-main" onClick={() => setStep("players")}>
              <Smartphone size={30} />
              <span className="flex-1">
                <strong>Play on this phone</strong>
                <span>2 to 6 players, or bots</span>
              </span>
              <ChevronRight size={22} />
            </button>
            <button type="button" className="big-btn" onClick={onOnline}>
              <Globe size={30} />
              <span className="flex-1">
                <strong>Play online</strong>
                <span>Share a 4-letter room code</span>
              </span>
              <ChevronRight size={22} />
            </button>
          </div>
          <div className="screen-foot menu-foot">
            <button type="button" className="text-btn" onClick={() => setLookOpen(true)}>
              <SlidersHorizontal size={19} />
              Look and rules
            </button>
            {onInstall ? (
              <button type="button" className="text-btn" onClick={onInstall}>
                <Plus size={19} />
                Add to Home Screen
              </button>
            ) : null}
          </div>
          {lookOpen ? (
            <LookSheet value={theme} onChange={onTheme} onClose={() => setLookOpen(false)} foot={<LegalLinks />}>
              {exactRow}
            </LookSheet>
          ) : (
            guide
          )}
        </div>
        {nav}
      </>
    )
  }

  return (
    <div className="screen screen-plain">
      <div className="screen-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={() => setStep("menu")}>
          <ChevronLeft size={20} />
        </button>
        <div className="tools">{tools}</div>
      </div>
      <div className="screen-body">
        <h1 className="text-[2.35rem]">Who’s playing?</h1>
        {list}
        <div className="card">{exactRow}</div>
      </div>
      <div className="screen-foot">
        <button type="button" className="btn" onClick={() => onStart(shown, exactFinish)}>
          Start game
        </button>
      </div>
    </div>
  )
}

export function Token({ player, large }: { player: { name: string; seat: Seat }; large?: boolean }) {
  return (
    <span className={large ? "token token-large" : "token"} aria-hidden="true" style={{ background: `var(--color-seat-${player.seat})`, color: `var(--seat-ink-${player.seat}, var(--seat-ink))` }}>
      {player.name.trim().charAt(0).toUpperCase() || "?"}
    </span>
  )
}

function KindButton({ player, onChange }: { player: Player; onChange: (kind: Player["kind"]) => void }) {
  const bot = player.kind === "house"
  return (
    <button type="button" className="kind-btn" aria-pressed={bot} aria-label={`${player.name} is a bot`} onClick={() => onChange(bot ? "human" : "house")}>
      {bot ? "Bot" : "Player"}
    </button>
  )
}

export function SeatDots({ value, onPick, taken }: { value: Seat; onPick: (seat: Seat) => void; taken?: (seat: Seat) => boolean }) {
  return (
    <div className="flex justify-between py-1" role="group" aria-label="Color">
      {SEATS.map((seat) => (
        <button
          key={seat}
          type="button"
          aria-label={SEAT_NAMES[seat]}
          aria-pressed={seat === value}
          disabled={taken?.(seat)}
          className="seat-dot"
          style={{ background: `var(--color-seat-${seat})` }}
          onClick={() => onPick(seat)}
        />
      ))}
    </div>
  )
}

/** What the colors look like, as the saved names are from an older palette. */
const SEAT_NAMES: Record<Seat, string> = {
  gold: "Blue",
  jade: "Yellow",
  coral: "Red",
  ivory: "Green",
  violet: "Purple",
  amber: "Orange",
}

export function ColorDot({ seat, onPick, taken }: { seat: Seat; onPick: (seat: Seat) => void; taken?: (seat: Seat) => boolean }) {
  const buttonRef = useRef<HTMLButtonElement>(null)
  const [place, setPlace] = useState<{ top: number; left: number } | null>(null)
  return (
    <>
      <button
        ref={buttonRef}
        type="button"
        className="color-btn"
        aria-label={`Color: ${SEAT_NAMES[seat]}`}
        aria-expanded={place !== null}
        onClick={() => {
          const box = buttonRef.current?.getBoundingClientRect()
          if (!box) return
          setPlace(place ? null : { top: window.innerHeight - box.bottom < 90 ? box.top - 74 : box.bottom + 2, left: Math.max(12, box.left) })
        }}
      >
        <span style={{ background: `var(--color-seat-${seat})` }} />
      </button>
      {place ? (
        <>
          <button type="button" className="fixed inset-0 z-30 cursor-default" aria-label="Close colors" onClick={() => setPlace(null)} />
          <div className="color-pop" style={place}>
            <SeatDots
              value={seat}
              taken={taken}
              onPick={(next) => {
                onPick(next)
                setPlace(null)
              }}
            />
          </div>
        </>
      ) : null}
    </>
  )
}

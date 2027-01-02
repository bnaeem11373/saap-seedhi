import { useEffect, useState, type ReactNode } from "react"
import { ChevronLeft, ChevronRight, Globe, Plus, SlidersHorizontal, Smartphone, X } from "lucide-react"
import { defaultRoster, type GameMode, type Player } from "@/game/machine"
import { earned, PLAIN_PIECE } from "@/game/pieces"
import { dropRow, pickSeat } from "@/game/roster"
import type { Look, Mode, ThemeId } from "@/game/themes"
import { seatFirst, type Profile } from "@/lib/account/profile"
import { rememberDress, rememberedDress } from "./dress"
import { NameInput } from "./fit"
import { LookSheet, Switch } from "./LookPicker"
import { ModePicker } from "./ModePicker"
import { PieceButton, type Dress } from "./PiecePicker"
import { LegalLinks } from "./Safety"
import { MenuArt } from "./Splash"

type Props = {
  look: Look
  mode: Mode
  initialPlayers: Player[]
  exact: boolean
  kind: GameMode
  onKind: (kind: GameMode) => void
  wins: Record<string, number>
  me: Profile | null
  /** Keeps a signed-in player's new piece in their account. */
  onPiece?: (piece: string) => void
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

export function Setup({ look, mode, initialPlayers, exact, kind, onKind, wins, me, onPiece, tools, nav, theme, onTheme, onName, onStart, onOnline, onInstall, guide }: Props) {
  const [count, setCount] = useState(Math.min(6, Math.max(2, initialPlayers.length)))
  const [rows, setRows] = useState<Player[]>(() => {
    const all = defaultRoster().map((player, index) => initialPlayers[index] ?? player)
    const mine = rememberedDress()
    // Whoever holds the phone is first, and gets the piece they picked last time.
    const dressed = all.map((player, index) => (index === 0 && !player.piece ? { ...player, piece: mine.piece } : player))
    return mine.seat && !all[0]?.piece ? pickSeat(dressed, 0, mine.seat) : dressed
  })
  const [exactFinish, setExactFinish] = useState(exact)
  const [step, setStep] = useState<"menu" | "players">("menu")
  const [lookOpen, setLookOpen] = useState(false)

  const signedIn = me !== null
  useEffect(() => {
    if (me) setRows((current) => seatFirst(current, me))
  }, [me?.name, me?.seat])
  const myPiece = me?.piece
  useEffect(() => {
    // Only the piece: a color picked for this game stays.
    if (myPiece) setRows((current) => current.map((row, index) => (index === 0 ? { ...row, piece: myPiece } : row)))
  }, [myPiece])
  useEffect(() => {
    if (me) setExactFinish(me.exact)
  }, [signedIn])

  const shown = rows.slice(0, count)
  const edit = (index: number, change: Partial<Player>) => {
    if (index === 0 && change.name !== undefined) onName(change.name)
    setRows((current) => current.map((row, at) => (at === index ? { ...row, ...change } : row)))
  }
  const dress = (index: number, { seat, piece }: Partial<Dress>) => {
    if (seat) setRows((current) => pickSeat(current, index, seat))
    if (piece) edit(index, { piece })
    if (index > 0) return
    rememberDress({ ...(seat ? { seat } : {}), ...(piece ? { piece } : {}) })
    if (piece) onPiece?.(piece)
  }
  const remove = (index: number) => {
    setRows((current) => [...dropRow(current.slice(0, count), index), ...current.slice(count)])
    setCount(count - 1)
  }
  const add = () => setCount((current) => Math.min(6, current + 1))
  const winsFor = (name: string) => (me && name === me.name ? me.wins : wins[name.trim()]) || 0
  /** Without a rim that this name has not won yet. Bots never earn one. */
  const pieceOf = (player: Player) => earned(player.piece ?? PLAIN_PIECE, player.kind === "human" ? winsFor(player.name) : 0)

  const exactRow = <Switch label="Exact roll to finish" note="A six rolls again. Three sixes loses the turn." on={exactFinish} onChange={setExactFinish} />

  const list = (
    <ul className="card">
      {shown.map((player, index) => (
        <li key={index} className="player-row">
          <PieceButton seat={player.seat} piece={pieceOf(player)} name={player.name} wins={player.kind === "human" ? winsFor(player.name) : 0} taken={(seat) => shown.slice(0, index).some((other) => other.kind === "human" && other.seat === seat)} onPick={(change) => dress(index, change)} />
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
        <ModePicker value={kind} onChange={onKind} />
        <div className="card">{exactRow}</div>
      </div>
      <div className="screen-foot">
        <button type="button" className="btn" onClick={() => onStart(shown.map((player) => ({ ...player, piece: pieceOf(player) })), exactFinish)}>
          Start game
        </button>
      </div>
    </div>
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

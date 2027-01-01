import type { ReactNode } from "react"
import type { GameState, Player } from "@/game/machine"
import { Board } from "./Board"
import { Dice } from "./Dice"
import { moverPoint } from "./motion"
import { WinPop } from "./WinPop"

type Props = {
  state: GameState
  shake: boolean
  die: { value: number; rollKey: number; waiting?: boolean }
  /** What the main button does now. Without onClick it only says what is happening. */
  action: { label: string; roll?: boolean; onClick?: () => void }
  selfId?: string
  left: ReactNode
  right: ReactNode
  extra?: (player: Player) => ReactNode
  /** Drawn over the board. */
  overlay?: ReactNode
}

/** The latest thing that happened, such as "Ali climbs to 64". */
function news(state: GameState): string {
  if (state.banner && !/('s roll|is rolling|^Your roll)$/.test(state.banner)) return state.banner
  for (let i = state.cues.length - 1; i >= 0; i--) if (state.cues[i].text) return state.cues[i].text
  return "First to 100 wins"
}

export function Table({ state, shake, die, action, selfId, left, right, extra, overlay }: Props) {
  const won = state.phase.type === "won"
  const active = state.phase.type === "won" ? state.phase.who : state.current
  const player = state.players[active]
  const mine = selfId !== undefined && player?.id === selfId
  const title = won ? `${player?.name ?? "Winner"} wins` : mine ? "Your turn" : `${player?.name ?? "Player"}’s turn`
  const dice = <Dice value={die.value} rollKey={die.rollKey} waiting={Boolean(die.waiting)} live={state.phase.type === "rolling"} />
  const tapDie = !(won && action.onClick)

  return (
    <main
      className="shell game"
      data-turn={player?.seat}
      data-won={won ? "true" : undefined}
      style={{ ["--turn" as string]: `var(--color-seat-${player?.seat ?? "gold"})` }}
    >
      <header className="table-head">
        <div className="flex min-w-0 items-center gap-3">{left}</div>
        <div className="tools">{right}</div>
      </header>
      <div className="play">
        <ul className="scores" data-count={state.players.length}>
          {state.players.map((item, index) => (
            <li
              key={item.id ?? `${item.seat}-${index}`}
              data-on={index === active ? "true" : undefined}
              style={{ ["--seat" as string]: `var(--color-seat-${item.seat})` }}
            >
              <span className="score-name">
                <span className="score-dot" />
                <span className="truncate">{item.id !== undefined && item.id === selfId ? "You" : item.name}</span>
                {item.kind === "house" && !/^bot/i.test(item.name) ? <span className="text-sm font-normal text-muted">Bot</span> : null}
                {extra?.(item)}
              </span>
              <span className="score-track" aria-hidden="true">
                <span style={{ width: `${item.pos}%` }} />
              </span>
              <span className="score-pos">{item.pos === 0 ? (state.players.length > 3 ? "–" : "Start") : item.pos}</span>
            </li>
          ))}
        </ul>
        <div className="play-board">
          <Board players={state.players} active={active} mover={moverPoint(state)} shake={shake} champion={won} />
          {overlay}
          {won && player ? <WinPop name={player.name} seat={player.seat} /> : null}
        </div>
        <section className="dock">
          <div className="dock-words">
            <h1 className="turn-name">{title}</h1>
            <p aria-live="polite">{news(state)}</p>
          </div>
          <div className="dock-act">
            {tapDie ? (
              <button
                type="button"
                className="die-btn"
                disabled={!action.onClick}
                aria-label={action.roll ? "Roll the die" : action.label}
                onClick={action.onClick}
              >
                {dice}
                <span className="tabular-nums">{action.label}</span>
              </button>
            ) : (
              <button type="button" className="btn" onClick={action.onClick}>
                {action.label}
              </button>
            )}
          </div>
        </section>
      </div>
    </main>
  )
}

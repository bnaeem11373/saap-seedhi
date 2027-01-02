import type { ReactNode } from "react"
import { Bot, Volume2, VolumeX } from "lucide-react"
import type { Card } from "@/game/cards"
import { unlockedBy } from "@/game/pieces"
import { counts, type GameState, type Player } from "@/game/machine"
import type { Look } from "@/game/themes"
import { Board } from "./Board"
import { Coin } from "./Coin"
import { Dice } from "./Dice"
import { FitText } from "./fit"
import { moversOf, sentSnake } from "./motion"
import { CardPop, Hand, NopeSheet } from "./PowerCards"
import { ReactionLayer, type Shown } from "./Reactions"
import { TapSwitch, isMine, useStepTouch } from "./touch"
import { WinPop } from "./WinPop"

type Props = {
  state: GameState
  look: Look
  shake: boolean
  die: { value: number; rollKey: number; waiting?: boolean }
  /** What the main button does now. Without onClick it only says what is happening. */
  action: { label: string; roll?: boolean; onClick?: () => void }
  /** A second thing to do once the game is over. */
  also?: { label: string; onClick: () => void }
  /** Reloaded: whose cards are shown, and whether they can be played from this phone right now. */
  hand?: { who: number; live: boolean; onPlay: (card: Card, target?: number) => void }
  /** Reloaded: the player at this phone who can stop the card that was just played. */
  nope?: { who: number; named: boolean; seconds?: number | null; onAnswer: (nope: boolean) => void }
  /** How many games the winner has won by now, when this phone knows it. */
  winnerWins?: number
  selfId?: string
  left: ReactNode
  right: ReactNode
  /** Online: whose voice is off on this phone, and what opens when someone taps a player's dot. */
  others?: { quiet: string[]; open: (id: string) => void }
  reactions?: Shown[]
}

/** The latest thing that happened, such as "Ali climbs to 64". */
function news(state: GameState): string {
  if (state.banner && !/('s roll|is rolling|^Your roll)$/.test(state.banner)) return state.banner
  for (let i = state.cues.length - 1; i >= 0; i--) if (state.cues[i].text) return state.cues[i].text
  return "First to 100 wins"
}

export function Table({ state, look, shake, die, action, also, hand, nope, winnerWins, selfId, left, right, others, reactions = [] }: Props) {
  const won = state.phase.type === "won"
  const active = state.phase.type === "won" ? state.phase.who : state.current
  const player = state.players[active]
  const mine = selfId !== undefined && player?.id === selfId
  const rim = won && winnerWins && counts(state.players, active) ? unlockedBy(winnerWins) : undefined
  const title = won ? `${player?.name ?? "Winner"} wins` : mine ? "Your turn" : `${player?.name ?? "Player"}’s turn`
  const dice = (
    <Dice
      value={die.value}
      rollKey={die.rollKey}
      waiting={Boolean(die.waiting)}
      live={state.phase.type === "rolling"}
      mine={isMine(state.players[state.current], selfId)}
    />
  )
  const label = (item: Player) => (item.id !== undefined && item.id === selfId ? "You" : item.name)
  const tapDie = !(won && action.onClick)
  useStepTouch(state, selfId)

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
          {state.players.map((item, index) => {
            const reaction = item.id === undefined ? undefined : reactions.filter((one) => one.by === item.id).at(-1)
            return (
              <li
                key={item.id ?? `${item.seat}-${index}`}
                data-on={index === active ? "true" : undefined}
                style={{ ["--seat" as string]: `var(--color-seat-${item.seat})`, ["--seat-on" as string]: `var(--seat-ink-${item.seat}, var(--seat-ink))` }}
              >
                <span className="score-name">
                  <Dot player={item} self={item.id !== undefined && item.id === selfId} others={others} />
                  {reaction ? (
                    <span key={reaction.id} className="score-react" role="status">
                      {reaction.emoji}
                    </span>
                  ) : null}
                  <FitText text={label(item)} />
                </span>
                <span className="score-track" aria-hidden="true">
                  <span style={{ width: `${item.pos}%` }} />
                </span>
                <span className="score-pos">{item.pos === 0 ? (state.players.length > 3 ? "–" : "Start") : item.pos}</span>
              </li>
            )
          })}
        </ul>
        <div className="play-board">
          <Board players={state.players} active={active} movers={moversOf(state)} sent={sentSnake(state)} plan={state.board} shake={shake} champion={won} look={look} />
          <ReactionLayer shown={reactions} />
          {won && player ? <WinPop seat={player.seat} name={player.name} piece={player.piece} /> : null}
          {state.phase.type === "card" || state.phase.type === "ask" ? <CardPop state={state} /> : null}
        </div>
        <section className="dock">
          <div className="dock-words">
            <h1 className="turn-name">
              <FitText text={title} lines={2} />
            </h1>
            <p aria-live="polite">{rim ? <strong className="text-fg">{rim.name} rim unlocked!</strong> : news(state)}</p>
          </div>
          {hand && state.board && !won ? <Hand key={selfId === undefined ? hand.who : "me"} state={state} {...hand} /> : null}
          <div className="dock-act">
            {tapDie ? (
              <div className="relative">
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
                <TapSwitch onTap={action.onClick} />
              </div>
            ) : (
              <div className="flex flex-1 flex-col items-stretch">
                <button type="button" className="btn" onClick={action.onClick}>
                  {action.label}
                </button>
                {also ? (
                  <button type="button" className="text-btn also-btn" onClick={also.onClick}>
                    {also.label}
                  </button>
                ) : null}
              </div>
            )}
          </div>
        </section>
      </div>
      {nope ? <NopeSheet key={state.cues.at(-1)?.id} state={state} {...nope} /> : null}
    </main>
  )
}

function Dot({ player, self, others }: { player: Player; self: boolean; others: Props["others"] }) {
  const { id } = player
  const coin = <Coin seat={player.seat} name={player.name} piece={player.piece} />
  if (player.kind === "house") {
    return (
      <span className="score-dot" role="img" aria-label="Bot">
        {coin}
        <span className="score-badge">
          <Bot size={11} />
        </span>
      </span>
    )
  }
  if (!others || !id || self) return <span className="score-dot">{coin}</span>
  const muted = others.quiet.includes(id)
  return (
    <button
      type="button"
      className="score-dot"
      aria-label={`Mute, report or block ${player.name}`}
      onClick={() => others.open(id)}
    >
      {coin}
      <span className="score-badge">{muted ? <VolumeX size={10} /> : <Volume2 size={10} />}</span>
    </button>
  )
}

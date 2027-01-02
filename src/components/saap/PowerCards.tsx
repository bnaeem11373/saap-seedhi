import { useState } from "react"
import { CARDS, CARD_TEXT, REACH, holds, isKept, needsTarget, slideTo, targetsFor, whyNot, type Card } from "@/game/cards"
import { CARD_TIME, type GameState } from "@/game/machine"
import type { Seat } from "@/game/rules"
import { Coin } from "./Coin"
import { FIGURES } from "./figures"
import { FitText } from "./fit"
import { Sheet } from "./LookPicker"

/** Every card has its own color, out of the colors of the look. */
const TINT: Record<Card, Seat> = { charm: "ivory", swap: "gold", twice: "amber", snake: "coral", nope: "violet" }

const PIPS = { two: [[-7, -7], [7, 7]], five: [[-8, -8], [8, -8], [0, 0], [-8, 8], [8, 8]] }

/** Drawn around (0, 0), about 64 wide, in the card's ink over the card's color. */
function CardIcon({ card }: { card: Card }) {
  if (card === "charm") {
    return (
      <>
        <path d="M0-35Q15-26 29-26Q31 14 0 35Q-31 14-29-26Q-15-26 0-35z" fill="var(--card-ink)" />
        <g transform="translate(0 2) scale(0.94)">
          {FIGURES.cobra.map((part, index) => (
            <path key={index} d={part.d} fill={part.w ? "none" : part.cut ? "var(--card-ink)" : "var(--card)"} stroke={part.w ? (part.cut ? "var(--card-ink)" : "var(--card)") : undefined} strokeWidth={part.w} strokeLinecap="round" />
          ))}
        </g>
      </>
    )
  }
  if (card === "swap") {
    return (
      <g fill="none" stroke="var(--card-ink)" strokeWidth="9" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-27-4Q-25-24-3-24H24M13-35L25-24 13-13M27 4Q25 24 3 24H-24M-13 13L-25 24-13 35" />
      </g>
    )
  }
  if (card === "twice") {
    return (
      <>
        {([[-13, -12, -14, PIPS.two], [13, 13, 10, PIPS.five]] as const).map(([x, y, turn, pips]) => (
          <g key={x} transform={`translate(${x} ${y}) rotate(${turn})`}>
            <rect x="-21" y="-21" width="42" height="42" rx="9" fill="var(--card-ink)" stroke="var(--card)" strokeWidth="4" />
            {pips.map(([px, py]) => (
              <circle key={`${px}${py}`} cx={px} cy={py} r="4" fill="var(--card)" />
            ))}
          </g>
        ))}
      </>
    )
  }
  // A raised hand with a cross on it.
  if (card === "nope") {
    return (
      <g fill="none" stroke="var(--card-ink)" strokeLinecap="round" strokeLinejoin="round">
        <path d="M-15 0V-22M-4.500-2V-31M6-2V-29M16.500 2V-21M-16 20L-29 5" strokeWidth="9.500" />
        <path d="M-19.500 0Q-19-5-14-5H16Q21-5 21 0V14Q21 34 2 34Q-10 34-17 24L-20 19z" fill="var(--card-ink)" stroke="none" />
        <path d="M-7 5L9 21M9 5L-7 21" stroke="var(--card)" strokeWidth="5.500" />
      </g>
    )
  }
  return (
    <g fill="none" strokeLinecap="round">
      <path d="M20-22C-10-36-34-16-12-4S32 6 18 22C10 31-8 30-24 27" stroke="var(--card-ink)" strokeWidth="12" />
      <ellipse cx="21" cy="-21" rx="14" ry="11" transform="rotate(24 21 -21)" fill="var(--card-ink)" />
      <path d="M33-14L42-10M42-10L46-13M42-10L44-5" stroke="var(--card-ink)" strokeWidth="2.600" />
      <circle cx="24" cy="-25" r="2.600" fill="var(--card)" />
      <path d="M8-27C-12-32-25-16-9-7S30 6 15 20" stroke="var(--card)" strokeWidth="2.400" strokeDasharray="1 7" />
    </g>
  )
}

/** A playing card. Small ones leave out the name. */
export function CardFace({ card, named = false, className = "" }: { card: Card; named?: boolean; className?: string }) {
  const seat = TINT[card]
  const words = CARD_TEXT[card].name.split(" ")
  return (
    <svg
      className={`card-face ${className}`}
      viewBox="0 0 100 140"
      role="img"
      aria-label={CARD_TEXT[card].name}
      style={{ ["--card" as string]: `var(--color-seat-${seat})`, ["--card-ink" as string]: `var(--seat-ink-${seat}, var(--seat-ink))` }}
    >
      <rect x="1.500" y="1.500" width="97" height="137" rx="13" fill="var(--card)" stroke="var(--b1)" strokeWidth="3" />
      <rect x="7.500" y="7.500" width="85" height="125" rx="8.500" fill="none" stroke="var(--card-ink)" strokeWidth="1.800" opacity="0.55" />
      <g transform={named ? "translate(50 52) scale(0.9)" : "translate(50 70) scale(1.08)"}>
        <CardIcon card={card} />
      </g>
      {named ? (
        <text textAnchor="middle" fill="var(--card-ink)" fontFamily="var(--font-sans)" fontSize="15" fontWeight="700">
          {words.length > 1 ? (
            <tspan x="50" y="104">
              {words.slice(0, -1).join(" ")}
            </tspan>
          ) : null}
          <tspan x="50" y={words.length > 1 ? 121 : 114}>
            {words.at(-1)}
          </tspan>
        </text>
      ) : null}
    </svg>
  )
}

/** The card that was just found, played or used up, large over the board. */
export function CardPop({ state }: { state: GameState }) {
  const phase = state.phase
  if (phase.type === "ask") {
    return (
      <div key={state.cues.at(-1)?.id} className="card-pop" data-why="ask" aria-hidden="true" style={{ ["--tint" as string]: `var(--color-seat-${TINT[phase.card]})` }}>
        <div className="card-pop-card">
          <CardFace card={phase.card} named />
        </div>
        <p>{state.banner}</p>
        <p className="card-pop-wait">Will anyone say nope?</p>
      </div>
    )
  }
  if (phase.type !== "card") return null
  return (
    <div
      key={state.cues.at(-1)?.id}
      className="card-pop"
      data-why={phase.why}
      data-moves={phase.moves.length > 0 ? "true" : undefined}
      aria-hidden="true"
      style={{ ["--card-time" as string]: `${CARD_TIME}s`, ["--tint" as string]: `var(--color-seat-${TINT[phase.card]})` }}
    >
      <div className="card-pop-card">
        <CardFace card={phase.card} named />
      </div>
      <p>{state.banner}</p>
    </div>
  )
}

/** What happens if the card goes ahead, told to the player who can stop it. */
function outcome(state: GameState, who: number): string {
  const phase = state.phase
  if (phase.type !== "ask") return ""
  const them = state.players[state.current]!
  if (phase.card === "twice") return `${them.name} wants to roll twice.`
  const target = state.players[phase.target ?? -1]
  if (!target) return ""
  const mine = phase.target === who
  const other = mine ? "you" : target.name
  const you = mine ? "You" : target.name
  if (phase.card === "swap") return `${them.name} wants to swap with ${other}. ${you} would go from ${target.pos} to ${them.pos}.`
  if (mine && holds(target, "charm")) return `${them.name} sends a snake after you. Your Snake charmer will block it anyway.`
  return `${them.name} sends a snake after ${other}. ${you} would go from ${target.pos} to ${state.board ? slideTo(state.board, target.pos) : target.pos}.`
}

/** Asks the holder of a Nope whether they want to stop the card that was just played. */
export function NopeSheet({ state, who, named, seconds, onAnswer }: { state: GameState; who: number; named: boolean; seconds?: number | null; onAnswer: (nope: boolean) => void }) {
  const phase = state.phase
  const player = state.players[who]
  if (phase.type !== "ask" || !player) return null
  return (
    <Sheet title={named ? `${player.name}, use your Nope?` : "Use your Nope?"}>
      <div className="nope-ask">
        <CardFace card={phase.card} />
        <p>{outcome(state, who)}</p>
      </div>
      <div className="flex flex-col gap-2.5">
        <button type="button" className="btn" onClick={() => onAnswer(true)}>
          Yes, stop it
        </button>
        <button type="button" className="btn btn-soft" onClick={() => onAnswer(false)}>
          No, let it happen
        </button>
      </div>
      {seconds ? (
        <p className="text-center text-sm tabular-nums text-muted">Counts as no in {seconds}</p>
      ) : null}
    </Sheet>
  )
}

/** The cards of one player, next to the die. Opens the sheet where they are played. */
export function Hand({ state, who, live, onPlay }: { state: GameState; who: number; live: boolean; onPlay: (card: Card, target?: number) => void }) {
  const [open, setOpen] = useState(false)
  const hand = state.players[who]?.cards ?? []
  const ready = live && hand.some((card) => whyNot(state, card) === null)
  return (
    <>
      <button
        type="button"
        className="hand"
        data-ready={ready ? "true" : undefined}
        aria-label={hand.length === 0 ? "No power cards yet" : `Power cards: ${hand.map((card) => CARD_TEXT[card].name).join(", ")}`}
        onClick={() => setOpen(true)}
      >
        <span className="hand-cards" data-count={hand.length}>
          {hand.length === 0 ? <span className="card-slot" /> : hand.map((card, index) => <CardFace key={`${card}-${index}`} card={card} />)}
        </span>
        <span className="hand-word">{ready ? "Play" : hand.length === 1 ? "1 card" : hand.length === 0 ? "No cards" : `${hand.length} cards`}</span>
      </button>
      {open ? (
        <HandSheet
          state={state}
          who={who}
          live={live}
          onPlay={(card, target) => {
            setOpen(false)
            onPlay(card, target)
          }}
          onClose={() => setOpen(false)}
        />
      ) : null}
    </>
  )
}

function HandSheet({ state, who, live, onPlay, onClose }: { state: GameState; who: number; live: boolean; onPlay: (card: Card, target?: number) => void; onClose: () => void }) {
  const [aim, setAim] = useState<Card | null>(null)
  const hand = state.players[who]?.cards ?? []
  const aiming = aim && hand.includes(aim) && live && whyNot(state, aim) === null ? aim : null
  if (aiming) {
    return (
      <Sheet title={aiming === "swap" ? "Swap with who?" : "Send it after who?"} onClose={onClose}>
        <ul className="card">
          {targetsFor(state, aiming).map((index) => {
            const player = state.players[index]!
            return (
              <li key={player.id ?? index}>
                <button type="button" className="row-item" onClick={() => onPlay(aiming, index)}>
                  <Coin seat={player.seat} name={player.name} piece={player.piece} className="coin coin-row" />
                  <FitText text={player.name} className="font-semibold" />
                  <span className="text-muted">Square {player.pos}</span>
                </button>
              </li>
            )
          })}
        </ul>
        {aiming === "swap" ? <p className="text-sm text-muted">Only players within {REACH} squares of you.</p> : null}
        <button type="button" className="btn btn-soft" onClick={() => setAim(null)}>
          Back
        </button>
      </Sheet>
    )
  }
  return (
    <Sheet title="Power cards" onClose={onClose}>
      {hand.length > 0 ? (
        <ul className="hand-list">
          {hand.map((card, index) => {
            const stop = live || isKept(card) ? whyNot(state, card) : "You can play it at the start of your turn."
            return (
              <li key={`${card}-${index}`}>
                <CardFace card={card} />
                <div className="min-w-0 flex-1">
                  <h3 className="text-lg font-semibold leading-tight">{CARD_TEXT[card].name}</h3>
                  <p className="text-sm text-muted">{CARD_TEXT[card].what}</p>
                  {stop ? (
                    isKept(card) ? null : <p className="mt-1 text-sm font-semibold">{stop}</p>
                  ) : (
                    <button type="button" className="btn btn-small" aria-label={`Play ${CARD_TEXT[card].name}`} onClick={() => (needsTarget(card) ? setAim(card) : onPlay(card))}>
                      Play
                    </button>
                  )}
                </div>
              </li>
            )
          })}
        </ul>
      ) : null}
      <CardGuide hand={hand} />
    </Sheet>
  )
}

/** What the star squares do, and the cards that are not in the hand already. */
export function CardGuide({ hand = [] }: { hand?: Card[] }) {
  const rest = CARDS.filter((card) => !hand.includes(card))
  return (
    <div className="card-guide">
      <p className="text-muted">
        <span className="star-word" aria-hidden="true">
          ★
        </span>{" "}
        Land on a star to find a card. Hold up to two, and play one before you roll.
      </p>
      <ul>
        {rest.map((card) => (
          <li key={card}>
            <CardFace card={card} />
            <span className="min-w-0">
              <strong className="block leading-tight">{CARD_TEXT[card].name}</strong>
              <span className="block text-sm text-muted">{CARD_TEXT[card].what}</span>
            </span>
          </li>
        ))}
      </ul>
    </div>
  )
}

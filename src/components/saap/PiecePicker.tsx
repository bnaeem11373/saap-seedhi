import { useState } from "react"
import { ChevronRight, Lock } from "lucide-react"
import { FINISHES, STYLES, isOpen, readPiece, writePiece, type Finish } from "@/game/pieces"
import { SEATS, type Seat } from "@/game/rules"
import { Coin } from "./Coin"
import { Sheet } from "./LookPicker"

/** What the colors look like, as the saved names are from an older palette. */
export const SEAT_NAMES: Record<Seat, string> = {
  gold: "Blue",
  jade: "Yellow",
  coral: "Red",
  ivory: "Green",
  violet: "Purple",
  amber: "Orange",
  pink: "Pink",
  teal: "Teal",
  brown: "Brown",
  sky: "Light blue",
  lime: "Lime",
  grey: "Grey",
}

export type Dress = { seat: Seat; piece: string }

type Props = Dress & {
  name: string
  /** Games won against other people, which unlock the metal rims. */
  wins: number
  /** Colors of players who came first. Taking one from somebody later gives them a free one. */
  taken?: (seat: Seat) => boolean
  onPick: (change: Partial<Dress>) => void
}

/** The player's own piece. Tap it to change the color, the figure or the rim. */
export function PieceButton(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="coin-btn" aria-label={`${props.name}: change piece`} aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Coin seat={props.seat} name={props.name} piece={props.piece} />
      </button>
      {open ? <PieceSheet {...props} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

/** The same as a line in a form. */
export function PieceRow(props: Props) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button type="button" className="row-item" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Coin seat={props.seat} name={props.name} piece={props.piece} className="coin coin-row" />
        <span className="flex-1 font-semibold">Your piece</span>
        <span className="text-muted">Change</span>
        <ChevronRight size={18} className="text-muted" />
      </button>
      {open ? <PieceSheet {...props} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

function PieceSheet({ name, seat, piece, wins, taken, onPick, onClose }: Props & { onClose: () => void }) {
  const { style, finish } = readPiece(piece)
  const [asked, setAsked] = useState<Finish | null>(null)
  const locked = FINISHES.find((item) => item.id === asked && !isOpen(item.id, wins)) ?? FINISHES.find((item) => !isOpen(item.id, wins))
  return (
    <Sheet title={name.trim() ? `${name.trim()}’s piece` : "Your piece"} onClose={onClose}>
      <div className="piece-show">
        <Coin key={`${seat}-${piece}`} seat={seat} name={name} piece={piece} className="coin coin-show" />
        <div className="piece-colors" role="group" aria-label="Color">
          {SEATS.map((item) => {
            const gone = item !== seat && taken?.(item)
            return (
              <button
                key={item}
                type="button"
                className="seat-dot"
                aria-label={gone ? `${SEAT_NAMES[item]}, taken` : SEAT_NAMES[item]}
                aria-pressed={item === seat}
                disabled={gone}
                style={{ background: `var(--color-seat-${item})` }}
                onClick={() => onPick({ seat: item })}
              />
            )
          })}
        </div>
      </div>
      <div className="piece-rims" role="group" aria-label="Rim">
        {FINISHES.map((item) => {
          const open = isOpen(item.id, wins)
          return (
            <button
              key={item.id}
              type="button"
              className="piece-tile"
              aria-pressed={item.id === finish}
              aria-label={open ? item.name : `${item.name}, unlocks after ${item.wins} wins`}
              data-locked={open ? undefined : "true"}
              onClick={() => (open ? onPick({ piece: writePiece({ style, finish: item.id }) }) : setAsked(item.id))}
            >
              <Coin seat={seat} name={name} piece={writePiece({ style, finish: item.id })} />
              <span>
                {open ? null : <Lock size={11} aria-hidden="true" />}
                {open ? item.name : `${item.wins} wins`}
              </span>
            </button>
          )
        })}
      </div>
      {locked ? (
        <p className="text-sm text-muted" role="status">
          {locked.name} unlocks after {locked.wins} wins against other people. {wins === 0 ? "No wins yet." : wins === 1 ? "1 win so far." : `${wins} wins so far.`}
        </p>
      ) : null}
      <div className="piece-grid" role="group" aria-label="Style">
        {STYLES.map((item) => (
          <button
            key={item.id}
            type="button"
            className="piece-tile"
            aria-pressed={item.id === style}
            onClick={() => onPick({ piece: writePiece({ style: item.id, finish }) })}
          >
            <Coin seat={seat} name={name} piece={item.id} />
            <span>{item.name}</span>
          </button>
        ))}
      </div>
    </Sheet>
  )
}

import type { Seat } from "@/game/rules"
import { readPiece, type Finish, type Style } from "@/game/pieces"
import { FIGURES } from "./figures"

/** Each rim is the metal, its light side and its dark edge. */
const METAL: Record<Exclude<Finish, "plain">, [metal: string, light: string, edge: string]> = {
  silver: ["#bcc4cb", "#f7f9fb", "#747d86"],
  gold: ["#f1b71f", "#fff0a8", "#96640a"],
  diamond: ["#9fe3f7", "#ffffff", "#3f8fb5"],
}

const SPARK = "M0-9Q1.500-1.500 9 0Q1.500 1.500 0 9Q-1.500 1.500-9 0Q-1.500-1.500 0-9z"

/**
 * What a piece looks like around (0, 0), with a radius of 29. The coin is always the player's color, so
 * everyone can be told apart whatever figure or rim they picked.
 */
export function CoinArt({ seat, name, piece, still = false }: { seat: Seat; name: string; piece?: string; still?: boolean }) {
  const { style, finish } = readPiece(piece)
  const color = `var(--color-seat-${seat})`
  const ink = `var(--seat-ink-${seat}, var(--seat-ink))`
  const rim = finish === "plain" ? null : METAL[finish]
  return (
    <>
      <circle r="29" fill={color} stroke="var(--b1)" strokeWidth="5" />
      {rim ? (
        <>
          <circle r="26.500" fill="none" stroke={rim[2]} strokeWidth="7" />
          <circle r="27" fill="none" stroke={rim[0]} strokeWidth="5" />
          {/* Light from the top left. A diamond rim is cut into facets. */}
          {finish === "diamond" ? (
            <circle r="27" fill="none" stroke={rim[1]} strokeWidth="5" strokeDasharray="7.07 14.14" />
          ) : (
            <path d="M-26-7.300A27 27 0 0 1-7.300-26M7.300 26A27 27 0 0 0 16 21.700" fill="none" stroke={rim[1]} strokeWidth="3.600" strokeLinecap="round" />
          )}
        </>
      ) : null}
      <g transform={rim ? "scale(0.94)" : "scale(1.08)"}>
        {style === "letter" ? (
          <text y="10.500" textAnchor="middle" fill={ink} fontFamily="var(--font-sans)" fontSize="29" fontWeight="700">
            {name.trim().charAt(0).toUpperCase() || "?"}
          </text>
        ) : (
          <FigureParts style={style} color={color} ink={ink} />
        )}
      </g>
      {finish === "diamond" ? (
        <g fill="#fff" stroke="#3f8fb5" strokeWidth="1.200">
          <path className={still ? undefined : "spark"} d={SPARK} transform="translate(20 -20)" />
          <path className={still ? undefined : "spark spark-late"} d={SPARK} transform="translate(-21 19) scale(0.7)" />
        </g>
      ) : null}
    </>
  )
}

type FigureProps = { style: Exclude<Style, "letter">; color: string; ink: string }

function FigureParts({ style, color, ink }: FigureProps) {
  return FIGURES[style].map((part, index) => {
    const tone = part.color ?? (part.cut ? color : ink)
    return (
      <path
        key={index}
        d={part.d}
        transform={part.turn ? `rotate(${part.turn})` : part.size ? `scale(${part.size})` : undefined}
        fill={part.w ? "none" : tone}
        stroke={part.w ? tone : undefined}
        strokeWidth={part.w}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    )
  })
}

/** Only the figure, without its coin. */
export function Figure(props: FigureProps) {
  return (
    <svg className="figure" viewBox="-24 -24 48 48" aria-hidden="true">
      <FigureParts {...props} />
    </svg>
  )
}

/** The same piece outside the board. */
export function Coin({ seat, name, piece, className = "coin" }: { seat: Seat; name: string; piece?: string; className?: string }) {
  return (
    <svg className={className} viewBox="-32 -32 64 64" aria-hidden="true">
      <CoinArt seat={seat} name={name} piece={piece} />
    </svg>
  )
}

/** A player's piece in a list. */
export function Token({ player, large }: { player: { name: string; seat: Seat; piece?: string }; large?: boolean }) {
  return <Coin seat={player.seat} name={player.name} piece={player.piece} className={large ? "token token-large" : "token"} />
}

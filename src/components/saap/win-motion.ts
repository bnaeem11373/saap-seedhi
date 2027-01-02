import { cellSize, squareCenter } from "@/game/rules"

/** Where the board is drawn inside the layer over it, in screen pixels. */
export type Spot = { w: number; h: number; scale: number; x: number; y: number }

const CELL = cellSize()
export const HOME = squareCenter(100)
/** The board's drawing fills the layer and starts at 14, 14 (see the viewBox in Board). */
export function boardSpot(w: number, h: number): Spot {
  const scale = Math.min(w / 968, h / 1020)
  return { w, h, scale, x: (w - 968 * scale) / 2 - 14 * scale, y: (h - 1020 * scale) / 2 - 14 * scale }
}

/** When the coin lands and the confetti bursts out from behind it. */
const LAND = 1.02
/** From its middle to its edge, where the confetti starts. */
const COIN = 0.18
const SQUARE_DELAY = 0.062
const SQUARE_TIME = 0.6

const TILES = Array.from({ length: 100 }, (_, index) => {
  const at = squareCenter(index + 1)
  return { at, far: Math.hypot(at.x - HOME.x, at.y - HOME.y) / CELL }
})

export const WAVE_END = Math.max(...TILES.map((tile) => tile.far)) * SQUARE_DELAY + SQUARE_TIME

/** Each square turns over once in the theme's colors, the nearest to 100 first. */
export function drawWave(ctx: CanvasRenderingContext2D, spot: Spot, t: number, colors: string[]) {
  const size = CELL * spot.scale
  for (const { at, far } of TILES) {
    const part = (t - far * SQUARE_DELAY) / SQUARE_TIME
    if (part <= 0 || part >= 1) continue
    const ring = Math.round(far) + (part < 0.5 ? 0 : 1)
    const wide = Math.abs(Math.cos(part * Math.PI)) * size
    ctx.globalAlpha = Math.min(1, Math.sin(part * Math.PI) * 2.2)
    ctx.fillStyle = colors[ring % colors.length]!
    ctx.fillRect(spot.x + at.x * spot.scale - wide / 2, spot.y + at.y * spot.scale - size / 2, wide, size)
  }
  ctx.globalAlpha = 1
}

/** Lengths are parts of the board's width, times are seconds. */
type Piece = { at: number; x: number; y: number; vx: number; vy: number; fall: number; size: number; turn: number; spin: number; tumble: number; sway: number; color: number; shape: number }

const DRAG = 2.4
const between = (low: number, high: number) => low + Math.random() * (high - low)

/** One big burst from behind the coin, then a light rain for a few seconds. */
export function makeConfetti(colors: number): Piece[] {
  const common = (index: number) => ({
    size: between(0.022, 0.04),
    turn: between(0, 6.3),
    spin: between(-4, 4),
    tumble: between(4, 9),
    sway: between(0, 6.3),
    color: index % colors,
    shape: index % 3,
  })
  const burst = Array.from({ length: 70 }, (_, index) => {
    const angle = between(0, Math.PI * 2)
    const speed = between(0.7, 2.3)
    return { ...common(index), at: LAND, x: 0.5 + Math.cos(angle) * COIN, y: 0.44 + Math.sin(angle) * COIN, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - 0.55, fall: between(0.22, 0.4) }
  })
  const rain = Array.from({ length: 46 }, (_, index) => {
    const fall = between(0.2, 0.34)
    return { ...common(index), at: between(2, 7.5), x: between(0, 1), y: -0.06, vx: 0, vy: fall, fall }
  })
  return [...burst, ...rain]
}

/** When the slowest piece has left the board. */
export function lastPiece(pieces: Piece[]) {
  return Math.max(...pieces.map((piece) => piece.at + 1 + (1.3 - piece.y) / piece.fall))
}

export function drawConfetti(ctx: CanvasRenderingContext2D, spot: Spot, t: number, pieces: Piece[], colors: string[], look: string) {
  for (const piece of pieces) {
    const age = t - piece.at
    if (age <= 0) continue
    const coast = (1 - Math.exp(-DRAG * age)) / DRAG
    const x = (piece.x + piece.vx * coast + Math.sin(piece.sway + age * 2) * 0.018) * spot.w
    const y = piece.y * spot.h + (piece.vy * coast + piece.fall * (age - coast)) * spot.w
    if (y > spot.h + 30) continue
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(piece.turn + piece.spin * age)
    ctx.scale(piece.size * spot.w, piece.size * spot.w * (0.35 + 0.65 * Math.abs(Math.cos(piece.sway + piece.tumble * age))))
    ctx.fillStyle = colors[piece.color]!
    shape(ctx, look, piece.shape)
    ctx.restore()
  }
}

/** About one unit across: leaves and flowers, game pieces, block print stamps, paws, fish and yarn, or lightning, iron nuts and shards. */
function shape(ctx: CanvasRenderingContext2D, look: string, kind: number) {
  const dot = (x: number, y: number, r: number) => {
    ctx.moveTo(x + r, y)
    ctx.arc(x, y, r, 0, Math.PI * 2)
  }
  ctx.beginPath()
  if (look === "garden") {
    if (kind < 2) {
      ctx.moveTo(-0.75, 0)
      ctx.quadraticCurveTo(0, -0.62, 0.75, 0)
      ctx.quadraticCurveTo(0, 0.62, -0.75, 0)
    } else {
      for (let i = 0; i < 5; i++) dot(Math.cos(i * 1.2566) * 0.33, Math.sin(i * 1.2566) * 0.33, 0.27)
    }
    ctx.fill()
    return
  }
  if (look === "ragdoll") {
    if (kind === 0) {
      ctx.ellipse(0, 0.22, 0.42, 0.33, 0, 0, Math.PI * 2)
      for (const [x, y] of [[-0.5, -0.12], [-0.19, -0.42], [0.19, -0.42], [0.5, -0.12]] as const) dot(x, y, 0.17)
      ctx.fill()
    } else if (kind === 1) {
      ctx.moveTo(-0.7, 0)
      ctx.quadraticCurveTo(-0.15, -0.6, 0.35, 0)
      ctx.lineTo(0.78, -0.36)
      ctx.lineTo(0.78, 0.36)
      ctx.lineTo(0.35, 0)
      ctx.quadraticCurveTo(-0.15, 0.6, -0.7, 0)
      ctx.fill()
    } else {
      dot(0, 0, 0.5)
      ctx.fill()
      ctx.beginPath()
      for (const r of [0.16, 0.32]) {
        ctx.moveTo(r, -0.42)
        ctx.quadraticCurveTo(-r, 0, r, 0.42)
      }
      ctx.lineWidth = 0.08
      ctx.strokeStyle = "rgb(255 255 255 / 0.65)"
      ctx.stroke()
    }
    return
  }
  if (look === "doomsday") {
    if (kind === 0) {
      for (const [x, y] of [[0.14, -0.8], [-0.42, 0.1], [-0.04, 0.1], [-0.16, 0.8], [0.42, -0.14], [0.04, -0.14], [0.36, -0.8]] as const) ctx.lineTo(x, y)
    } else if (kind === 1) {
      for (let i = 0; i < 6; i++) ctx.lineTo(Math.cos(i * 1.0472) * 0.52, Math.sin(i * 1.0472) * 0.52)
      ctx.closePath()
      dot(0, 0, 0.22)
    } else {
      for (const [x, y] of [[-0.7, 0.1], [0.1, -0.3], [0.7, -0.05], [-0.05, 0.28]] as const) ctx.lineTo(x, y)
    }
    ctx.fill("evenodd")
    return
  }
  if (look === "print") {
    if (kind === 0) {
      ctx.moveTo(0, -0.7)
      ctx.lineTo(0.5, 0)
      ctx.lineTo(0, 0.7)
      ctx.lineTo(-0.5, 0)
    } else if (kind === 1) {
      for (let i = 0; i < 8; i++) ctx.lineTo(Math.cos(i * 0.7854) * (i % 2 ? 0.26 : 0.72), Math.sin(i * 0.7854) * (i % 2 ? 0.26 : 0.72))
    } else {
      ctx.rect(-0.62, -0.2, 1.24, 0.4)
    }
    ctx.fill()
    return
  }
  if (kind === 0) {
    // A little die, its dots cut out.
    ctx.rect(-0.55, -0.55, 1.1, 1.1)
    for (const [x, y] of [[-0.27, -0.27], [0, 0], [0.27, 0.27]] as const) dot(x, y, 0.12)
    ctx.fill("evenodd")
  } else if (kind === 1) {
    dot(0, 0, 0.5)
    ctx.fill()
  } else {
    ctx.rect(-0.62, -0.2, 1.24, 0.4)
    ctx.fill()
  }
}

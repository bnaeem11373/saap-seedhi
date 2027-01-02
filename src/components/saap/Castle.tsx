import { snakeCurve, type Link } from "@/game/rules"

/** An iron castle under a green storm, for the Doomsday look. */

type Tower = { x: number; w: number; top: number; spire: number }

const FOOT = 478
const TOWERS: Tower[] = [
  { x: 116, w: 25, top: 384, spire: 62 },
  { x: 153, w: 35, top: 322, spire: 88 },
  { x: 205, w: 56, top: 252, spire: 128 },
  { x: 257, w: 37, top: 300, spire: 98 },
  { x: 297, w: 27, top: 364, spire: 70 },
]
const TIP = { x: 205, y: 252 - 128 - 14 }

const TEETH = (from: number, to: number, y: number) => {
  const count = Math.max(3, Math.round((to - from) / 9) | 1)
  const step = (to - from) / count
  return Array.from({ length: count }, (_, i) => `L${(from + i * step).toFixed(1)} ${i % 2 ? y + 6 : y}L${(from + (i + 1) * step).toFixed(1)} ${i % 2 ? y + 6 : y}`).join("")
}

/** A tower with a wider top, teeth along its edge and a tall spire. `from` 0.5 draws only its lit right half. */
const tower = ({ x, w, top, spire }: Tower, from = 0) => {
  const a = x - w / 2 + w * from
  const b = x + w / 2
  const cap = w * 0.15
  const left = from ? a : a - cap
  return `M${a} ${FOOT}V${top + 22}L${left} ${top + 10}V${top}${TEETH(left, b + cap, top)}V${top + 10}L${b} ${top + 22}V${FOOT}z
    M${from ? x : x - w * 0.56} ${top + 1}Q${from ? x : x - w * 0.16} ${top - spire * 0.34} ${x} ${top - spire}Q${x + w * 0.16} ${top - spire * 0.34} ${x + w * 0.56} ${top + 1}z`
}

const WALL = `M100 ${FOOT}V418${TEETH(100, 314, 418)}V${FOOT}z`
const DARK = TOWERS.map((item) => tower(item)).join("") + WALL
const LIT = TOWERS.map((item) => tower(item, 0.5)).join("")
const MASTS = TOWERS.map(({ x, top, spire }) => `M${x} ${top - spire + 4}v-18`).join("")

const WINDOWS: [x: number, y: number, size: number][] = [
  [205, 300, 1.5], [192, 344, 1], [218, 344, 1], [205, 384, 1.2], [153, 358, 1.1], [153, 396, 0.9], [257, 338, 1.1], [257, 380, 0.9], [116, 414, 0.8], [297, 396, 0.8],
]
const arch = (x: number, y: number, size: number) => `M${x - 4 * size} ${y + 9 * size}V${y - 3 * size}Q${x - 4 * size} ${y - 8 * size} ${x} ${y - 11 * size}Q${x + 4 * size} ${y - 8 * size} ${x + 4 * size} ${y - 3 * size}V${y + 9 * size}z`

const CRAG = "M34 720 62 600 84 560 88 512 102 474H312L330 520 352 548 360 610 392 660V720z"
const CRAG_LIT = "M205 474H312L330 520 352 548 360 610 392 660V720H250L270 640 240 600 262 560 232 520z"

const BOLT = `M262 -300 236 -40 262 -46 214 40 238 34 ${TIP.x} ${TIP.y} 226 20 206 26 246 -60 222 -54z`
const FORKS = "M238-44 300 10 290 12 330 66M224 32 168 74 176 78 140 116"

function Castle() {
  return (
    <>
      <path d={MASTS} stroke="var(--castle)" strokeWidth="3" strokeLinecap="round" />
      <path d={DARK} fill="var(--castle)" />
      <path d={LIT} fill="var(--castle-lit)" />
      <path d={`M${TIP.x} ${TIP.y + 2}l26 6-9 6 9 6-26 3z`} fill="var(--flag)" />
      <path d={`M187 ${FOOT}V448Q187 430 205 420Q223 430 223 448V${FOOT}z`} fill="var(--castle-deep)" />
      <g data-part="windows" fill="var(--glow)">
        {WINDOWS.map(([x, y, size]) => (
          <path key={`${x}-${y}`} d={arch(x, y, size)} />
        ))}
      </g>
      <path d={`M192 ${FOOT}V450Q192 436 205 428Q218 436 218 450V${FOOT}z`} fill="var(--glow)" opacity="0.5" />
      <path d="M192 448h26M192 460h26M198 434v44M205 428v50M212 434v44" stroke="var(--castle-deep)" strokeWidth="2.5" />
      <path d={CRAG} fill="var(--crag)" />
      <path d={CRAG_LIT} fill="var(--crag-lit)" />
    </>
  )
}

/** The opening leaves more sky above the castle, so the lightning has somewhere to come from. */
const LOWER = "translate(41 95.600) scale(0.8)"

/** Runs on far past the picture, for screens of any shape. `place` moves the lightning along with the castle. */
function Storm({ id, place }: { id: string; place?: string }) {
  return (
    <>
      <defs>
        <radialGradient id={`${id}-sky`} gradientUnits="userSpaceOnUse" cx="205" cy="400" r="460">
          <stop offset="0" stopColor="var(--sky-2)" />
          <stop offset="1" stopColor="var(--sky-1)" />
        </radialGradient>
      </defs>
      <rect x="-900" y="-700" width="2200" height="1900" fill={`url(#${id}-sky)`} />
      <path data-part="flash" className="storm-flash" d="M-900-700H1300V1200H-900z" fill="var(--bolt)" opacity="0" />
      <path d="M-900 470-620 380-470 450-300 330-180 430-60 356 20 440 70 404 150 470 290 380 350 440 440 340 560 430 700 350 860 450 1300 380V1200H-900z" fill="var(--peaks)" />
      <g data-part="bolt" className="storm-bolt" transform={place} strokeLinecap="round" strokeLinejoin="round">
        <path d={BOLT} fill="var(--bolt)" stroke="var(--glow)" strokeWidth="9" strokeOpacity="0.25" />
        <path d={FORKS} fill="none" stroke="var(--bolt)" strokeWidth="2.5" />
        <path d={BOLT} fill="var(--bolt)" />
      </g>
    </>
  )
}

const puffs = (list: [x: number, y: number, r: number][]) => list.map(([x, y, r]) => `M${x - r} ${y}a${r} ${r * 0.62} 0 1 0 ${r * 2} 0a${r} ${r * 0.62} 0 1 0 ${-r * 2} 0`).join("")
/** Everything above the puffs is cloud too. */
const CLOUD_BACK = `M-900-900V10H1300V-900z${puffs([[-560, 20, 120], [-360, 4, 110], [-180, 26, 110], [-60, 24, 90], [60, 6, 84], [170, 20, 70], [300, 4, 96], [420, 26, 90], [570, 8, 110], [760, 24, 120], [960, 6, 120]])}`
const CLOUD_FRONT = `M-900-900V-28H1300V-900z${puffs([[-560, -30, 120], [-360, -20, 110], [-180, -34, 100], [-40, -22, 96], [86, -30, 92], [212, -34, 84], [330, -26, 96], [450, -16, 80], [600, -30, 110], [780, -18, 110], [980, -30, 120]])}`

const SNAKE = "M-44 640C40 694 190 696 276 656C372 610 352 528 262 530C180 532 100 574 78 496"
const RUNGS = Array.from({ length: 9 }, (_, i) => `M${(262 - i * 6.6).toFixed(1)} ${650 - i * 20}h${(38 - i * 1.7).toFixed(1)}`).join("")

export function CastleArt() {
  return (
    <svg className="splash-art" viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <Storm id="storm-splash" place={LOWER} />
      <g transform="translate(0 50)">
        <g data-part="clouds">
          <path d={CLOUD_BACK} fill="var(--cloud-2)" />
          <path d={CLOUD_FRONT} fill="var(--cloud-1)" />
        </g>
      </g>
      <g data-part="castle">
        <g transform={LOWER}>
          <Castle />
        </g>
        <path d={CRAG} fill="var(--crag)" />
        <path d={CRAG_LIT} fill="var(--crag-lit)" />
      </g>
      <path data-part="rails" d="M258 668 196 478M306 664 214 478" stroke="var(--rail)" strokeWidth="7" strokeLinecap="round" />
      <path data-part="rungs" d={RUNGS} stroke="var(--rung)" strokeWidth="6" strokeLinecap="round" />
      <path data-part="snake-body" d={SNAKE} fill="none" stroke="var(--iron-edge)" strokeWidth="54" strokeLinecap="round" />
      <path data-part="snake-body" d={SNAKE} fill="none" stroke="var(--snake-a)" strokeWidth="44" strokeLinecap="round" />
      <path data-part="snake-dots" d={SNAKE} fill="none" stroke="var(--snake-a-lt)" strokeWidth="12" strokeDasharray="18 9" strokeDashoffset="-6" />
      <g data-part="snake-head" transform="translate(72 478) rotate(-106)">
        <path className="tongue" d="M44 0h22l13-9M66 0l13 9" stroke="var(--tongue)" strokeWidth="5" fill="none" strokeLinecap="round" />
        <path d="M54 0Q54-13 40-17L14-26Q-4-40-24-32L-34-14V14L-24 32Q-4 40 14 26L40 17Q54 13 54 0z" fill="var(--snake-a)" stroke="var(--iron-edge)" strokeWidth="5" strokeLinejoin="round" />
        <path d="M30 0 6-11-26-7V7L6 11z" fill="var(--snake-a-lt)" />
        <path d="M6-11V11M-10-9V9" stroke="var(--iron-edge)" strokeWidth="2.500" />
        <path d="M-4-27Q14-28 32-14Q10-10-4-27zM-4 27Q14 28 32 14Q10 10-4 27z" fill="var(--glow)" stroke="var(--iron-edge)" strokeWidth="2.500" strokeLinejoin="round" />
        <path d="M44-7 47-5M44 7 47 5" stroke="var(--iron-edge)" strokeWidth="4" strokeLinecap="round" />
      </g>
      <path data-part="ground" d="M-900 700 20 690 60 668 104 696 170 704 236 690 290 700 344 668 400 690 1300 700V1200H-900z" fill="var(--ground)" />
    </svg>
  )
}

/** The castle always fits; the sky runs on past it. */
export function CastleHeader() {
  return (
    <svg className="menu-art" viewBox="0 100 390 424" preserveAspectRatio="xMidYMax meet" aria-hidden="true">
      <Storm id="storm-menu" />
      <g transform="translate(0 124)">
        <path d={CLOUD_BACK} fill="var(--cloud-2)" />
      </g>
      <Castle />
      <path d="M-900 520-300 505-80 516 30 496 90 512 200 506 300 516 372 494 480 512 1300 505V1200H-900z" fill="var(--ground)" />
    </svg>
  )
}

/** For the look picker. */
export function CastleTile() {
  return (
    <svg viewBox="-150 100 690 320" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <Storm id="storm-tile" />
      <Castle />
    </svg>
  )
}

/** On the board: armored snakes, one in cloak green and the next in iron. */
export function IronSnakes({ links }: { links: Link[] }) {
  return links.filter((link) => link.kind === "snake").map((link, index) => {
    const { d } = snakeCurve(link)
    const tone = index % 2 ? "b" : "a"
    return (
      <g key={link.start} fill="none">
        <path d={d} stroke="var(--iron-edge)" strokeWidth="23" strokeLinecap="round" />
        <path d={d} stroke={`var(--snake-${tone})`} strokeWidth="17" strokeLinecap="round" />
        <path d={d} stroke="var(--iron-edge)" strokeOpacity="0.55" strokeWidth="17" strokeDasharray="2.500 11" />
        <path d={d} stroke={`var(--snake-${tone}-lt)`} strokeWidth="4" strokeDasharray="7 6.500" strokeDashoffset="-5" />
      </g>
    )
  })
}

export function IronHeads({ links }: { links: Link[] }) {
  return links.filter((link) => link.kind === "snake").map((link, index) => {
    const { head, angle } = snakeCurve(link)
    const tone = index % 2 ? "b" : "a"
    return (
      <g key={link.start} transform={`translate(${head.x} ${head.y}) rotate(${angle})`} strokeLinejoin="round" strokeLinecap="round">
        <path d="M-30 0Q-20-18 4-19Q20-13 20 0Q20 13 4 19Q-20 18-30 0z" fill={`var(--snake-${tone})`} stroke="var(--iron-edge)" strokeWidth="4" />
        <path d="M-20 0H12" stroke={`var(--snake-${tone}-lt)`} strokeWidth="3.500" />
        <path d="M-15-8-4-12M-15 8-4 12" stroke="var(--glow)" strokeWidth="5.500" />
      </g>
    )
  })
}

/** A small keep on the last square. */
export const KEEP = "M14 76V44l-4-4V28h7v6h6v-6h7v12l-4 4v6h22v-6l-4-4V28h7v6h6v-6h7v12l-4 4v32H46V64q-5-8-10 0v12z"

/** A faint green light on the squares, a little stronger in the middle and along the edge. */
export function IronGlow() {
  return (
    <>
      <defs>
        <radialGradient id="iron-glow">
          <stop offset="0" stopColor="var(--board-glow)" stopOpacity="0.15" />
          <stop offset="0.6" stopColor="var(--board-glow)" stopOpacity="0.05" />
          <stop offset="1" stopColor="var(--board-glow)" stopOpacity="0.02" />
        </radialGradient>
      </defs>
      <rect x="18" y="18" width="960" height="960" fill="url(#iron-glow)" />
      {Array.from({ length: 14 }, (_, step) => 4 + step * 5).map((width) => (
        <rect key={width} x={18 + width / 2} y={18 + width / 2} width={960 - width} height={960 - width} fill="none" stroke="var(--board-glow)" strokeWidth={width} strokeOpacity="0.013" />
      ))}
    </>
  )
}

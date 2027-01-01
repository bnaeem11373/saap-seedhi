import { useLayoutEffect, useRef } from "react"
import type { Look, Mode } from "@/game/themes"
import { playSplash } from "./splash-motion"

const TAU = Math.PI * 2

export function Splash({ look, mode, onSkip }: { look: Look; mode: Mode; onSkip: () => void }) {
  const stageRef = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const art = stageRef.current?.querySelector("svg")
    if (art) return playSplash(art, look)
  }, [look])
  return (
    <main className={`splash splash-${look}`} aria-busy="true" aria-live="polite" onClick={onSkip}>
      <div ref={stageRef} className="splash-stage">
        {look === "flip" ? <FlipArt /> : look === "garden" ? <GardenArt mode={mode} /> : <PrintArt />}
        <div className="splash-words">
          <h1>Saap Seedhi</h1>
          {look === "print" ? (
            <p lang="ur" dir="rtl" className="urdu">
              سانپ سیڑھی
            </p>
          ) : (
            <p>{look === "flip" ? "From the back of the Ludo board" : "Climb slow. Watch the grass."}</p>
          )}
        </div>
      </div>
    </main>
  )
}

const LUDO_CELLS = [0, 1, 2]
  .flatMap((i) =>
    [0, 1, 2, 3, 4, 5].map(
      (j) =>
        `M${240 + i * 40} ${j * 40}h40v40h-40zM${240 + i * 40} ${360 + j * 40}h40v40h-40zM${j * 40} ${240 + i * 40}h40v40h-40zM${360 + j * 40} ${240 + i * 40}h40v40h-40z`,
    ),
  )
  .join("")

function Yard({ x, y, color }: { x: number; y: number; color: string }) {
  return (
    <g fill={color}>
      <rect x={x} y={y} width="240" height="240" />
      <rect x={x + 36} y={y + 36} width="168" height="168" rx="26" fill="var(--b1)" />
      {[-38, 38].flatMap((dx) => [-38, 38].map((dy) => <circle key={`${dx}${dy}`} cx={x + 120 + dx} cy={y + 120 + dy} r="21" />))}
    </g>
  )
}

const BACK_NUMBERS = [
  [7, 3, 48], [6, 4, 34], [7, 4, 33], [5, 5, 26], [6, 5, 27], [7, 5, 28], [3, 6, 17], [4, 6, 16], [5, 6, 15],
  [6, 6, 14], [7, 6, 13], [2, 7, 3], [3, 7, 4], [4, 7, 5], [5, 7, 6], [6, 7, 7], [7, 7, 8],
]
const BACK_SQUARES = Array.from({ length: 64 }, (_, i) => [i % 8, Math.floor(i / 8)])
  .filter(([x, y]) => (x + y) % 2)
  .map(([x, y]) => `M${x * 75} ${y * 75}h75v75h-75z`)
  .join("")
const FLIP_SNAKE = "M420 318C470 395 330 400 335 465S480 490 470 560S350 590 296 634"

function FlipBoard() {
  return (
    <>
      <defs>
        <clipPath id="flip-board">
          <rect width="600" height="600" rx="26" />
        </clipPath>
        <linearGradient id="flip-page" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="var(--flap-lt)" />
          <stop offset="1" stopColor="var(--flap)" />
        </linearGradient>
      </defs>
      <g data-part="board" transform="translate(-58 66) rotate(-9 200 200) scale(.8)">
        <rect x="16" y="24" width="600" height="600" rx="26" fill="var(--art-shade)" />
        <g clipPath="url(#flip-board)">
          <rect width="600" height="600" fill="var(--b1)" />
          <Yard x={0} y={0} color="var(--ludo-r)" />
          <Yard x={360} y={0} color="var(--ludo-g)" />
          <Yard x={0} y={360} color="var(--ludo-b)" />
          <Yard x={360} y={360} color="var(--ludo-y)" />
          <path d="M40 240h40v40H40zM40 280h200v40H40z" fill="var(--ludo-r)" />
          <path d="M280 40h40v200h-40zM320 40h40v40h-40z" fill="var(--ludo-g)" />
          <path d="M520 320h40v40h-40zM360 280h200v40H360z" fill="var(--ludo-y)" />
          <path d="M280 360h40v200h-40zM240 520h40v40h-40z" fill="var(--ludo-b)" />
          <path d={LUDO_CELLS} fill="none" stroke="var(--art-shade)" strokeWidth="2" />
          <path d="M240 240 300 300 240 360z" fill="var(--ludo-r)" />
          <path d="M240 240h120l-60 60z" fill="var(--ludo-g)" />
          <path d="M360 240v120l-60-60z" fill="var(--ludo-y)" />
          <path d="M240 360h120l-60-60z" fill="var(--ludo-b)" />
          <clipPath id="flip-under">
            <path data-part="fold" d="M600 130 130 600 600 600z" />
          </clipPath>
          <g clipPath="url(#flip-under)">
            <rect width="600" height="600" fill="var(--b1)" />
            <path d={BACK_SQUARES} fill="var(--b2)" />
            <g fontSize="21" fontWeight="600" fill="var(--b-num)">
              {BACK_NUMBERS.map(([x, y, n]) => (
                <text key={n} x={x * 75 + 9} y={y * 75 + 27}>
                  {n}
                </text>
              ))}
            </g>
          </g>
        </g>
        <path data-part="rails" d="M392 560 566 300M424 582 598 322" stroke="var(--rail)" strokeWidth="13" strokeLinecap="round" />
        <path data-part="rungs" d="M420 518l32 22M452 470l32 22M484 422l32 22M516 375l32 22" stroke="var(--rung)" strokeWidth="10" />
        <path data-part="fold" d="M612 142C532 202 432 262 330 330C262 432 202 532 142 612z" fill="#000" opacity=".16" />
        <path data-part="fold" d="M600 130C490 170 390 220 300 300C220 390 170 490 130 600z" fill="url(#flip-page)" />
        <g>
          <path data-part="snake-body" d={FLIP_SNAKE} fill="none" stroke="var(--snake-a)" strokeWidth="40" strokeLinecap="round" />
          <path data-part="snake-dots" d={FLIP_SNAKE} fill="none" stroke="var(--snake-a-lt)" strokeWidth="11" strokeLinecap="round" strokeDasharray="1 34" />
          <g data-part="snake-head" transform="translate(282 650) rotate(136)">
            <path className="tongue" d="M34 0h26l12-9M60 0l12 9" stroke="var(--tongue)" strokeWidth="5" fill="none" strokeLinecap="round" />
            <ellipse cx="8" cy="0" rx="42" ry="30" fill="var(--snake-a)" />
            <circle cx="18" cy="-13" r="7" fill="var(--snake-eye)" />
            <circle cx="18" cy="13" r="7" fill="var(--snake-eye)" />
          </g>
        </g>
      </g>
    </>
  )
}

function FlipArt() {
  return (
    <svg className="splash-art" viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <FlipBoard />
    </svg>
  )
}

function FlipHeader() {
  return (
    <svg className="menu-art" viewBox="-45 268 490 356" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <FlipBoard />
    </svg>
  )
}

const GARDEN_SNAKE = "M-40 742C60 800 210 790 236 700S120 590 128 500S300 440 306 356S236 262 196 300"
const GARDEN_RUNGS = Array.from({ length: 13 }, (_, i) => `M${Math.round(236 + i * 8.2)} ${640 - i * 50}l58 9`).join("")

/** A crescent at night, a full sun by day. */
function Orb({ x, y, r, mode }: { x: number; y: number; r: number; mode: Mode }) {
  if (mode === "light") return <circle cx={x} cy={y} r={r} fill="var(--orb)" />
  const k = r / 52
  return <path transform={`translate(${x} ${y}) scale(${k})`} fill="var(--orb)" d="M14-50A52 52 0 1 0 44 27A46 46 0 1 1 14-50z" />
}

function Blades({ at, y, height }: { at: [number, number][]; y: number; height: number }) {
  return (
    <path
      className="blades"
      fill="var(--ground)"
      d={at
        .map(
          ([x, lean], i) =>
            `M${x - 9} ${y}Q${x - 4 + lean / 2} ${y - height * 0.6} ${x + lean} ${y - height - ((i * 37) % 40)}Q${x + 6 + lean / 2} ${y - height * 0.5} ${x + 9} ${y}z`,
        )
        .join("")}
    />
  )
}

const STARS = [[196, 96, 3], [330, 60, 2.5], [262, 190, 2.5], [30, 300, 2.5], [170, 250, 2], [356, 250, 3], [232, 40, 2]]

function GardenArt({ mode }: { mode: Mode }) {
  return (
    <svg className="splash-art" viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="garden-sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="var(--sky-1)" />
          <stop offset="1" stopColor="var(--sky-2)" />
        </linearGradient>
      </defs>
      <rect width="390" height="844" fill="url(#garden-sky)" />
      {mode === "dark" ? (
        <g className="stars" fill="var(--orb)">
          {STARS.map(([x, y, r]) => (
            <circle key={x} cx={x} cy={y} r={r} />
          ))}
        </g>
      ) : null}
      <g data-part="orb">
        <Orb x={92} y={mode === "light" ? 170 : 150} r={52} mode={mode} />
      </g>
      <path data-part="hill-1" d="M0 470C70 400 130 430 200 400S330 350 390 390V844H0z" fill="var(--hill-1)" />
      <path data-part="hill-2" d="M0 560C90 500 170 540 250 505S350 480 390 490V844H0z" fill="var(--hill-2)" />
      <path data-part="rails" d="M228 660 334 0M288 668 394 8" stroke="var(--rail)" strokeWidth="11" strokeLinecap="round" />
      <path data-part="rungs" d={GARDEN_RUNGS} stroke="var(--rung)" strokeWidth="9" strokeLinecap="round" />
      <path data-part="snake-body" d={GARDEN_SNAKE} fill="none" stroke="var(--snake-shade)" strokeWidth="62" strokeLinecap="round" />
      <path data-part="snake-body" d={GARDEN_SNAKE} fill="none" stroke="var(--snake-a)" strokeWidth="50" strokeLinecap="round" transform="translate(-4 -4)" />
      <path data-part="snake-dots" d={GARDEN_SNAKE} fill="none" stroke="var(--snake-a-lt)" strokeWidth="13" strokeLinecap="round" strokeDasharray="1 40" strokeDashoffset="-16" />
      <g data-part="snake-head" transform="translate(184 306) rotate(152)">
        <path className="tongue" d="M50 0h26l13-10M76 0l13 10" stroke="var(--tongue)" strokeWidth="5" fill="none" strokeLinecap="round" />
        <ellipse cx="14" cy="0" rx="50" ry="36" fill="var(--snake-a)" />
        <path d="M12 18q11 9 22 0M12 -22q11 9 22 0" stroke="var(--snake-eye)" strokeWidth="5" fill="none" strokeLinecap="round" />
      </g>
      <g data-part="ground">
        <path d="M0 690C110 640 240 700 390 650V844H0z" fill="var(--ground)" />
        <Blades at={[[14, -10], [44, 12], [70, -6], [330, 10], [356, -12], [380, 8]]} y={700} height={120} />
        <Blades at={[[104, 16], [290, -14]]} y={690} height={70} />
      </g>
    </svg>
  )
}

const STROLL = "M-20 276C40 200 90 210 120 250S210 300 250 240S316 150 346 190"

/** The same garden, cropped for the top of the start screen. */
function GardenHeader({ mode }: { mode: Mode }) {
  return (
    <svg className="menu-art" viewBox="0 0 390 330" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <rect width="390" height="330" fill="var(--sky-1)" />
      <Orb x={76} y={104} r={38} mode={mode} />
      <path d="M0 214C90 150 190 232 390 168V330H0z" fill="var(--hill-1)" />
      <path d={STROLL} fill="none" stroke="var(--snake-a)" strokeWidth="30" strokeLinecap="round" />
      <path d={STROLL} fill="none" stroke="var(--snake-a-lt)" strokeWidth="8" strokeLinecap="round" strokeDasharray="1 27" />
      <g transform="translate(352 200) rotate(58)">
        <ellipse cx="4" cy="0" rx="29" ry="21" fill="var(--snake-a)" />
        <path d="M6 -12q6 5 12 0M6 11q6 5 12 0" stroke="var(--snake-eye)" strokeWidth="3.5" fill="none" strokeLinecap="round" />
      </g>
      <g className="garden-front">
        <path d="M0 292C110 250 250 306 390 262V331H0z" fill="var(--ground)" />
        <Blades at={[[20, -8], [40, 9], [200, 8], [222, -9], [372, 7]]} y={300} height={52} />
      </g>
    </svg>
  )
}

function Petals({ count, at, length, width, color }: { count: number; at: number; length: number; width: number; color: string }) {
  return (
    <>
      {Array.from({ length: count }, (_, i) => (
        <ellipse key={i} cy={-at} rx={width} ry={length} fill={color} transform={`rotate(${(360 / count) * i})`} />
      ))}
    </>
  )
}

/** Block-printed cloth. Each use needs its own id. */
function Cloth({ id }: { id: string }) {
  return (
    <defs>
      <pattern id={id} width="78" height="78" patternUnits="userSpaceOnUse">
        <rect width="78" height="78" fill="var(--cloth)" />
        <g transform="translate(39 39)">
          <circle r="37" fill="none" stroke="var(--cloth-line)" strokeWidth="1.6" />
          <circle r="31" fill="var(--cloth-red)" />
          <Petals count={8} at={17} length={12} width={5} color="var(--cloth-pale)" />
          <circle r="6" fill="var(--cloth)" />
          <circle r="2.5" fill="var(--cloth-pale)" />
        </g>
        {[0, 78].flatMap((x) =>
          [0, 78].map((y) => (
            <g key={`${x}-${y}`} transform={`translate(${x} ${y})`}>
              <Petals count={4} at={11} length={9} width={4} color="var(--cloth-line)" />
              <circle r="3" fill="var(--cloth-pale)" />
            </g>
          )),
        )}
      </pattern>
    </defs>
  )
}

const onRing = (degrees: number) => {
  const angle = (degrees / 360) * TAU
  return `${(195 + 132 * Math.cos(angle)).toFixed(1)} ${(330 + 132 * Math.sin(angle)).toFixed(1)}`
}
const RING = `M${onRing(-62)}A132 132 0 1 1 ${onRing(262)}`

function Medallion() {
  return (
    <>
      <circle cx="195" cy="330" r="176" fill="var(--cloth)" />
      <circle cx="195" cy="330" r="168" fill="var(--color-bg)" />
      <circle cx="195" cy="330" r="160" fill="none" stroke="var(--cloth-red)" strokeWidth="2.5" strokeDasharray="2 8" strokeLinecap="round" />
      <path data-part="rails" d="M172 424V236M218 424V236" stroke="var(--rail)" strokeWidth="10" strokeLinecap="round" />
      <path data-part="rungs" d="M172 410h46M172 380h46M172 350h46M172 320h46M172 290h46M172 260h46" stroke="var(--rung)" strokeWidth="8" />
      <g>
        <path data-part="snake-body" d={RING} fill="none" stroke="var(--snake-a)" strokeWidth="36" strokeLinecap="round" />
        <path data-part="snake-dots" d={RING} fill="none" stroke="var(--snake-a-lt)" strokeWidth="12" strokeLinecap="round" strokeDasharray="1 25" />
        <g data-part="snake-head" transform="translate(177 199) rotate(-6)">
          <path className="tongue" d="M28 0h22l9-7M50 0l9 7" stroke="var(--color-fg)" strokeWidth="4" fill="none" strokeLinecap="round" />
          <ellipse cx="4" cy="0" rx="34" ry="25" fill="var(--snake-a)" />
          <circle cx="12" cy="-10" r="5" fill="var(--snake-eye)" />
          <circle cx="12" cy="10" r="5" fill="var(--snake-eye)" />
        </g>
      </g>
    </>
  )
}

function PrintArt() {
  return (
    <svg className="splash-art" viewBox="0 0 390 844" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <Cloth id="cloth-splash" />
      <rect width="390" height="560" fill="url(#cloth-splash)" />
      <rect y="548" width="390" height="12" fill="var(--cloth-red)" />
      <path d="M0 576h390" stroke="var(--cloth-line)" strokeWidth="3" strokeDasharray="3 9" />
      {/* Blank squares over the cloth, taken away one by one as it is stamped. */}
      <g data-part="blanks" fill="var(--color-bg)">
        {Array.from({ length: 40 }, (_, i) => (
          <rect key={i} x={(i % 5) * 78} y={Math.floor(i / 5) * 78} width="78.5" height="78.5" display="none" />
        ))}
      </g>
      <g data-part="medallion">
        <Medallion />
      </g>
    </svg>
  )
}

function PrintHeader() {
  return (
    <>
      <svg className="menu-art" aria-hidden="true">
        <Cloth id="cloth-header" />
        <rect width="100%" height="100%" fill="url(#cloth-header)" />
      </svg>
      <svg className="menu-art" viewBox="5 140 380 400" aria-hidden="true">
        <Medallion />
      </svg>
    </>
  )
}

/** The picture at the top of the start screen. */
export function MenuArt({ look, mode }: { look: Look; mode: Mode }) {
  return look === "flip" ? <FlipHeader /> : look === "garden" ? <GardenHeader mode={mode} /> : <PrintHeader />
}

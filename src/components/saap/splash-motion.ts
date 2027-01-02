import type { Look } from "@/game/themes"
import { fur, hairs, trackFrom } from "./fur"

/** When the picture has finished moving. */
const SCENE_SECONDS = 2.1
const still = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches

/** How long the splash stays up. It is shorter for people who turned motion off on their phone. */
export const splashMs = () => (still() ? 1400 : 2500)

type Draw = (seconds: number) => void

const clamp = (value: number) => Math.min(1, Math.max(0, value))
const easeOut = (p: number) => 1 - (1 - p) ** 3
const easeInOut = (p: number) => (p < 0.5 ? 4 * p ** 3 : 1 - (-2 * p + 2) ** 3 / 2)
const overshoot = (p: number) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2
/** How far along something is when it runs from one second to another. */
const during = (t: number, from: number, to: number) => clamp((t - from) / (to - from))

function part<T extends SVGElement = SVGGElement>(svg: SVGSVGElement, name: string): T {
  const found = svg.querySelector<T>(`[data-part="${name}"]`)
  if (!found) throw new Error(`The splash has no ${name}.`)
  return found
}

/** Draws the snake from its tail, with the head leading and ending exactly where the picture has it. */
function snake(svg: SVGSVGElement): (p: number) => void {
  const bodies = [...svg.querySelectorAll<SVGPathElement>('[data-part="snake-body"]')]
  const dots = part<SVGPathElement>(svg, "snake-dots")
  const head = part(svg, "snake-head")
  const length = dots.getTotalLength()
  const [mark, gap] = (dots.getAttribute("stroke-dasharray") ?? "1 27").split(" ").map(Number)
  const dash = mark + gap
  const first = -Number(dots.getAttribute("stroke-dashoffset") ?? 0)

  const at = (distance: number) => {
    const here = dots.getPointAtLength(distance)
    const before = dots.getPointAtLength(Math.max(0, distance - 8))
    const after = dots.getPointAtLength(Math.min(length, distance + 8))
    return { x: here.x, y: here.y, angle: Math.atan2(after.y - before.y, after.x - before.x) }
  }
  const rest = head.transform.baseVal.consolidate()?.matrix ?? svg.createSVGMatrix()
  const end = at(length)
  const turn = Math.atan2(rest.b, rest.a) - end.angle
  const ahead = {
    x: (rest.e - end.x) * Math.cos(end.angle) + (rest.f - end.y) * Math.sin(end.angle),
    y: (rest.f - end.y) * Math.cos(end.angle) - (rest.e - end.x) * Math.sin(end.angle),
  }

  return (p) => {
    const drawn = length * p
    const shown = p > 0 ? "visible" : "hidden"
    for (const body of bodies) {
      body.style.visibility = shown
      body.setAttribute("stroke-dasharray", `${drawn} 9999`)
    }
    const count = Math.floor((drawn - first) / dash)
    dots.style.visibility = count > 0 ? "visible" : "hidden"
    dots.setAttribute("stroke-dasharray", `${`${mark} ${gap} `.repeat(Math.max(0, count - 1))}${mark} 9999`)
    const { x, y, angle } = at(drawn)
    const cos = Math.cos(angle)
    const sin = Math.sin(angle)
    head.style.visibility = shown
    head.setAttribute(
      "transform",
      `translate(${x + ahead.x * cos - ahead.y * sin} ${y + ahead.x * sin + ahead.y * cos}) rotate(${((angle + turn) * 180) / Math.PI}) scale(${clamp(p / 0.12)})`,
    )
  }
}

/** Runs the rails up, then adds the rungs one by one. */
function ladder(svg: SVGSVGElement): (p: number) => void {
  const rails = part<SVGPathElement>(svg, "rails")
  const rungs = part<SVGPathElement>(svg, "rungs")
  const rail = rails.getTotalLength() / 2
  const steps = (rungs.getAttribute("d") ?? "").split(/(?=M)/)
  return (p) => {
    rails.style.visibility = p > 0 ? "visible" : "hidden"
    rails.setAttribute("stroke-dasharray", `${rail * p} 9999`)
    rungs.setAttribute("d", steps.slice(0, Math.floor(steps.length * p)).join(""))
  }
}

function flip(svg: SVGSVGElement): Draw {
  const board = part(svg, "board")
  const slither = snake(svg)
  const climb = ladder(svg)
  // The page turns about the bottom right corner of the board, at 600 600, so every point moves straight away from it.
  const folds = [...svg.querySelectorAll<SVGPathElement>('[data-part="fold"]')].map((path) => ({ path, open: path.getAttribute("d") ?? "" }))
  return (t) => {
    const landed = easeOut(during(t, 0, 0.5))
    board.setAttribute("transform", `translate(${-58 + 150 * (1 - landed)} ${66 - 760 * (1 - landed)}) rotate(${-9 + 16 * (1 - landed)} 200 200) scale(.8)`)
    const open = easeInOut(during(t, 0.4, 1.15))
    for (const fold of folds) fold.path.setAttribute("d", fold.open.replace(/\d+/g, (n) => (600 - (600 - Number(n)) * open).toFixed(1)))
    climb(easeOut(during(t, 0.95, 1.4)))
    slither(easeInOut(during(t, 1.05, 2)))
  }
}

function garden(svg: SVGSVGElement): Draw {
  const orb = part(svg, "orb")
  const layers = (["hill-1", "hill-2", "ground"] as const).map((name) => part(svg, name))
  const slither = snake(svg)
  const climb = ladder(svg)
  return (t) => {
    orb.setAttribute("transform", `translate(0 ${330 * (1 - easeOut(during(t, 0, 1.3)))})`)
    layers.forEach((layer, i) => layer.setAttribute("transform", `translate(0 ${(70 + i * 15) * (1 - easeOut(during(t, i * 0.08, 0.65 + i * 0.08)))})`))
    climb(easeOut(during(t, 0.25, 0.9)))
    slither(easeInOut(during(t, 0.1, 2.05)))
  }
}

function print(svg: SVGSVGElement): Draw {
  const blanks = [...part(svg, "blanks").children] as SVGRectElement[]
  const medallion = part(svg, "medallion")
  const slither = snake(svg)
  const climb = ladder(svg)
  return (t) => {
    blanks.forEach((blank, i) => {
      const column = i % 5
      const row = Math.floor(i / 5)
      blank.style.display = t > 0.05 + (row * 2 + (row % 2 ? 4 - column : column)) * 0.038 ? "none" : "inline"
    })
    const pop = during(t, 0.6, 1)
    medallion.style.visibility = pop > 0 ? "visible" : "hidden"
    medallion.setAttribute("transform", `translate(195 330) scale(${0.6 + 0.4 * overshoot(pop)}) translate(-195 -330)`)
    climb(easeOut(during(t, 0.9, 1.35)))
    slither(easeInOut(during(t, 0.95, 2.05)))
  }
}

/** How bright a strike still is, this long after it. One strike a second at most, so nothing flickers. */
const afterglow = (t: number, at: number) => (t < at ? 0 : Math.exp(-(t - at) * 5))

/** The castle rises out of the dark, lightning wakes its windows, and the snake comes up at the second strike. */
function doomsday(svg: SVGSVGElement): Draw {
  const clouds = [...part(svg, "clouds").children] as SVGPathElement[]
  const castle = part(svg, "castle")
  const ground = part(svg, "ground")
  const windows = [...part(svg, "windows").children] as SVGPathElement[]
  const bolt = part(svg, "bolt")
  const flash = part(svg, "flash")
  const slither = snake(svg)
  const climb = ladder(svg)
  return (t) => {
    const drift = 1 - easeOut(during(t, 0, 1.6))
    clouds.forEach((cloud, i) => cloud.setAttribute("transform", `translate(${(i ? 130 : -130) * drift} ${-60 * drift})`))
    castle.setAttribute("transform", `translate(0 ${240 * (1 - easeOut(during(t, 0, 0.75)))})`)
    ground.setAttribute("transform", `translate(0 ${80 * (1 - easeOut(during(t, 0, 0.6)))})`)
    windows.forEach((window, i) => (window.style.visibility = t > 0.82 + i * 0.07 ? "visible" : "hidden"))
    bolt.setAttribute("opacity", String(Math.max(afterglow(t, 0.75), t >= 1.85 ? 1 : 0)))
    flash.setAttribute("opacity", String(0.3 * Math.max(afterglow(t, 0.75), t < SCENE_SECONDS ? afterglow(t, 1.85) : 0)))
    climb(easeOut(during(t, 0.9, 1.45)))
    slither(easeInOut(during(t, 0.95, 2.05)))
  }
}

const LONG_CAT = trackFrom("M132 640C210 640 268 606 262 540S98 470 92 388S214 300 212 214")

/** The splash cat's coat when it has stretched this far out of its basket. */
export function splashFur(drawn = LONG_CAT.length) {
  const coat = { to: drawn, half: 38, tuft: 15, step: 36 }
  return {
    body: fur(LONG_CAT, coat),
    saddle: fur(LONG_CAT, { ...coat, from: drawn * 0.24, to: drawn * 0.76, half: 13, tuft: 12 }),
    hairs: hairs(LONG_CAT, { ...coat, tuft: 11, step: 25 }),
  }
}

/** Asleep in the basket, then awake and growing longer and longer. */
function ragdoll(svg: SVGSVGElement): Draw {
  const orb = part(svg, "orb")
  const tree = part(svg, "tree")
  const body = part(svg, "cat-body")
  const saddle = part(svg, "cat-saddle")
  const strands = part(svg, "cat-hairs")
  const front = part(svg, "cat-front")
  const awake = part(svg, "eyes-open")
  const asleep = part(svg, "eyes-shut")
  const snore = part(svg, "zzz")
  const { length } = LONG_CAT
  const curled = 58 / length
  return (t) => {
    orb.setAttribute("transform", `translate(0 ${190 * (1 - easeOut(during(t, 0, 1.2)))})`)
    tree.setAttribute("transform", `translate(0 ${560 * (1 - overshoot(during(t, 0, 0.6)))})`)
    const waking = t < 0.72
    awake.setAttribute("visibility", waking ? "hidden" : "visible")
    asleep.setAttribute("visibility", waking ? "visible" : "hidden")
    snore.setAttribute("visibility", waking ? "visible" : "hidden")
    ;[...snore.children].forEach((z, i) => z.setAttribute("opacity", t > 0.12 + i * 0.16 ? "1" : "0"))
    const p = easeInOut(during(t, 0.85, 2.05))
    const drawn = length * (curled + (1 - curled) * p)
    const coat = splashFur(drawn)
    body.setAttribute("d", coat.body)
    saddle.setAttribute("d", coat.saddle)
    strands.setAttribute("d", coat.hairs)
    const at = LONG_CAT.at(drawn)
    const breath = waking ? Math.sin(t * 7) * 2 : 0
    const tilt = Math.sin(p * Math.PI * 2) * 13 + (1 - p) * (waking ? 9 : 0)
    front.setAttribute("transform", `translate(${at.x.toFixed(1)} ${(at.y - 26 * (1 - p) + breath).toFixed(1)}) rotate(${tilt.toFixed(1)})`)
  }
}

const SCENES: Record<Look, (svg: SVGSVGElement) => Draw> = { doomsday, flip, garden, print, ragdoll }

/** Plays the scene once. The drawing itself is the last frame, so it is right even if this never runs. */
export function playSplash(svg: SVGSVGElement, look: Look): () => void {
  if (still()) return () => {}
  const draw = SCENES[look](svg)
  let frame = 0
  let began: number | null = null
  const step = (now: number) => {
    began ??= now
    const seconds = (now - began) / 1000
    draw(Math.min(seconds, SCENE_SECONDS))
    if (seconds < SCENE_SECONDS) frame = requestAnimationFrame(step)
  }
  draw(0)
  frame = requestAnimationFrame(step)
  return () => cancelAnimationFrame(frame)
}

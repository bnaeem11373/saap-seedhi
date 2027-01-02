import { LINKS, ladderDraw, snakeCurve, type Link, type Point } from "@/game/rules"
import { fur, hairs, plume, trackOf } from "./fur"

/** Ragdolls in their real colors: dark brown, grey-blue and orange points on cream fur. */
type Coat = "seal" | "blue" | "flame"
/** The classic board, by the square of the face, so that no two cats of one color cross. Other boards have no crossings. */
const COATS: Record<number, Coat> = { 98: "seal", 95: "flame", 93: "blue", 87: "blue", 64: "flame", 62: "seal", 56: "flame", 49: "blue", 47: "seal", 16: "flame" }

const point = (coat: Coat) => `var(--cat-${coat})`

/** Looks straight at you, about 60 across, with its chin at y 24. */
export function CatFace({ coat, eyes = "open" }: { coat: Coat; eyes?: "open" | "shut" | "both" }) {
  const color = point(coat)
  return (
    <>
      {[1, -1].map((side) => (
        <g key={side} transform={`scale(${side} 1)`}>
          <path d="M8-20 25-37Q29-38 29-33L29-6z" fill={color} stroke="var(--cat-line)" strokeWidth="3" strokeLinejoin="round" />
          <path d="M15-21 24-29 25-13z" fill="var(--cat-nose)" />
        </g>
      ))}
      <path d="M0-24C18-24 30-15 31-3Q34 0 39 1 36 5 32 6 35 10 38 12 33 14 28 14 30 18 31 22 25 22 20 20 11 25 0 25S-11 25-20 20Q-25 22-31 22-30 18-28 14-33 14-38 12-35 10-32 6-36 5-39 1-34 0-31-3C-30-15-18-24 0-24z" fill="var(--cat-fur)" stroke="var(--cat-line)" strokeWidth="3" strokeLinejoin="round" />
      {/* The mask, open in the middle like an upside-down V. */}
      {[1, -1].map((side) => (
        <path key={side} transform={`scale(${side} 1)`} d="M3-22.300C19-22 29.5-13 29.5 2 29.5 7 27 11 24 13 15 14 7 6 3-22.300z" fill={color} />
      ))}
      {eyes !== "shut" ? (
        <g data-part={eyes === "both" ? "eyes-open" : undefined}>
          {[-13, 13].map((x) => (
            <g key={x}>
              <circle cx={x} cy="0" r="10" fill="var(--cat-glow)" />
              <ellipse cx={x} cy="0" rx="6.8" ry="6.3" fill="var(--cat-eye)" />
              <ellipse cx={x} cy="0" rx="2.9" ry="4.6" fill="#16202e" />
              <circle cx={x + 2.2} cy="-2.4" r="1.7" fill="#fff" />
            </g>
          ))}
        </g>
      ) : null}
      {eyes !== "open" ? (
        <path
          data-part={eyes === "both" ? "eyes-shut" : undefined}
          d="M-20-1q7 7 14 0M6-1q7 7 14 0"
          stroke="var(--cat-shut)"
          strokeWidth="3.2"
          fill="none"
          strokeLinecap="round"
          visibility={eyes === "both" ? "hidden" : undefined}
        />
      ) : null}
      <path d="M-3.8 7.500h7.600L0 12z" fill="var(--cat-nose)" stroke="var(--cat-nose)" strokeWidth="2" strokeLinejoin="round" />
      <path d="M0 12.500v2.500M0 15q-3.5 4.5-7 1.500M0 15q3.5 4.5 7 1.5" stroke="var(--cat-line)" strokeWidth="2" fill="none" strokeLinecap="round" />
    </>
  )
}

const STEPS = 40
const round = (n: number) => Math.round(n * 10) / 10

function Paws({ at, t, color }: { at: (t: number) => Point; t: number; color: string }) {
  const here = at(t)
  const next = at(t + 0.02)
  const angle = (Math.atan2(next.y - here.y, next.x - here.x) * 180) / Math.PI
  return (
    <g transform={`translate(${round(here.x)} ${round(here.y)}) rotate(${round(angle)})`} fill={color} stroke="var(--cat-line)" strokeWidth="3">
      <ellipse cx="0" cy="-16" rx="7.5" ry="10" transform="rotate(-24 0 -16)" />
      <ellipse cx="0" cy="16" rx="7.5" ry="10" transform="rotate(24 0 16)" />
    </g>
  )
}

const COAT_ORDER: Coat[] = ["seal", "flame", "blue"]

const catOf = (link: Link, index: number, classic: boolean) => {
  const curve = snakeCurve(link)
  const long = Math.hypot(curve.tail.x - curve.head.x, curve.tail.y - curve.head.y)
  const track = trackOf(Array.from({ length: STEPS + 1 }, (_, i) => curve.at(1 - i / STEPS)))
  const rump = track.length * 0.27
  const body = { from: rump, half: 11.5, tuft: 6, step: 15 }
  return {
    key: link.start,
    coat: (classic ? COATS[link.start] : undefined) ?? COAT_ORDER[index % 3]!,
    head: curve.head,
    at: curve.at,
    // Short cats still need room for a face, four paws and a tail.
    front: Math.min(0.3, 50 / long),
    back: 0.68,
    tail: fur(track, { to: rump + 8, half: plume(13), tuft: 7, step: 14 }),
    body: fur(track, body),
    saddle: fur(track, { from: track.length * 0.36, to: track.length * 0.68, half: 4.5, tuft: 5, step: 14 }),
    hairs: hairs(track, { ...body, half: 10, step: 17, tuft: 5 }),
  }
}

const drawn = new WeakMap<Link[], ReturnType<typeof catOf>[]>()

/** Combing the fur takes a moment, so every board is done once. */
function catsOn(links: Link[]) {
  let cats = drawn.get(links)
  if (!cats) {
    const classic = links === LINKS
    cats = links.filter((link) => link.kind === "snake").map((link, index) => catOf(link, index, classic))
    drawn.set(links, cats)
  }
  return cats
}

/** A stretched-out ragdoll on every snake: the face is where you land, the tail is where you end. */
export function LongCats({ links }: { links: Link[] }) {
  return (
    <>
      {catsOn(links).map(({ key, coat, at, front, back, body, saddle, tail, hairs: strands }) => (
        <g key={key} stroke="var(--cat-line)" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <path d={tail} fill={point(coat)} />
          <Paws at={at} t={front} color="var(--cat-fur)" />
          <Paws at={at} t={back} color="var(--cat-fur)" />
          <path d={body} fill="var(--cat-fur)" stroke="var(--cat-edge)" />
          <path d={saddle} fill={point(coat)} stroke="none" opacity="0.34" />
          <path d={strands} fill="none" stroke="var(--cat-edge)" strokeWidth="1.8" opacity="0.7" />
        </g>
      ))}
    </>
  )
}

/** Each sits low and to the right in its square, clear of the number. */
export function LongCatFaces({ links }: { links: Link[] }) {
  return (
    <>
      {catsOn(links).map(({ key, coat, head }) => (
        <g key={key} transform={`translate(${head.x + 15} ${head.y + 11}) scale(0.82)`}>
          <CatFace coat={coat} />
        </g>
      ))}
    </>
  )
}

/** Two posts wound with rope, and carpeted shelves to climb. */
export function CatTree({ link }: { link: Link }) {
  const { rails, rungs } = ladderDraw(link)
  const posts = rails.map((rail) => `M${rail.x1} ${rail.y1}L${rail.x2} ${rail.y2}`).join("")
  const shelves = rungs
    .map(({ x1, y1, x2, y2 }) => {
      const over = { x: (x2 - x1) * 0.22, y: (y2 - y1) * 0.22 }
      return `M${round(x1 - over.x)} ${round(y1 - over.y)}L${round(x2 + over.x)} ${round(y2 + over.y)}`
    })
    .join("")
  return (
    <g fill="none">
      <path d={posts} stroke="var(--rail)" strokeWidth="11" strokeLinecap="round" />
      <path d={posts} stroke="var(--rope)" strokeWidth="11" strokeDasharray="2.5 5" />
      <path d={shelves} stroke="var(--rung-edge)" strokeWidth="13" strokeLinecap="round" />
      <path d={shelves} stroke="var(--rung)" strokeWidth="8.5" strokeLinecap="round" />
    </g>
  )
}

/** Ears for a round piece whose radius is 29. */
export const PIECE_EARS = "M-26-12-25-37Q-24-41-20-39L-4-28zM26-12 25-37Q24-41 20-39L4-28z"

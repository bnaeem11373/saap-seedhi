import type { Style } from "@/game/pieces"

/**
 * One shape of a figure, drawn in a circle with a radius of 22. "ink" is the figure, "cut" shows the coin through it.
 * With a width it is a line, without one it is filled. A few parts have a color of their own.
 */
type Part = { d: string; cut?: true; w?: number; turn?: number; color?: string; size?: number }

const dot = (x: number, y: number, r: number) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`
const oval = (x: number, y: number, rx: number, ry: number) => `M${x - rx} ${y}a${rx} ${ry} 0 1 0 ${2 * rx} 0a${rx} ${ry} 0 1 0 ${-2 * rx} 0z`
const ink = (d: string, w?: number, turn?: number): Part => ({ d, w, turn })
const cut = (d: string, w?: number, turn?: number): Part => ({ d, cut: true, w, turn })
const tint = (color: string, d: string, w?: number): Part => ({ d, w, color })
/** A filled shape with a thin gap around it, so it stands apart from what is behind it. */
const over = (d: string, gap = 3): Part[] => [cut(d, gap), ink(d)]

const at = (angle: number, r: number, y = 0) => [Math.round(Math.cos(angle) * r * 10) / 10, Math.round((Math.sin(angle) * r + y) * 10) / 10] as const

const swirl = Array.from({ length: 61 }, (_, i) => {
  const turn = i / 60
  const [x, y] = at(turn * Math.PI * 5.6 + 0.6, 2 + turn * 17)
  return `${i ? "L" : "M"}${x} ${y}`
}).join("")

const points = Array.from({ length: 10 }, (_, i) => at(-Math.PI / 2 + (i * Math.PI) / 5, i % 2 ? 9 : 21, 1).join(" ")).join("L")

const fan = Array.from({ length: 7 }, (_, i) => at(Math.PI + (i * Math.PI) / 6, 15.5, 3))

export const FIGURES: Record<Exclude<Style, "letter">, Part[]> = {
  mask: [
    ink("M0-24Q-19-22-20 0Q-20 13-14 20Q0 26 14 20Q20 13 20 0Q19-22 0-24z"),
    tint("#1f8a4f", "M0-21.500Q-16.500-19.500-17.500 0Q-17.500 11.500-12.500 17.500Q0 23 12.500 17.500Q17.500 11.500 17.500 0Q16.500-19.500 0-21.500z"),
    tint("#125c34", "M0-21.500V21Q7 21 12.500 17.500Q17.500 11.500 17.500 0Q16.500-19.500 0-21.500z"),
    tint("#07130d", "M0-15.500Q-12-13-12.500 0Q-12.500 11-7.500 18Q0 20.500 7.500 18Q12.500 11 12.500 0Q12-13 0-15.500z"),
    tint("#c3cecb", "M0-12.500L-10.500-7.500V4L-6 15.500H6L10.500 4V-7.500z"),
    tint("#94a29e", "M0-12.500V15.500H6L10.500 4V-7.500z"),
    tint("#07130d", "M-9.300-5.200L-1.500-2.300L-2.400 2.600H-7.800L-9.300-.3zM9.300-5.200L1.500-2.300L2.400 2.600H7.800L9.300-.3z"),
    // The eyes light up in the player's color, as the hood hides most of the coin.
    cut("M-7.800-2.700L-2.900-.9L-3.400 1.200H-7zM7.800-2.700L2.900-.9L3.400 1.200H7z"),
    tint("#5f6e6a", "M0-12V-3M-10 4.500L-3.500 6.500M10 4.500L3.500 6.500", 1.1),
    tint("#07130d", "M-4 8.500V13M-1.350 8.500V13M1.350 8.500V13M4 8.500V13", 1.5),
    tint("#5f6e6a", dot(-7.6, -6.6, 0.9) + dot(7.6, -6.6, 0.9) + dot(-4, -9, 0.9) + dot(4, -9, 0.9) + dot(-7, 9, 0.9) + dot(7, 9, 0.9)),
  ].map((part) => ({ ...part, size: 0.86 })),
  rickshaw: [
    ink("M-20 8V-5Q-19-16-9-16H5Q12-16 15-7L20 2V8z"),
    cut("M-15-3V-5Q-15-11-9-11H-4V-3zM1-11H4.500Q8-11 10-5.500L11-3H1z"),
    cut("M-20 2H19", 2),
    ...over(dot(-11, 10, 5.5)),
    ...over(dot(12, 10, 5.5)),
    cut(dot(-11, 10, 2) + dot(12, 10, 2)),
  ],
  truck: [
    ink("M-21-15H3V9H-21zM5-10H12Q14-10 15-8L21 1V9H5z"),
    cut("M9-6H12.500L16.500 1H9z"),
    cut("M-9-11L-2-3.500-9 4-16-3.500z"),
    ink(dot(-9, -3.5, 2.6)),
    ...over(dot(-12, 10, 5.2)),
    ...over(dot(12, 10, 5.2)),
    cut(dot(-12, 10, 1.9) + dot(12, 10, 1.9)),
  ],
  scooter: [
    ink("M4 5L8-15M3-15H13", 4.6),
    ink("M-19 8Q-20-3-11-4H-3L-1 5H5V9H-19z"),
    ink("M-20-10H-4V-6H-20z"),
    ink("M4 9Q4 1 9-3L15 1Q18 4 18 9z"),
    ...over(dot(-11, 11, 5.6)),
    ...over(dot(12, 11, 5.6)),
    cut(dot(-11, 11, 2.1) + dot(12, 11, 2.1)),
  ],
  rocket: [
    ink("M-7-1L-16 9V16L-6 10zM7-1L16 9V16L6 10z", undefined, 35),
    ...over("M0-22Q10-12 9 3L6 11H-6L-9 3Q-10-12 0-22z", 2.4).map((part) => ({ ...part, turn: 35 })),
    cut(dot(0, -6, 4), undefined, 35),
    ink("M-5 13.500H5L0 23z", undefined, 35),
  ],
  camel: [
    ink("M-18 17V0Q-20 3-20 7L-22 6Q-21-4-14-5Q-13-16-7-16Q-2-16-1-8Q1-11 4-11Q8-11 9-6Q12-8 12-14Q11-20 16-20Q21-20 22-16L21-13.500H17Q17-2 11 3V17H7V6H-10V17H-14V6L-15 17z"),
    cut(dot(16, -17, 1.1)),
  ],
  elephant: [
    ink(oval(-13, -4, 9, 11) + oval(13, -4, 9, 11)),
    ...over("M0-17Q11-17 11-5Q11 3 6 6V12Q6 15 9 15Q11 15 11 12H15.500Q16 20 9 20Q0 20 0 12V8Q-11 6-11-5Q-11-17 0-17z", 3.4),
    cut(dot(-5, -5, 1.9) + dot(5, -5, 1.9)),
    cut("M-1 9H6M0 13.500H6.500", 1.6),
  ],
  tiger: [
    ink(dot(-13, -12, 6) + dot(13, -12, 6)),
    ink("M0-17Q19-17 19 0Q19 18 0 18Q-19 18-19 0Q-19-17 0-17z"),
    cut(dot(-13, -12, 2.2) + dot(13, -12, 2.2)),
    cut("M0-17V-9M-7-16L-5-10M7-16L5-10M-19-1L-13 1M-18 7L-12.500 7M19-1L13 1M18 7L12.500 7", 2.6),
    cut(oval(-6.5, 0, 2.3, 3) + oval(6.5, 0, 2.3, 3) + "M-4 6H4L0 10.500z"),
    cut("M0 10V13M0 13Q-3 15-5 13M0 13Q3 15 5 13", 1.6),
  ],
  goat: [
    ink("M-4-11Q-7-22-19-20Q-12-17-10-7zM4-11Q7-22 19-20Q12-17 10-7z"),
    ink("M-8-7Q-17-10-22-4Q-16 1-8-1zM8-7Q17-10 22-4Q16 1 8-1z"),
    ...over("M-9-10Q0-15 9-10L7.500 5Q6 13 0 13Q-6 13-7.500 5z", 2.4),
    ink("M-4 12H4L1 22z"),
    cut(oval(-4.3, -3, 1.6, 2.2) + oval(4.3, -3, 1.6, 2.2)),
    cut("M-3 7Q0 9.500 3 7", 1.8),
  ],
  peacock: [
    ink(fan.map(([x, y]) => `M0 8L${x} ${y}`).join(""), 2.4),
    ink(fan.map(([x, y]) => dot(x, y, 5)).join("")),
    cut(fan.map(([x, y]) => dot(x, y, 2)).join("")),
    ...over("M-3-4Q-3-9 0-9Q3-9 3-4Q3 1 7 7Q9 13 5 19H-5Q-9 13-7 7Q-3 1-3-4z", 3.4),
    cut(dot(0, -5, 1.1)),
  ],
  owl: [
    ink("M-15-19L-7-14Q0-16 7-14L15-19Q17-9 16 3Q14 19 0 19Q-14 19-16 3Q-17-9-15-19z"),
    cut(dot(-6.8, -4, 5.8) + dot(6.8, -4, 5.8)),
    ink(dot(-6.3, -4, 2.8) + dot(6.3, -4, 2.8)),
    cut("M-2.500 2H2.500L0 7z"),
    cut("M-8 10L-5 12.500-2 10M2 10L5 12.500 8 10M-3 14L0 16.500 3 14", 1.8),
  ],
  turtle: [
    ink("M-13 5L-15 13H-8L-6 5zM6 5L8 13H15L13 5z"),
    ink("M11 2Q13-7 18-7Q23-7 22-2Q21 4 13 6z"),
    ink("M-15 4L-21 8-14 7.500z"),
    ...over("M-17 6Q-16-14-2-14Q12-14 13 6z", 2.6),
    cut("M-17 1.500H12M-9 1L-6-6H2L5 1M-6-6L-9-11.500M2-6L5-11.500", 1.9),
    cut(dot(18.5, -3.5, 1.2)),
  ],
  cobra: [
    ink("M-3 12C-17 7-19-8-9-15C-3-20 6-20.500 11-16.500L16-13.500Q17-11 14-10.500L7-9.500C3-8.500 3-4 4.500 0C6.500 5 5 10 3 12z"),
    ink("M-15 17.500H12", 6.500),
    ink("M-10 11.500H7", 6),
    ink("M16-12L18.500-11.500M18.500-11.500L20.500-13.200M18.500-11.500L20-9.400", 1.500),
    cut(dot(6.5, -14.8, 1.7)),
    cut("M-12-6L-5-4.500M-12.500-1L-5 0M-10.500 4L-4.500 4.500", 2.2),
    cut("M-14 14.600H11", 1.3),
  ],
  cat: [
    ink("M-16-20L-7-13Q0-15 7-13L16-20Q19-8 17 3Q14 17 0 17Q-14 17-17 3Q-19-8-16-20z"),
    cut("M-12.500-13L-9-10.500-12.500-7zM12.500-13L9-10.500 12.500-7z"),
    cut(oval(-6.5, -1, 2.6, 3.4) + oval(6.5, -1, 2.6, 3.4) + "M-2.800 5H2.800L0 8z"),
    ink(oval(-6.5, -1, 0.9, 2.6) + oval(6.5, -1, 0.9, 2.6)),
    cut("M0 8V10M0 10Q-3 12.500-5 10.500M0 10Q3 12.500 5 10.500M-10 6L-16.500 5M-10 9L-15.500 10M10 6L16.500 5M10 9L15.500 10", 1.5),
  ],
  chai: [
    ink("M-15-5H11V4Q11 14-2 14Q-15 14-15 4z"),
    ink("M10-2H13Q18-2 18 2.500T12 8H9", 3.6),
    ink("M-17 16H14V19H-17z"),
    ink("M-8-9Q-11-12-8-15T-8-21M1-9Q-2-12 1-15T1-21", 2.9),
    cut("M-15-0.500H11", 1.8),
  ],
  samosa: [
    ink("M0-19Q3-19 5-15.500L20 11Q22 16 16 16H-16Q-22 16-20 11L-5-15.500Q-3-19 0-19z"),
    cut("M-16 10.500Q-13.300 6-10.600 10.500T-5.300 10.500T0 10.500T5.300 10.500T10.600 10.500T16 10.500", 2.2),
    cut("M1-13Q-3-4-10 4M6-6L3 1", 2.2),
  ],
  jalebi: [ink(swirl, 4.3)],
  mango: [
    ink("M3-14Q18-13 19 2Q18 18 2 19Q-16 19-19 7Q-20-2-10-6Q-3-9 3-14z"),
    ink("M4-15Q5-23 17-22Q16-14 4-15z"),
    cut("M-13 7Q-12 1-5-1", 2.8),
  ],
  chappal: [
    ...[-1, 1].flatMap((side) => {
      const x = (n: number) => n * side
      return [
        ink(`M${x(10)}-20Q${x(18)}-20 ${x(18.5)}-10Q${x(18.5)}-4 ${x(16)} 2Q${x(14.5)} 6 ${x(15)} 12Q${x(15)} 19 ${x(9.5)} 19Q${x(4)} 19 ${x(4)} 12Q${x(4.5)} 6 ${x(3)} 0Q${x(1.5)}-6 ${x(1.8)}-11Q${x(3)}-20 ${x(10)}-20z`),
        cut(`M${x(9.5)}-14Q${x(9)}-7 ${x(3)}-3M${x(9.5)}-14Q${x(11)}-7 ${x(17)}-3`, 2.8),
      ]
    }),
  ],
  kite: [
    ink("M2-22L18-6 2 12-14-6z"),
    cut("M2-22V12M-14-6H18", 2),
    ink("M2 12Q-7 12-6 17T-15 20", 2.4),
    ink("M-10 13L-4 15-9 19z"),
  ],
  cricket: [
    ink("M-4.500-5H4.500V16Q4.500 20 0 20Q-4.500 20-4.500 16z", undefined, 40),
    ink("M0-21V-5", 3.8, 40),
    cut("M0-3V16", 1.6, 40),
    ...over(dot(11, 11, 6.5), 2.6),
    cut("M7 7.500Q11 11 7.500 15.500M15 6.500Q11 11 14.500 15", 1.5),
  ],
  dhol: [
    ink("M-13-9Q0-27 13-9", 2.8),
    ink("M-13-9Q0-14 13-9V12Q0 17-13 12z"),
    cut("M-8-11.500L-3 14M-3-12L3 14.500M3-12L8 14", 2),
    ...over(oval(-14, 1.5, 5.5, 12), 2.6),
    ...over(oval(14, 1.5, 5.5, 12), 2.6),
    cut(oval(-14, 1.5, 2.2, 7.5) + oval(14, 1.5, 2.2, 7.5)),
  ],
  star: [ink(`M${points}z`)],
  bolt: [ink("M6-22L-14 4H-2L-6 22L14-5H3z")],
  crown: [
    ink("M-17 15L-21-9L-10-1L0-17L10-1L21-9L17 15z"),
    ink(dot(-21, -10, 2.6) + dot(0, -18, 2.9) + dot(21, -10, 2.6)),
    cut("M-16.500 9.500H16.500", 2),
  ],
  ghost: [
    ink("M-15 19V-3Q-15-20 0-20Q15-20 15-3V19L10 14L5 19L0 14L-5 19L-10 14z"),
    cut(oval(-5.5, -5, 2.8, 4) + oval(5.5, -5, 2.8, 4) + oval(0, 4, 2.6, 2.8)),
  ],
}

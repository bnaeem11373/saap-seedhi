import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { lastRoll, reducer, initialState, type GameState } from "./machine.ts"
import { LINKS, SEATS } from "./rules.ts"

const start = reducer(initialState(), {
  type: "start",
  players: SEATS.slice(0, 2).map((seat, i) => ({ name: `P${i}`, kind: "human" as const, seat, pos: 0 })),
  exact: true,
})

/** Runs one roll to its end and lists every square the piece stepped on. */
function play(state: GameState, value: number, fast: boolean) {
  const steps: number[] = []
  let now = reducer(state, { type: "roll", value })
  assert.equal(lastRoll(now).value, value)
  for (let i = 0; i < 2000 && now.phase.type !== "turn" && now.phase.type !== "won"; i++) {
    if (now.phase.type === "riding" && steps.at(-1) !== now.phase.from) steps.push(now.phase.from)
    const before = now.players[0].pos
    now = reducer(now, { type: "tick", dt: fast ? 0.1 : 0.016, fast })
    if (now.phase.type === "walking" && now.players[0].pos !== before) steps.push(now.players[0].pos)
  }
  return { now, steps }
}

describe("moving", () => {
  it("always moves by what was rolled: every square, every number, after none, one or two sixes", () => {
    for (let from = 0; from < 100; from++)
      for (let value = 1; value <= 6; value++)
        for (const sixes of [0, 1, 2])
          for (const exact of [true, false])
            for (const fast of [true, false]) {
              const state = { ...start, exact, sixes, players: start.players.map((player, i) => (i === 0 ? { ...player, pos: from } : player)) }
              const { now, steps } = play(state, value, fast)
              const what = `from ${from}, rolled ${value} after ${sixes} sixes, exact ${exact}, fast ${fast}`
              // A six waits and is added to the next roll. A third one in a row loses the turn.
              const reach = from + value + sixes * 6
              const stays = value === 6 || (exact && reach > 100)
              const square = stays ? from : Math.min(100, reach)
              const end = stays ? from : (LINKS.find((link) => link.start === square)?.end ?? square)
              assert.equal(now.players[0].pos, end, what)
              assert.equal(now.players[1].pos, 0, what)
              assert.equal(now.sixes, value === 6 && sixes < 2 ? sixes + 1 : 0, what)
              if (!fast && !stays) {
                // One square at a time, none skipped and none twice.
                const walked = Array.from({ length: square - from }, (_, i) => from + 1 + i)
                const seen = end === square && steps.at(-1) !== square ? [...steps, now.players[0].pos] : steps
                assert.deepEqual(seen, walked, what)
              }
            }
  })
})

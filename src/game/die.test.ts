import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { fairInt, rollDie } from "./die.ts"
import { initialState, reducer } from "./machine.ts"
import { LINKS, SEATS } from "./rules.ts"

describe("fair die", () => {
  it("gives every face the same range", () => {
    const seen = new Set<number>()
    for (let i = 0; i < 300; i++) {
      const roll = rollDie()
      assert.ok(roll >= 1 && roll <= 6)
      seen.add(roll)
    }
    assert.equal(seen.size, 6)
  })

  it("picks a starting seat inside the table", () => {
    for (const span of [2, 3, 6]) {
      for (let i = 0; i < 40; i++) {
        const seat = fairInt(span)
        assert.ok(seat >= 0 && seat < span)
      }
    }
  })
})

/** How far counts are from perfectly even. The limits below fail a fair die about once in a hundred thousand runs. */
function unevenness(counts: number[]) {
  const even = counts.reduce((sum, count) => sum + count, 0) / counts.length
  return counts.reduce((sum, count) => sum + (count - even) ** 2 / even, 0)
}

describe("fair game", () => {
  it("rolls every number equally often, whatever came before", () => {
    const faces = Array<number>(6).fill(0)
    const pairs = Array<number>(36).fill(0)
    let last = rollDie() - 1
    for (let i = 0; i < 360_000; i++) {
      const roll = rollDie() - 1
      faces[roll] += 1
      pairs[last * 6 + roll] += 1
      last = roll
    }
    assert.ok(unevenness(faces) < 31, faces.join())
    assert.ok(unevenness(pairs) < 85, pairs.join())
  })

  it("gives every seat the same chance to win", () => {
    const wins = Array<number>(4).fill(0)
    for (let game = 0; game < 1500; game++) {
      const players = SEATS.slice(0, 4).map((seat, i) => ({ name: `P${i}`, kind: "human" as const, seat, pos: 0 }))
      let state = reducer(initialState(), { type: "start", players, exact: true, first: fairInt(4) })
      while (state.phase.type !== "won") {
        state = reducer(state, { type: "roll", value: rollDie() })
        state = reducer(state, { type: "tick", dt: 2, fast: true })
      }
      wins[state.phase.who] += 1
    }
    assert.ok(unevenness(wins) < 26, wins.join())
  })
})

describe("board", () => {
  it("has nine ladders going up and ten snakes going down, never two on one square", () => {
    assert.equal(LINKS.filter((link) => link.kind === "ladder" && link.end > link.start).length, 9)
    assert.equal(LINKS.filter((link) => link.kind === "snake" && link.end < link.start).length, 10)
    assert.equal(new Set(LINKS.flatMap((link) => [link.start, link.end])).size, 38)
  })

  it("wins on the ladder from 80", () => {
    const players = SEATS.slice(0, 2).map((seat, i) => ({ name: `P${i}`, kind: "human" as const, seat, pos: 0 }))
    const started = reducer(initialState(), { type: "start", players, exact: true })
    let state = reducer({ ...started, players: started.players.map((player) => ({ ...player, pos: 77 })) }, { type: "roll", value: 3 })
    for (let i = 0; i < 400 && state.phase.type !== "won"; i++) state = reducer(state, { type: "tick", dt: 0.05, fast: false })
    assert.equal(state.phase.type, "won")
    assert.equal(state.players[0].pos, 100)
  })
})

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { fairInt, rollDie } from "./die.ts"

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

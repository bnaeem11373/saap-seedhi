import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { fur, hairs, plume, trackFrom } from "./fur.ts"

describe("fur", () => {
  const track = trackFrom("M0 0C100 0 100 100 200 100S300 200 400 200")

  it("follows the whole line, and turns around when asked", () => {
    assert.ok(track.length > 440 && track.length < 520)
    assert.deepEqual([track.at(0).x, track.at(0).y], [0, 0])
    assert.ok(Math.hypot(track.at(track.length).x - 400, track.at(track.length).y - 200) < 0.01)
    assert.equal(trackFrom("M0 0C100 0 100 100 200 100", true).at(0).x, 200)
  })

  it("draws only real numbers, at any length, the same every time", () => {
    for (const to of [1, 20, 58, track.length]) {
      const coat = { to, half: 20, tuft: 8, step: 18 }
      const d = fur(track, coat) + fur(track, { ...coat, half: plume(20) }) + hairs(track, coat)
      assert.ok(!/NaN|Infinity|undefined/.test(d))
      assert.equal(d, fur(track, coat) + fur(track, { ...coat, half: plume(20) }) + hairs(track, coat))
    }
  })
})

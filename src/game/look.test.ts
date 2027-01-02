import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { defaultRoster } from "./machine.ts"
import { dropRow, pickSeat } from "./roster.ts"
import { LINKS, snakeCurve, squareCenter } from "./rules.ts"
import { DEFAULT_THEME, LOOKS, isNight, isTheme, splitTheme, toTheme } from "./themes.ts"

describe("themes", () => {
  it("accepts every look in light, dark and auto, and the night look only in dark", () => {
    for (const look of LOOKS) for (const mode of ["light", "dark", "auto"]) assert.equal(isTheme(`${look.id}-${mode}`), mode === "dark" || !isNight(look.id))
    assert.deepEqual(splitTheme("print-dark"), { look: "print", mode: "dark" })
  })

  it("moves the older themes and junk to the default", () => {
    for (const old of ["night", "medieval", "oasis", "neon", "temple", "", null, 4, "flip", "flip-dark-x"]) {
      assert.equal(toTheme(old), DEFAULT_THEME)
    }
  })
})

describe("roster", () => {
  it("never leaves two rows with one color, even a hidden row", () => {
    const rows = pickSeat(defaultRoster(), 0, "amber")
    assert.equal(rows[0].seat, "amber")
    assert.equal(new Set(rows.map((row) => row.seat)).size, 6)
  })

  it("keeps a removed player ready to add back", () => {
    const rows = dropRow(defaultRoster(), 1)
    assert.equal(rows.length, 6)
    assert.equal(rows[1].name, "Player 3")
    assert.equal(rows[5].name, "Bot")
  })
})

describe("snake shape", () => {
  it("carries a piece from the head square to the tail square without leaving the board", () => {
    for (const link of LINKS.filter((item) => item.kind === "snake")) {
      const curve = snakeCurve(link)
      const near = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y) < 0.01
      assert.ok(near(curve.at(0), squareCenter(link.start)))
      assert.ok(near(curve.at(1), squareCenter(link.end)))
      assert.ok(near(curve.at(0.49999), curve.at(0.50001)) || Math.hypot(curve.at(0.49999).x - curve.at(0.50001).x) < 0.1)
      for (let t = 0; t <= 1; t += 0.05) {
        const p = curve.at(t)
        assert.ok(p.x > 18 && p.x < 978 && p.y > 18 && p.y < 978)
      }
    }
  })
})

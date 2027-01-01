import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { defaultRoster, initialState } from "../../game/machine.ts"
import { cleanHandle, cleanName, isHandle, readProfile, resultFor, seatFirst } from "./profile.ts"

describe("account profile", () => {
  it("falls back to safe values for anything unexpected in the saved row", () => {
    const profile = readProfile({ name: "  ", seat: "pink", theme: "disco", games: null })
    assert.deepEqual(profile, { name: "Player", handle: null, seat: "gold", theme: "garden-auto", sound: true, exact: true, games: 0, wins: 0 })
  })

  it("never leaves a trailing space when a long name is cut", () => {
    assert.equal(cleanName("  abcdefghijklmno pq"), "abcdefghijklmno")
  })

  it("turns typed text into a username the database accepts", () => {
    assert.equal(cleanHandle(" @Chloe Ann!"), "chloeann")
    assert.ok(isHandle(cleanHandle("A.very_long.username.here")))
    assert.ok(!isHandle("ab"))
  })

  it("seats the account holder first without two players sharing a color", () => {
    const rows = seatFirst(defaultRoster(), { name: "Chloe", seat: "coral" })
    assert.equal(rows[0].name, "Chloe")
    assert.equal(rows[0].seat, "coral")
    assert.equal(rows[2].seat, "gold")
    assert.equal(new Set(rows.map((row) => row.seat)).size, rows.length)
  })

  it("counts a result only for a human who was in the finished game", () => {
    const players = seatFirst(defaultRoster().slice(0, 2), { name: "Chloe", seat: "gold" })
    const playing = { ...initialState(), players }
    const over = (who: number) => ({ ...playing, phase: { type: "won" as const, who } })
    const chloe = (player: { name: string }) => player.name === "Chloe"
    assert.equal(resultFor(playing, chloe), null)
    assert.equal(resultFor(over(0), chloe), true)
    assert.equal(resultFor(over(0), (player) => player.name === "Ali"), null)
    assert.equal(resultFor(over(1), (player) => player.name === "Bot"), null)
  })

  it("counts a loss to a person but not to a bot", () => {
    const players = seatFirst(defaultRoster().slice(0, 3), { name: "Chloe", seat: "gold" })
    const over = (who: number) => ({ ...initialState(), players, phase: { type: "won" as const, who } })
    const chloe = (player: { name: string }) => player.name === "Chloe"
    assert.equal(players[1].kind, "house")
    assert.equal(resultFor(over(1), chloe), null)
    assert.equal(resultFor(over(2), chloe), false)
    assert.equal(resultFor(over(0), chloe), true)
  })
})

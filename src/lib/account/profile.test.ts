import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { defaultRoster, initialState, type Player } from "../../game/machine.ts"
import { cleanHandle, cleanName, isHandle, rankOf, readProfile, resultFor, seatFirst } from "./profile.ts"

describe("account profile", () => {
  it("falls back to safe values for anything unexpected in the saved row", () => {
    const profile = readProfile({ name: "  ", seat: "plaid", piece: "spaceship.gold", theme: "disco", games: null })
    assert.deepEqual(profile, { name: "Player", handle: null, seat: "gold", piece: "letter", theme: "garden-auto", sound: true, exact: true, games: 0, wins: 0 })
  })

  it("shows a rim only once the wins for it are there", () => {
    assert.equal(readProfile({ piece: "camel.gold", wins: 15 }).piece, "camel.gold")
    assert.equal(readProfile({ piece: "camel.gold", wins: 14 }).piece, "camel")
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

  const chloe = (player: { name: string }) => player.name === "Chloe"
  const over = (players: Player[], who: number) => ({ ...initialState(), players, phase: { type: "won" as const, who } })

  it("counts a result only for a person who was in the finished game", () => {
    const [me, , friend] = seatFirst(defaultRoster(), { name: "Chloe", seat: "gold" })
    const players = [me, friend]
    assert.equal(resultFor({ ...initialState(), players }, chloe), null)
    assert.equal(resultFor(over(players, 0), chloe), true)
    assert.equal(resultFor(over(players, 1), chloe), false)
    assert.equal(resultFor(over(players, 0), (player) => player.name === "Ali"), null)
  })

  it("leaves out games against bots, won or lost", () => {
    const [me, bot, friend] = seatFirst(defaultRoster(), { name: "Chloe", seat: "gold" })
    assert.equal(bot.kind, "house")
    assert.equal(resultFor(over([me, bot], 0), chloe), null)
    assert.equal(resultFor(over([me, bot], 1), chloe), null)
    // With a friend in the game too, it counts unless the bot wins.
    assert.equal(resultFor(over([me, bot, friend], 0), chloe), true)
    assert.equal(resultFor(over([me, bot, friend], 1), chloe), null)
    assert.equal(resultFor(over([me, bot, friend], 2), chloe), false)
  })

  it("still counts an online win when the others left", () => {
    const [me, bot] = seatFirst(defaultRoster(), { name: "Chloe", seat: "gold" })
    assert.equal(resultFor(over([{ ...me, id: "a" }, { ...bot, id: "b" }], 0), chloe), true)
  })
})

describe("most wins", () => {
  it("gives players with the same number of wins the same place", () => {
    const board = [{ wins: 4 }, { wins: 4 }, { wins: 2 }, { wins: 0 }]
    assert.deepEqual(board.map((player) => rankOf(board, player.wins)), [1, 1, 3, 4])
  })
})

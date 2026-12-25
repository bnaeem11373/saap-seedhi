import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { applyNet, isMyTurn, normalizeCode, parseWire, playSameRoll, playersFromPeers } from "./online.ts"
import { initialState, reducer } from "./machine.ts"

describe("online seats", () => {
  it("orders players by id and caps the table at four", () => {
    const players = playersFromPeers({ id: "c", name: "Cara" }, [
      { id: "b", name: "Bo" },
      { id: "a", name: "Ada" },
      { id: "e", name: "Eli" },
      { id: "d", name: "Dee" },
    ])
    assert.deepEqual(
      players.map((player) => player.name),
      ["Ada", "Bo", "Cara", "Dee"],
    )
    assert.equal(players[0].id, "a")
    assert.equal(isMyTurn({ ...initialState(), phase: { type: "turn" }, players, current: 2 }, "c"), true)
    assert.equal(isMyTurn({ ...initialState(), phase: { type: "turn" }, players, current: 2 }, "a"), false)
  })

  it("keeps a room code to four letters", () => {
    assert.equal(normalizeCode(" ab-12 "), "AB12")
  })
})

describe("online sync", () => {
  it("drops a late motion after the turn has settled", () => {
    const settled = reducer(initialState(), {
      type: "start",
      players: playersFromPeers({ id: "a", name: "Ada" }, [{ id: "b", name: "Bo" }]),
      exact: true,
    })
    const ignored = applyNet(settled, 4, {
      t: "motion",
      seq: 9,
      players: settled.players,
      phase: { type: "walking", who: 0, path: [1], index: 0, t: 0.2, fromPos: 0 },
      banner: "old",
    })
    assert.equal(ignored, null)
  })

  it("lands host and guest on the same square", () => {
    const { host, guest } = playSameRoll(1)
    assert.equal(host.players[0].pos, 38)
    assert.equal(guest.players[0].pos, 38)
    assert.equal(guest.phase.type, host.phase.type)
  })

  it("rejects junk and accepts a roll request", () => {
    assert.equal(parseWire(null), null)
    assert.deepEqual(parseWire({ t: "roll" }), { t: "roll" })
  })
})

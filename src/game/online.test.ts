import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { applyNet, isMyTurn, normalizeCode, parseWire, playSameRoll, playersFromPeers } from "./online.ts"
import { initialState, reducer } from "./machine.ts"

describe("online seats", () => {
  it("orders players by id and caps the table at six", () => {
    const players = playersFromPeers({ id: "c", name: "Cara" }, [
      { id: "b", name: "Bo" },
      { id: "a", name: "Ada" },
      { id: "e", name: "Eli" },
      { id: "d", name: "Dee" },
      { id: "g", name: "Gus" },
      { id: "f", name: "Fay" },
    ])
    assert.deepEqual(
      players.map((player) => player.name),
      ["Ada", "Bo", "Cara", "Dee", "Eli", "Fay"],
    )
    assert.equal(players[0].id, "a")
    assert.equal(players[0].seat, "gold")
    assert.equal(isMyTurn({ ...initialState(), phase: { type: "turn" }, players, current: 2 }, "c"), true)
    assert.equal(isMyTurn({ ...initialState(), phase: { type: "turn" }, players, current: 2 }, "a"), false)
  })

  it("keeps a chosen color and hands the next free color to a clash", () => {
    const players = playersFromPeers({ id: "b", name: "Bo", seat: "coral" }, [
      { id: "a", name: "Ada", seat: "coral" },
      { id: "c", name: "Cara" },
    ])
    assert.equal(players.find((player) => player.name === "Ada")?.seat, "coral")
    assert.equal(players.find((player) => player.name === "Bo")?.seat, "gold")
    assert.equal(players.find((player) => player.name === "Cara")?.seat, "jade")
  })

  it("keeps a room code to four letters", () => {
    assert.equal(normalizeCode(" ab-12 "), "AB12")
  })
})

describe("online sync", () => {
  it("shows a roll to someone still waiting on their turn", () => {
    const waiting = reducer(initialState(), {
      type: "start",
      players: playersFromPeers({ id: "a", name: "Ada" }, [{ id: "b", name: "Bo" }]),
      exact: true,
    })
    const applied = applyNet(waiting, 4, {
      t: "motion",
      seq: 9,
      players: waiting.players,
      phase: { type: "rolling", value: 5, elapsed: 0.1 },
      banner: "Ada's roll",
    })
    assert.equal(applied?.state.phase.type, "rolling")
    if (applied?.state.phase.type === "rolling") assert.equal(applied.state.phase.value, 5)
  })

  it("drops a motion older than the last one applied", () => {
    const settled = reducer(initialState(), {
      type: "start",
      players: playersFromPeers({ id: "a", name: "Ada" }, [{ id: "b", name: "Bo" }]),
      exact: true,
    })
    const ignored = applyNet(settled, 9, {
      t: "motion",
      seq: 9,
      players: settled.players,
      phase: { type: "walking", who: 0, path: [1], index: 0, t: 0.2, fromPos: 0 },
      banner: "old",
    })
    assert.equal(ignored, null)
  })

  it("does not rewind a piece that already glided further", () => {
    const players = playersFromPeers({ id: "a", name: "Ada" }, [{ id: "b", name: "Bo" }])
    const gliding = {
      ...initialState(),
      players,
      phase: { type: "walking" as const, who: 0, path: [1, 2], index: 1, t: 0.6, fromPos: 1 },
    }
    const ignored = applyNet(gliding, 5, {
      t: "motion",
      seq: 6,
      players,
      phase: { type: "walking", who: 0, path: [1, 2], index: 0, t: 0.1, fromPos: 0 },
      banner: "Ada's roll",
    })
    assert.equal(ignored, null)
  })

  it("lands host and guest on the same square", () => {
    const { host, guest } = playSameRoll(3)
    assert.equal(host.players[0].pos, 38)
    assert.equal(guest.players[0].pos, 38)
    assert.equal(guest.phase.type, host.phase.type)
  })

  it("rejects junk and accepts a roll request", () => {
    assert.equal(parseWire(null), null)
    assert.deepEqual(parseWire({ t: "roll" }), { t: "roll" })
    const players = playersFromPeers({ id: "a", name: "Ada" }, [{ id: "b", name: "Bo" }])
    const motion = parseWire({
      t: "motion",
      seq: 2,
      players,
      phase: { type: "rolling", value: 4, elapsed: 0.1 },
      banner: "Ada's roll",
      cue: { id: 3, kind: "dice" },
      face: 4,
    })
    assert.equal(motion?.t, "motion")
    if (motion?.t === "motion") {
      assert.deepEqual(motion.cue, { id: 3, kind: "dice" })
      assert.equal(motion.face, 4)
    }
  })
})

import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { applyNet, isMyTurn, normalizeCode, parseWire, playSameRoll, playersFromPeers } from "./online.ts"
import { initialState, lastRoll, reducer, turnKey, type GameState } from "./machine.ts"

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
    const { host, guest } = playSameRoll(4)
    assert.equal(host.players[0].pos, 14)
    assert.equal(guest.players[0].pos, 14)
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
      roll: { id: 3, value: 4 },
    })
    assert.equal(motion?.t, "motion")
    if (motion?.t === "motion") {
      assert.deepEqual(motion.cue, { id: 3, kind: "dice" })
      assert.deepEqual(motion.roll, { id: 3, value: 4 })
    }
  })
})

describe("the die on every phone", () => {
  const begin = () =>
    reducer(initialState(), {
      type: "start",
      players: playersFromPeers({ id: "a", name: "Ada" }, [{ id: "b", name: "Bo" }]),
      exact: true,
    })
  const settle = (state: GameState) => {
    let next = state
    for (let i = 0; i < 400 && next.phase.type !== "turn" && next.phase.type !== "won"; i++) next = reducer(next, { type: "tick", dt: 0.05, fast: false })
    return next
  }

  it("shows the number that was rolled and a new id for every roll", () => {
    let state = begin()
    const ids = new Set<number>()
    for (const value of [4, 6, 6, 2, 1, 5]) {
      state = reducer(state, { type: "roll", value })
      assert.equal(lastRoll(state).value, value)
      state = settle(state)
      assert.equal(lastRoll(state).value, value)
      ids.add(lastRoll(state).id)
    }
    assert.equal(ids.size, 6)
  })

  it("never reuses an id after a rematch", () => {
    const played = settle(reducer(begin(), { type: "roll", value: 4 }))
    const before = lastRoll(played).id
    const again = reducer(reducer(played, { type: "rematch" }), { type: "roll", value: 2 })
    assert.ok(lastRoll(again).id > before)
  })

  it("rolls the die before the piece moves, even without animation", () => {
    const rolling = reducer(reducer(begin(), { type: "roll", value: 4 }), { type: "tick", dt: 0.05, fast: true })
    assert.equal(rolling.phase.type, "rolling")
  })

  it("names the extra roll after a six as a new turn", () => {
    const first = begin()
    const second = settle(reducer(first, { type: "roll", value: 6 }))
    assert.equal(second.current, first.current)
    assert.notEqual(turnKey(second), turnKey(first))
  })
})

describe("reactions", () => {
  it("accepts only the known ones", () => {
    const good = { t: "react", id: "x1", by: "a", emoji: "🐍" }
    assert.deepEqual(parseWire(good), good)
    assert.equal(parseWire({ ...good, emoji: "<b>" }), null)
    assert.equal(parseWire({ t: "react", emoji: "🐍" }), null)
  })
})

describe("names", () => {
  it("keeps every name to 15 letters, also when two players share one", () => {
    const long = "Christopherson Junior"
    const players = playersFromPeers({ id: "a", name: long }, [{ id: "b", name: long }])
    const started = reducer(initialState(), { type: "start", players, exact: true })
    assert.deepEqual(
      started.players.map((player) => player.name),
      ["Christopherson", "Christopherso 2"],
    )
    assert.ok(started.players.every((player) => player.name.length <= 15))
  })
})

describe("game number", () => {
  it("reaches every phone, survives the whole game and changes with a rematch", () => {
    const players = playersFromPeers({ id: "a", name: "Ada" }, [{ id: "b", name: "Bo" }]).map((player) => ({ ...player, pos: 0 }))
    const host = reducer(initialState(), { type: "start", players, exact: true, game: "one" })
    const sent = parseWire(JSON.parse(JSON.stringify({ t: "state", seq: 1, state: host })))
    assert.ok(sent)
    const guest = applyNet(initialState(), 0, sent)
    assert.equal(guest?.state.game, "one")
    let state = host
    while (state.phase.type !== "won") {
      state = reducer(state, { type: "roll", value: 1 + Math.floor(Math.random() * 5) })
      state = reducer(state, { type: "tick", dt: 2, fast: true })
    }
    assert.equal(state.game, "one")
    assert.equal(reducer(state, { type: "rematch", game: "two" }).game, "two")
  })
})

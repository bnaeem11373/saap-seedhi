import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { makeBoard } from "./board.ts"
import { SEATS } from "./rules.ts"
import { applyNet, inOrder, isMyTurn, normalizeCode, parseWire, playSameRoll, playersFrom } from "./online.ts"
import { initialState, lastRoll, reducer, turnKey, type GameState } from "./machine.ts"

describe("online seats", () => {
  it("lists the host first, then everyone by who came first, and caps the table at six", () => {
    const others = ["Hana", "Bo", "Ada", "Eli", "Dee", "Gus"].map((name) => ({ id: name.toLowerCase(), name }))
    // Cara came third, which only the host's list says.
    const players = playersFrom(inOrder({ id: "c", name: "Cara" }, others, 2))
    assert.deepEqual(
      players.map((player) => player.name),
      ["Hana", "Bo", "Cara", "Ada", "Eli", "Dee"],
    )
    assert.equal(isMyTurn({ ...initialState(), phase: { type: "turn" }, players, current: 2 }, "c"), true)
    assert.equal(isMyTurn({ ...initialState(), phase: { type: "turn" }, players, current: 2 }, "bo"), false)
  })

  it("puts a guest last until the host has given them a place", () => {
    assert.deepEqual(inOrder({ id: "c", name: "Cara" }, [{ id: "h", name: "Hana" }], -1).map((one) => one.name), ["Hana", "Cara"])
  })

  it("gives a color to whoever came first, and the next free one to a clash", () => {
    const wish = (id: string, seat?: string) => ({ id, name: id, seat })
    const seats = (...everyone: ReturnType<typeof wish>[]) => playersFrom(everyone).map((player) => player.seat)
    assert.deepEqual(seats(wish("z", "coral"), wish("a", "coral"), wish("m")), ["coral", "gold", "jade"])
    assert.deepEqual(seats(wish("z"), wish("a", "gold"), wish("m", "pink")), ["gold", "jade", "pink"])
  })

  it("never gives two players the same color, whatever they ask for", () => {
    for (const first of SEATS) {
      const players = playersFrom(Array.from({ length: 6 }, (_, index) => ({ id: `p${index}`, name: "P", seat: first })))
      assert.equal(new Set(players.map((player) => player.seat)).size, 6)
      assert.equal(players[0].seat, first)
    }
  })

  it("keeps a player's piece and turns an unknown one into the letter", () => {
    const pieces = playersFrom([{ id: "a", name: "A", piece: "camel.gold" }, { id: "b", name: "B", piece: "<svg>" }, { id: "c", name: "C" }])
    assert.deepEqual(pieces.map((player) => player.piece), ["camel.gold", "letter", "letter"])
  })

  it("keeps a room code to four letters", () => {
    assert.equal(normalizeCode(" ab-12 "), "AB12")
  })
})

describe("online sync", () => {
  it("shows a roll to someone still waiting on their turn", () => {
    const waiting = reducer(initialState(), {
      type: "start",
      players: playersFrom([{ id: "a", name: "Ada" }, { id: "b", name: "Bo" }]),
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
      players: playersFrom([{ id: "a", name: "Ada" }, { id: "b", name: "Bo" }]),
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
    const players = playersFrom([{ id: "a", name: "Ada" }, { id: "b", name: "Bo" }])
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
    const players = playersFrom([{ id: "a", name: "Ada" }, { id: "b", name: "Bo" }])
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
      players: playersFrom([{ id: "a", name: "Ada" }, { id: "b", name: "Bo" }]),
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
    const players = playersFrom([{ id: "a", name: long }, { id: "b", name: long }])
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
    const players = playersFrom([{ id: "a", name: "Ada" }, { id: "b", name: "Bo" }]).map((player) => ({ ...player, pos: 0 }))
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

describe("Reloaded between phones", () => {
  const players = playersFrom([{ id: "a", name: "Ada" }, { id: "b", name: "Bo" }])
  const started = () => reducer(initialState(), { type: "start", players, exact: true, mode: "reloaded", seed: 77 })
  const wire = (msg: unknown) => parseWire(JSON.parse(JSON.stringify(msg)))

  it("sends the board and the cards with the game", () => {
    const host = started()
    const sent = wire({ t: "state", seq: 1, state: host })
    assert.ok(sent)
    const guest = applyNet(initialState(), 0, sent)!.state
    assert.deepEqual(guest.board, host.board)
    assert.deepEqual(guest.players, host.players)
  })

  it("makes the same board from the number alone when the full message got lost", () => {
    const host = reducer(started(), { type: "roll", value: 4 })
    const sent = wire({ t: "motion", seq: 2, players: host.players, phase: host.phase, banner: host.banner, seed: host.seed })
    const guest = applyNet(initialState(), 0, sent!)!.state
    assert.deepEqual(guest.board, makeBoard(77))
  })

  it("goes back to the classic board when the host does", () => {
    const sent = wire({ t: "motion", seq: 2, players, phase: { type: "rolling", value: 2, elapsed: 0 }, banner: "" })
    assert.equal(applyNet(started(), 0, sent!)!.state.board, undefined)
  })

  it("drops a broken board instead of drawing it", () => {
    for (const board of [{}, { links: "x", stars: [] }, { links: [[5, 5, 0]], stars: [] }, { links: [[5, 400, 0]], stars: [1] }, 7]) {
      const sent = wire({ t: "state", seq: 1, state: { ...started(), board } })
      assert.equal(sent?.t === "state" ? sent.state.board : "none", undefined)
    }
  })

  it("only takes cards that exist", () => {
    assert.deepEqual(wire({ t: "play", turn: "0:1", card: "swap", target: 1 }), { t: "play", turn: "0:1", card: "swap", target: 1 })
    assert.deepEqual(wire({ t: "play", turn: "0:1", card: "twice", target: "1" }), { t: "play", turn: "0:1", card: "twice", target: undefined })
    assert.equal(wire({ t: "play", turn: "0:1", card: "bomb" }), null)
    assert.equal(wire({ t: "play", card: "swap" }), null)
  })

  it("carries the question and the answer of a Nope", () => {
    const state: GameState = { ...started(), phase: { type: "ask", card: "swap", target: 1, waiting: [1] } }
    const sent = wire({ t: "state", seq: 4, state })
    assert.deepEqual(applyNet(started(), 0, sent!)?.state.phase, state.phase)
    assert.deepEqual(wire({ t: "answer", turn: "0:3", nope: true }), { t: "answer", turn: "0:3", nope: true })
    assert.deepEqual(wire({ t: "answer", turn: "0:3", nope: "yes" }), { t: "answer", turn: "0:3", nope: false })
    assert.equal(wire({ t: "answer", nope: true }), null)
  })

  it("lets a card that is showing run on instead of jumping back", () => {
    const state: GameState = { ...started(), phase: { type: "card", who: 0, card: "twice", why: "played", moves: [], t: 0.6 } }
    const sent = wire({ t: "motion", seq: 3, players: state.players, phase: { ...state.phase, t: 0.4 }, banner: "", seed: 77 })
    assert.equal(applyNet(state, 0, sent!), null)
  })
})

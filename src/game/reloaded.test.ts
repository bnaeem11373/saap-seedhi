import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { makeBoard } from "./board.ts"
import { CARDS, HAND, REACH, botCard, botStops, canPlay, drawCard, slideTo, targetsFor, whyNot, type Card } from "./cards.ts"
import { initialState, modeOf, reducer, type Action, type GameState, type Player } from "./machine.ts"
import { layoutOf } from "./rules.ts"

const SEED = 4242
const people = (...names: string[]): Player[] => names.map((name, index) => ({ name, kind: "human", seat: (["gold", "jade", "coral"] as const)[index]!, pos: 0 }))

/** A game in which everyone stands and holds what the test needs. */
function game(spots: { pos: number; cards?: Card[] }[], change: Partial<GameState> = {}): GameState {
  const start = reducer(initialState(), { type: "start", players: people("Ali", "Sara", "Zed").slice(0, spots.length), exact: true, mode: "reloaded", seed: SEED })
  return { ...start, players: start.players.map((player, index) => ({ ...player, pos: spots[index]!.pos, cards: spots[index]!.cards ?? [] })), ...change }
}

/** Lets everything that moves come to rest. */
function rest(state: GameState): GameState {
  for (let i = 0; i < 4000 && !["turn", "won", "ask"].includes(state.phase.type); i++) state = reducer(state, { type: "tick", dt: 0.05, fast: false })
  return state
}
const act = (state: GameState, ...actions: Action[]) => actions.reduce((now, action) => rest(reducer(now, action)), state)
const cards = (state: GameState) => state.players.map((player) => player.cards)
const spots = (state: GameState) => state.players.map((player) => player.pos)

const { links, stars } = layoutOf(makeBoard(SEED))
const plain = (square: number) => square > 0 && !stars.includes(square) && !links.some((link) => link.start === square)
/** A square from which this roll ends on the given one without a six. */
const before = (square: number) => square - 3

describe("the two kinds of game", () => {
  it("classic has no cards, and the board everyone knows", () => {
    const state = reducer(initialState(), { type: "start", players: people("Ali", "Sara"), exact: true, mode: "classic", seed: SEED })
    assert.equal(modeOf(state), "classic")
    assert.ok(state.players.every((player) => player.cards === undefined))
    assert.equal(canPlay(state), false)
  })

  it("Reloaded starts everyone with one card and remembers the kind in a rematch", () => {
    let state = reducer(initialState(), { type: "start", players: people("Ali", "Sara"), exact: true, mode: "reloaded", seed: SEED })
    assert.ok(state.players.every((player) => player.cards?.length === 1))
    const first = state.board
    state = reducer(state, { type: "rematch", seed: SEED + 1 })
    assert.equal(modeOf(state), "reloaded")
    assert.notDeepEqual(state.board, first)
    state = reducer(state, { type: "rematch", mode: "classic" })
    assert.equal(modeOf(state), "classic")
    assert.ok(state.players.every((player) => player.cards === undefined))
  })

  it("all five cards turn up about equally often", () => {
    const seen = new Map<Card, number>()
    for (let turn = 0; turn < 4000; turn++) seen.set(drawCard(SEED, turn), (seen.get(drawCard(SEED, turn)) ?? 0) + 1)
    for (const card of CARDS) assert.ok(Math.abs((seen.get(card) ?? 0) - 800) < 130, `${card}: ${seen.get(card)}`)
  })
})

describe("finding cards", () => {
  const star = stars.find((square) => square > 6)!

  it("a star gives a card and ends the turn", () => {
    const state = act(game([{ pos: before(star) }, { pos: 1 }]), { type: "roll", value: 3 })
    assert.equal(state.players[0]!.pos, star)
    assert.equal(state.players[0]!.cards?.length, 1)
    assert.equal(state.current, 1)
  })

  it("a full hand gets nothing more", () => {
    const state = act(game([{ pos: before(star), cards: ["swap", "twice"] }, { pos: 1 }]), { type: "roll", value: 3 })
    assert.equal(state.players[0]!.cards?.length, HAND)
    assert.equal(state.current, 1)
  })
})

describe("Snake charmer", () => {
  const snake = links.find((link) => link.kind === "snake" && link.start > 20)!

  it("blocks a snake once, by itself", () => {
    const state = act(game([{ pos: before(snake.start), cards: ["charm"] }, { pos: 1 }]), { type: "roll", value: 3 })
    assert.deepEqual([state.players[0]!.pos, state.players[0]!.cards, state.current], [snake.start, [], 1])
  })

  it("without one the snake still bites", () => {
    assert.equal(act(game([{ pos: before(snake.start) }, { pos: 1 }]), { type: "roll", value: 3 }).players[0]!.pos, snake.end)
  })

  it("can't be played from the hand", () => {
    const state = game([{ pos: 20, cards: ["charm"] }, { pos: 30 }])
    assert.equal(reducer(state, { type: "play", card: "charm" }), state)
    assert.ok(whyNot(state, "charm"))
  })
})

describe("Swap places", () => {
  it("trades squares, uses the card and leaves the roll", () => {
    const state = act(game([{ pos: 20, cards: ["swap"] }, { pos: 40 }]), { type: "play", card: "swap", target: 1 })
    assert.deepEqual([spots(state), cards(state), state.current, state.phase.type], [[40, 20], [[], []], 0, "turn"])
  })

  it("does not set off a snake, ladder or star on the other square", () => {
    const ladder = links.find((link) => link.kind === "ladder")!
    const near = ladder.start + 9
    const state = act(game([{ pos: near, cards: ["swap"] }, { pos: ladder.start }]), { type: "play", card: "swap", target: 1 })
    assert.deepEqual(spots(state), [ladder.start, near])
  })

  it("leaves out anyone still at Start, and yourself", () => {
    assert.deepEqual(targetsFor(game([{ pos: 20 }, { pos: 0 }, { pos: 40 }]), "swap"), [2])
    assert.deepEqual(targetsFor(game([{ pos: 0 }, { pos: 30 }]), "swap"), [])
    const state = game([{ pos: 20, cards: ["swap"] }, { pos: 0 }])
    for (const target of [0, 1, 7, -1, undefined]) assert.equal(reducer(state, { type: "play", card: "swap", target }), state)
  })
})

describe("how far a swap reaches", () => {
  it("20 squares either way, and not one more", () => {
    assert.equal(REACH, 20)
    for (const [me, them, near] of [[20, 40, true], [20, 41, false], [60, 40, true], [60, 39, false], [1, 21, true], [99, 79, true], [99, 78, false]] as const) {
      const state = game([{ pos: me, cards: ["swap"] }, { pos: them }])
      assert.deepEqual(targetsFor(state, "swap"), near ? [1] : [], `${me} and ${them}`)
      assert.deepEqual(spots(act(state, { type: "play", card: "swap", target: 1 })), near ? [them, me] : [me, them])
      assert.equal(whyNot(state, "swap"), near ? null : "Nobody is within 20 squares.")
    }
    assert.deepEqual(targetsFor(game([{ pos: 50 }, { pos: 71 }, { pos: 69 }]), "swap"), [2])
  })
})

describe("Nope", () => {
  const swap: Action = { type: "play", card: "swap", target: 1 }
  const yes = (who: number): Action => ({ type: "answer", who, nope: true })
  const no = (who: number): Action => ({ type: "answer", who, nope: false })

  it("asks before anything happens, and nobody can roll or play meanwhile", () => {
    const state = act(game([{ pos: 20, cards: ["swap", "twice"] }, { pos: 40, cards: ["nope"] }]), swap)
    assert.deepEqual(state.phase, { type: "ask", card: "swap", target: 1, waiting: [1] })
    assert.deepEqual([spots(state), cards(state)], [[20, 40], [["twice"], ["nope"]]])
    for (const action of [{ type: "roll", value: 3 }, { type: "play", card: "twice" }, { type: "tick", dt: 5, fast: true }, yes(0), yes(7), no(-1)] as Action[]) assert.equal(reducer(state, action), state)
  })

  it("yes stops the card, both are used up, and the player still rolls", () => {
    let state = act(game([{ pos: 20, cards: ["swap", "twice"] }, { pos: 40, cards: ["nope", "charm"] }]), swap, yes(1))
    assert.deepEqual([spots(state), cards(state), state.current, state.phase.type], [[20, 40], [["twice"], ["charm"]], 0, "turn"])
    assert.equal(reducer(state, { type: "play", card: "twice" }), state)
    state = reducer(state, { type: "roll", value: 2 })
    assert.equal(state.phase.type, "rolling")
  })

  it("no lets it happen and keeps the Nope", () => {
    const state = act(game([{ pos: 20, cards: ["swap"] }, { pos: 40, cards: ["nope"] }]), swap, no(1))
    assert.deepEqual([spots(state), cards(state), state.current, state.phase.type], [[40, 20], [[], ["nope"]], 0, "turn"])
  })

  it("stops a snake and a second turn too", () => {
    let state = act(game([{ pos: 5, cards: ["snake"] }, { pos: 60, cards: ["nope"] }]), { type: "play", card: "snake", target: 1 }, yes(1))
    assert.deepEqual([spots(state), cards(state)], [[5, 60], [[], []]])
    state = act(game([{ pos: 20, cards: ["twice"] }, { pos: 60, cards: ["nope"] }]), { type: "play", card: "twice" }, yes(1))
    assert.ok(!state.twice)
    state = act(game([{ pos: 20, cards: ["twice"] }, { pos: 60, cards: ["nope"] }]), { type: "play", card: "twice" }, no(1))
    assert.equal(state.twice, true)
  })

  it("a charmer still blocks the snake after a no", () => {
    const state = act(game([{ pos: 5, cards: ["snake"] }, { pos: 60, cards: ["nope", "charm"] }]), { type: "play", card: "snake", target: 1 }, no(1))
    assert.deepEqual([spots(state), cards(state), state.current], [[5, 60], [[], ["nope"]], 0])
  })

  it("asks everyone who holds one, the target first, until someone says yes", () => {
    const spread = [{ pos: 20, cards: ["swap"] as Card[] }, { pos: 30, cards: ["nope"] as Card[] }, { pos: 40, cards: ["nope"] as Card[] }]
    const asked = act(game(spread), { type: "play", card: "swap", target: 2 })
    assert.deepEqual(asked.phase.type === "ask" && asked.phase.waiting, [2, 1])
    const half = act(asked, no(1))
    assert.deepEqual(half.phase.type === "ask" && half.phase.waiting, [2])
    assert.deepEqual(spots(act(half, no(2))), [40, 30, 20])
    const stopped = act(asked, yes(1))
    assert.deepEqual([spots(stopped), cards(stopped)], [[20, 30, 40], [[], [], ["nope"]]])
    assert.equal(reducer(stopped, yes(2)), stopped)
  })

  it("is not asked about your own cards, and can't be played from the hand", () => {
    const state = game([{ pos: 20, cards: ["swap", "nope"] }, { pos: 40 }])
    assert.deepEqual(spots(act(state, swap)), [40, 20])
    assert.equal(reducer(state, { type: "play", card: "nope" }), state)
    assert.ok(whyNot(state, "nope"))
  })

  it("bots use it when a card hurts them, and not when it helps them", () => {
    const ask = (me: number, them: number, hand: Card[] = ["nope"]) => act(game([{ pos: me, cards: ["swap"] }, { pos: them, cards: hand }]), swap)
    assert.equal(botStops(ask(20, 40), 1), true)
    assert.equal(botStops(ask(40, 20), 1), false)
    const snake = (hand: Card[]) => act(game([{ pos: 5, cards: ["snake"] }, { pos: 60, cards: hand }]), { type: "play", card: "snake", target: 1 })
    assert.equal(botStops(snake(["nope"]), 1), true)
    assert.equal(botStops(snake(["nope", "charm"]), 1), false)
  })
})

describe("Send a snake", () => {
  it("drags the other player back to a square where nothing else begins", () => {
    for (let pos = 2; pos < 100; pos++) {
      const to = slideTo(makeBoard(SEED), pos)
      assert.ok(to >= 1 && to < pos && !links.some((link) => link.start === to), `${pos} to ${to}`)
      const state = act(game([{ pos: 5, cards: ["snake"] }, { pos }]), { type: "play", card: "snake", target: 1 })
      assert.deepEqual([spots(state), cards(state), state.current], [[5, to], [[], []], 0])
    }
  })

  it("is stopped by the other player's charmer, which is then used up", () => {
    const state = act(game([{ pos: 5, cards: ["snake"] }, { pos: 60, cards: ["charm", "swap"] }]), { type: "play", card: "snake", target: 1 })
    assert.deepEqual([spots(state), cards(state), state.current, state.phase.type], [[5, 60], [[], ["swap"]], 0, "turn"])
  })
})

describe("Roll twice", () => {
  const from = Array.from({ length: 60 }, (_, index) => index + 20).find((square) => plain(square + 2) && plain(square + 5))!

  it("gives one more turn after this one, and only one", () => {
    let state = act(game([{ pos: from, cards: ["twice"] }, { pos: 1 }]), { type: "play", card: "twice" }, { type: "roll", value: 2 })
    assert.deepEqual([state.current, state.players[0]!.pos], [0, from + 2])
    state = act(state, { type: "roll", value: 3 })
    assert.deepEqual([state.current, state.players[0]!.pos], [1, from + 5])
  })

  it("is lost with three sixes", () => {
    const six: Action = { type: "roll", value: 6 }
    const state = act(game([{ pos: from, cards: ["twice"] }, { pos: 1 }]), { type: "play", card: "twice" }, six, six, six)
    assert.deepEqual([state.current, state.twice, state.players[0]!.pos], [1, false, from])
  })
})

describe("when a card can be played", () => {
  it("one a turn, before the first roll, and only from your own hand", () => {
    let state = act(game([{ pos: 20, cards: ["swap", "snake"] }, { pos: 35 }]), { type: "play", card: "swap", target: 1 })
    assert.equal(reducer(state, { type: "play", card: "snake", target: 1 }), state)
    assert.match(whyNot(state, "snake") ?? "", /one card a turn/)
    state = act(game([{ pos: 20, cards: ["snake"] }, { pos: 60 }]), { type: "roll", value: 6 })
    assert.equal(state.current, 0)
    assert.equal(reducer(state, { type: "play", card: "snake", target: 1 }), state)
    const without = game([{ pos: 20, cards: [] }, { pos: 60 }])
    assert.equal(reducer(without, { type: "play", card: "snake", target: 1 }), without)
  })

  it("not while something moves", () => {
    const state = reducer(game([{ pos: 20, cards: ["snake"] }, { pos: 60 }]), { type: "roll", value: 2 })
    assert.equal(reducer(state, { type: "play", card: "snake", target: 1 }), state)
  })

  it("again in the next turn", () => {
    let state = act(game([{ pos: from(), cards: ["snake", "swap"] }, { pos: 30 }]), { type: "play", card: "snake", target: 1 }, { type: "roll", value: 2 })
    assert.equal(state.current, 1)
    state = act(state, { type: "roll", value: 1 })
    if (state.phase.type === "turn" && state.current === 0) assert.equal(whyNot(state, "swap"), null)
  })
  const from = () => Array.from({ length: 30 }, (_, index) => index + 5).find((square) => plain(square + 2))!
})

describe("whole games with bots", () => {
  it("always end with a winner, with no more than two cards in a hand", () => {
    let played = 0
    let stopped = 0
    for (let seed = 1; seed <= 120; seed++) {
      let n = seed
      const die = () => ((n = (n * 1103515245 + 12345) % 2147483648) >> 8) % 6 + 1
      let state = reducer(initialState(), { type: "start", players: people("Ali", "Sara", "Zed"), exact: true, mode: "reloaded", seed })
      let steps = 0
      while (state.phase.type !== "won") {
        assert.ok(++steps < 3000, `game ${seed} does not end`)
        const before = state
        if (state.phase.type === "ask") {
          const who = state.phase.waiting[0]!
          const nope = botStops(state, who)
          if (nope) stopped += 1
          state = act(state, { type: "answer", who, nope })
          assert.notEqual(state, before, `nobody answers in game ${seed}`)
          continue
        }
        const card = botCard(state)
        if (card) played += 1
        state = act(state, card ? { type: "play", ...card } : { type: "roll", value: die() })
        assert.notEqual(state, before, `a bot is stuck in game ${seed}`)
        for (const player of state.players) {
          assert.ok((player.cards?.length ?? 0) <= HAND)
          assert.ok(player.pos >= 0 && player.pos <= 100)
        }
      }
      assert.equal(state.players.filter((player) => player.pos === 100).length, 1)
    }
    assert.ok(played > 200)
    assert.ok(stopped > 10)
  })
})

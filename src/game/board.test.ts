import assert from "node:assert/strict"
import { describe, it } from "node:test"
import { makeBoard, newSeed, readBoard } from "./board.ts"
import { layoutOf, squareCenter, type Link } from "./rules.ts"

const SEEDS = Array.from({ length: 150 }, (_, index) => index * 7919 + 1)
const row = (square: number) => Math.floor((square - 1) / 10)

describe("Reloaded boards", () => {
  it("have eight snakes and eight ladders, and no square is used twice", () => {
    const count = (kind: string, links: Link[]) => links.filter((link) => link.kind === kind).length
    for (const seed of SEEDS) {
      const board = makeBoard(seed)
      const { links } = layoutOf(board)
      assert.equal(count("snake", links), 8)
      assert.equal(count("ladder", links), 8)
      const squares = [...links.flatMap((link) => [link.start, link.end]), ...board.stars]
      assert.equal(new Set(squares).size, squares.length, `seed ${seed} uses a square twice`)
      assert.ok(squares.every((square) => square > 1 && square < 100))
      assert.equal(board.stars.length, 10)
      for (const link of links) assert.ok(link.kind === "ladder" ? row(link.end) > row(link.start) : row(link.end) < row(link.start))
    }
  })

  it("never let one ladder cross another", () => {
    const side = (a: number, b: number, c: number) => {
      const [p, q, r] = [squareCenter(a), squareCenter(b), squareCenter(c)]
      return Math.sign((q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x))
    }
    for (const seed of SEEDS) {
      const ladders = layoutOf(makeBoard(seed)).links.filter((link) => link.kind === "ladder")
      ladders.forEach((a, index) => {
        for (const b of ladders.slice(index + 1)) {
          const cross = side(a.start, a.end, b.start) * side(a.start, a.end, b.end) < 0 && side(b.start, b.end, a.start) * side(b.start, b.end, a.end) < 0
          assert.ok(!cross, `seed ${seed}: ${a.start}-${a.end} crosses ${b.start}-${b.end}`)
        }
      })
    }
  })

  it("are always the same for the same number and different for another", () => {
    assert.deepEqual(makeBoard(5), makeBoard(5))
    assert.equal(new Set(SEEDS.map((seed) => JSON.stringify(makeBoard(seed)))).size, SEEDS.length)
    assert.notEqual(newSeed(), newSeed())
  })

  it("survive the trip to another phone", () => {
    for (const seed of SEEDS) assert.deepEqual(readBoard(JSON.parse(JSON.stringify(makeBoard(seed)))), makeBoard(seed))
  })
})

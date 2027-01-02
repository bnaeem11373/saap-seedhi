import assert from "node:assert/strict"
import { test } from "node:test"
import { FIGURES } from "../components/saap/figures.ts"
import { FINISHES, STYLES, cleanPiece, earned, isOpen, readPiece, unlockedBy, writePiece } from "./pieces.ts"

test("there are 25 figures besides the letter, each with its own drawing", () => {
  const styles = STYLES.filter((style) => style.id !== "letter")
  assert.equal(styles.length, 25)
  assert.equal(new Set(STYLES.map((style) => style.name)).size, STYLES.length)
  const drawings = styles.map((style) => JSON.stringify(FIGURES[style.id as keyof typeof FIGURES]))
  assert.equal(new Set(drawings).size, 25)
  assert.ok(drawings.every((drawing) => drawing && drawing.length > 20))
})

test("every piece survives being saved and read", () => {
  for (const style of STYLES) {
    for (const finish of FINISHES) {
      const piece = { style: style.id, finish: finish.id }
      assert.deepEqual(readPiece(writePiece(piece)), piece)
      // The same pattern as in the database.
      assert.match(writePiece(piece), /^[a-z]{2,12}(\.(silver|gold|diamond))?$/)
    }
  }
})

test("anything unknown becomes the plain letter", () => {
  for (const raw of [undefined, null, 5, {}, "", "tank", ".", "__proto__", "constructor"]) assert.equal(cleanPiece(raw), "letter")
  assert.equal(cleanPiece("camel.ruby"), "camel")
})

test("silver, gold and diamond open at 5, 15 and 30 wins", () => {
  const open = (wins: number) => FINISHES.filter((finish) => isOpen(finish.id, wins)).map((finish) => finish.id)
  assert.deepEqual(open(4), ["plain"])
  assert.deepEqual(open(5), ["plain", "silver"])
  assert.deepEqual(open(15), ["plain", "silver", "gold"])
  assert.deepEqual(open(30), ["plain", "silver", "gold", "diamond"])
  assert.equal(unlockedBy(15)?.id, "gold")
  assert.equal(unlockedBy(16), undefined)
  assert.equal(unlockedBy(0), undefined)
  assert.equal(earned("kite.diamond", 29), "kite")
})

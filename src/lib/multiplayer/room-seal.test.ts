import assert from "node:assert/strict"
import { test } from "node:test"
import { keysFor, seal, unseal } from "./room-seal.ts"

test("only the same room code opens a message", async () => {
  const [room, same, other] = await Promise.all([keysFor("ab12"), keysFor("ab12"), keysFor("ab13")])
  const text = JSON.stringify({ t: "hello", name: "عمر 🐍" })
  const sealed = await seal(room!.key, text)
  assert.equal(await unseal(same!.key, sealed), text)
  await assert.rejects(unseal(other!.key, sealed))
  assert.equal(room!.topic, same!.topic)
  assert.notEqual(room!.topic, other!.topic)
  assert.ok(!sealed.includes("hello") && !room!.topic.includes("ab12"))
  assert.notEqual(sealed, await seal(room!.key, text))
})

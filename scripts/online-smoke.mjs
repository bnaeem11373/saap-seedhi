import assert from "node:assert/strict"
import { chromium } from "playwright"

const base = "http://127.0.0.1:8080"
const room = `t${Date.now().toString(36)}`.slice(0, 12)

const join = (peer, name) =>
  fetch(`${base}/api/rtc?room=${room}&peer=${peer}&name=${encodeURIComponent(name)}&since=0`).then((res) => res.json())

await join("alpha", "Ada")
await join("beta", "Bo")
const ada = await join("alpha", "Ada")
const bo = await join("beta", "Bo")
assert.equal(ada.peers.length, 2, "roster after two joins")
assert.equal(bo.signals.length, 0)

const posted = await fetch(`${base}/api/rtc`, {
  method: "POST",
  headers: { "content-type": "application/json" },
  body: JSON.stringify({
    op: "signal",
    room,
    from: "alpha",
    to: "beta",
    kind: "offer",
    payload: { type: "offer", sdp: "v=0" },
  }),
})
assert.equal(posted.status, 200)
const inbox = await join("beta", "Bo")
assert.equal(inbox.signals.length, 1)
assert.equal(inbox.signals[0].from, "alpha")
assert.equal(inbox.signals[0].payload.type, "offer")
console.log("signaling ok")

const browser = await chromium.launch({
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--disable-features=WebRtcHideLocalIpsWithMdns"],
})

async function openPlayer(playerName) {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 } })
  const errors = []
  page.on("pageerror", (err) => errors.push(String(err)))
  await page.goto(base, { waitUntil: "domcontentloaded" })
  await page.getByRole("heading", { name: "Who’s at the board?" }).waitFor()
  await page.waitForTimeout(600)
  await page.getByRole("button", { name: "Play online" }).click()
  await page.getByLabel("Your name").fill(playerName)
  return { page, errors }
}

try {
  const host = await openPlayer("Ada")
  await host.page.getByRole("button", { name: "Host a room" }).click()
  const code = (await host.page.getByTestId("room-code").innerText()).trim()
  assert.match(code, /^[A-Z0-9]{4}$/, code)

  const guest = await openPlayer("Bo")
  await guest.page.getByLabel("Room code").fill(code)
  await guest.page.getByRole("button", { name: "Join" }).click()
  await guest.page.getByTestId("room-code").waitFor()

  await host.page.getByRole("button", { name: "Start match" }).click({ timeout: 20000 })
  await guest.page.getByRole("heading", { level: 2 }).waitFor({ timeout: 8000 })

  const turn = (await host.page.getByRole("heading", { level: 2 }).innerText()).trim()
  const roller = turn === "Ada" ? host.page : guest.page
  await roller.getByRole("button", { name: "Roll" }).click({ timeout: 8000 })

  await host.page.getByText(/rolled/i).first().waitFor({ timeout: 8000 })
  await guest.page.getByText(/rolled/i).first().waitFor({ timeout: 8000 })

  const hostLog = await host.page.locator("main").innerText()
  const guestLog = await guest.page.locator("main").innerText()
  assert.match(hostLog, /rolled/)
  assert.match(guestLog, /rolled/)
  assert.deepEqual(host.errors, [])
  assert.deepEqual(guest.errors, [])
  console.log("match ok", { code, turn })
} catch (error) {
  console.error(error)
  process.exitCode = 1
} finally {
  await browser.close()
}

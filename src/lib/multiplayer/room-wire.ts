import { finalizeEvent, generateSecretKey, type Event } from "nostr-tools/pure"
import { Relay } from "nostr-tools/relay"
import { keysFor, seal, unseal } from "./room-seal"

const RELAYS = ["wss://relay.damus.io", "wss://nos.lol"]

/**
 * Carries room messages across the internet when the phones cannot reach each other directly.
 * The relays are public, so everything is scrambled with a key made from the room code.
 */
export class RoomWire {
  private relays: Relay[] = []
  private readonly secret = generateSecretKey()
  private readonly seen = new Set<string>()
  private closed = false
  private timer: ReturnType<typeof setTimeout> | null = null
  private pending: string | null = null
  private readonly keys: ReturnType<typeof keysFor>
  /** Scrambling takes a moment. One at a time, so messages keep their order. */
  private sending: Promise<void> = Promise.resolve()
  private reading: Promise<void> = Promise.resolve()

  constructor(
    code: string,
    private readonly onMessage: (text: string) => void,
  ) {
    this.keys = keysFor(code)
    // open() deals with a failure.
    this.keys.catch(() => {})
  }

  async open() {
    const { topic } = await this.keys
    await Promise.all(
      RELAYS.map(async (url) => {
        try {
          const relay = await Relay.connect(url)
          if (this.closed) {
            relay.close()
            return
          }
          this.relays.push(relay)
          relay.subscribe([{ kinds: [20000], "#t": [topic], since: Math.floor(Date.now() / 1000) - 3 }], {
            onevent: (event) => this.take(event),
          })
        } catch {
          /* try the other relay */
        }
      }),
    )
  }

  send(text: string, immediate = false) {
    if (this.closed) return
    if (immediate) {
      this.flush(text)
      return
    }
    this.pending = text
    if (this.timer != null) return
    this.timer = setTimeout(() => {
      this.timer = null
      const next = this.pending
      this.pending = null
      if (next) this.flush(next)
    }, 120)
  }

  close() {
    this.closed = true
    if (this.timer) clearTimeout(this.timer)
    this.timer = null
    // The last message says that this player left, so it has to be out first.
    const relays = this.relays
    this.relays = []
    void this.sending.then(() =>
      setTimeout(() => {
        for (const relay of relays) relay.close()
      }, 500),
    )
  }

  private take(event: Event) {
    if (this.closed || this.seen.has(event.id)) return
    this.seen.add(event.id)
    this.reading = this.reading.then(async () => {
      try {
        const text = await unseal((await this.keys).key, event.content)
        if (!this.closed) this.onMessage(text)
      } catch {
        /* not from this room */
      }
    })
  }

  private flush(text: string) {
    if (this.closed || this.relays.length === 0) return
    const relays = [...this.relays]
    this.sending = this.sending.then(async () => {
      const { key, topic } = await this.keys
      const event = finalizeEvent(
        { kind: 20000, created_at: Math.floor(Date.now() / 1000), tags: [["t", topic]], content: await seal(key, text) },
        this.secret,
      )
      this.seen.add(event.id)
      for (const relay of relays) if (relay.connected) void relay.publish(event).catch(() => {})
    })
  }
}

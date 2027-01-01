import { finalizeEvent, generateSecretKey, type Event } from "nostr-tools/pure"
import { Relay } from "nostr-tools/relay"

const RELAYS = ["wss://relay.damus.io", "wss://nos.lol"]

/** Carries room messages across the internet when the phones cannot reach each other directly. */
export class RoomWire {
  private relays: Relay[] = []
  private readonly secret = generateSecretKey()
  private readonly seen = new Set<string>()
  private closed = false
  private timer: ReturnType<typeof setTimeout> | null = null
  private pending: string | null = null

  constructor(
    private readonly topic: string,
    private readonly onMessage: (text: string) => void,
  ) {}

  async open() {
    await Promise.all(
      RELAYS.map(async (url) => {
        try {
          const relay = await Relay.connect(url)
          if (this.closed) {
            relay.close()
            return
          }
          this.relays.push(relay)
          relay.subscribe([{ kinds: [20000], "#t": [this.topic], since: Math.floor(Date.now() / 1000) - 3 }], {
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
    // Sending takes a moment, and the last message says that this player left.
    const relays = this.relays
    this.relays = []
    setTimeout(() => {
      for (const relay of relays) relay.close()
    }, 500)
  }

  private take(event: Event) {
    if (this.closed || this.seen.has(event.id)) return
    this.seen.add(event.id)
    this.onMessage(event.content)
  }

  private flush(text: string) {
    if (this.closed || this.relays.length === 0) return
    const event = finalizeEvent(
      {
        kind: 20000,
        created_at: Math.floor(Date.now() / 1000),
        tags: [["t", this.topic]],
        content: text,
      },
      this.secret,
    )
    this.seen.add(event.id)
    for (const relay of this.relays) void relay.publish(event).catch(() => {})
  }
}

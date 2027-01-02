import { keepPlaying, setMicLive, stopPlaying } from "@/game/audio"
import type { DataConnection, MediaConnection, Peer } from "peerjs"
import type { PeerInfo } from "./p2p"
import { askForRelay } from "./relay"
import type { RoomWire } from "./room-wire"

type PeerCtor = typeof import("peerjs").Peer

const BROKERS = ["1.peerjs.com", "0.peerjs.com"]
const GRACE_MS = 120_000
const DIRECT: RTCIceServer[] = [
  { urls: "stun:stun.l.google.com:19302" },
  { urls: "stun:stun1.l.google.com:19302" },
  { urls: "stun:stun.cloudflare.com:3478" },
]
/** How long joining waits for the relay. A pass that comes later still covers the next call. */
const RELAY_WAIT_MS = 1500
/** Everyone who can play at once, the host included. */
const ROOM_SIZE = 6

/** Passes last six hours, so a long game gets a new one in time. */
const RELAY_FRESH_MS = 5 * 60 * 60_000
const RELAY_RETRY_MS = 5 * 60_000
/** A voice call that hasn't connected after this long is placed again. */
const CALL_WAIT_MS = 12_000

/** The color and the piece a player wants, and which version of the rules their page has. */
export type Dress = { seat?: string; piece?: string; rules?: number }

type Envelope =
  | ({ t: "hello"; id: string; name: string; n?: string } & Dress)
  | { t: "roster"; peers: ({ id: string; name: string; connectionState: PeerInfo["connectionState"] } & Dress)[]; n?: string }
  | { t: "game"; from: string; data: unknown; n?: string }
  | { t: "bye"; id?: string; n?: string }
  /** The host took this player out of the room. */
  | { t: "out"; id: string; n?: string }

export interface PeerMeshOptions {
  code: string
  name: string
  host: boolean
  selfId: string
  /** Told to a guest: whether all the places were taken before they came. */
  onFull?: (full: boolean) => void
  /** Told to a guest: their place in the host's list, which goes by who came first. */
  onPlace?: (place: number) => void
  onPeersChanged?: (peers: PeerInfo[]) => void
  onMessage?: (from: string, data: unknown) => void
  onJoined?: () => void
  onMic?: (on: boolean) => void
  onTrouble?: (message: string | null) => void
  /** The host took this phone out of the room. */
  onOut?: () => void
}

function peerOptions(host: string, config: RTCConfiguration) {
  return {
    host,
    port: 443,
    path: "/",
    secure: true,
    debug: 0 as const,
    config,
  }
}

export function hostPeerId(code: string) {
  return `ss${code.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 8)}`
}

export class PeerMesh {
  private peer: Peer | null = null
  private readonly links = new Map<string, { conn: DataConnection; name: string; state: PeerInfo["connectionState"] }>()
  private readonly calls = new Map<string, { call: MediaConnection; mine: boolean; at: number }>()
  /** Everyone on the host's list, so guests can call each other even if they never hear each other's hello. */
  private members = new Set<string>()
  /** Guests in the order they first came. Kept when someone drops out, so they get their place back. */
  private arrivals: string[] = []
  private readonly grace = new Map<string, ReturnType<typeof setTimeout>>()
  private readonly speakers = new Map<string, HTMLAudioElement>()
  private stream: MediaStream | null = null
  private mic = false
  private closed = false
  private broker = 0
  private attempt = 0
  private dialing = false
  private dialTimer: ReturnType<typeof setTimeout> | null = null
  private sawRoster = false
  private PeerCtor: PeerCtor | null = null
  private wire: RoomWire | null = null
  private helloTimer: ReturnType<typeof setInterval> | null = null
  private readonly far = new Map<string, { name: string } & Dress>()
  private readonly wireSeen = new Set<string>()
  private readonly silenced = new Set<string>()
  /** Taken out of the room by the host. */
  private readonly barred = new Set<string>()
  private dress: Dress = {}
  /** PeerJS reads this object again for every new connection, so a new pass only has to be put in here. */
  private readonly config: RTCConfiguration = { iceServers: DIRECT }
  private relayDue = 0

  setDress(dress: Dress) {
    if (this.dress.seat === dress.seat && this.dress.piece === dress.piece) return
    this.dress = dress
    this.publishHello()
    // The host hears it over the direct line too, for when the relays can't be reached.
    const hello: Envelope = { t: "hello", id: this.opts.selfId, name: this.opts.name, ...dress, n: this.nonce() }
    if (!this.opts.host) for (const link of this.links.values()) if (link.conn.open) link.conn.send(hello)
    this.emitPeers()
  }

  constructor(private readonly opts: PeerMeshOptions) {}

  async join() {
    const relay = this.refreshRelay()
    const mod = await import("peerjs")
    await Promise.race([relay, new Promise((done) => setTimeout(done, RELAY_WAIT_MS))])
    if (this.closed) return
    this.PeerCtor = mod.Peer
    this.open()
    const { RoomWire } = await import("./room-wire")
    if (this.closed) return
    const wire = new RoomWire(this.opts.code.toLowerCase().replace(/[^a-z0-9]/g, ""), (text) => {
      try {
        this.onWire(JSON.parse(text) as Envelope)
      } catch {
        /* ignore a bad packet */
      }
    })
    this.wire = wire
    void wire.open().then(() => {
      if (!this.closed) this.publishHello()
    }, () => {})
    this.helloTimer = setInterval(() => {
      if (this.closed) return
      this.publishHello()
      this.callEveryone()
      void this.refreshRelay()
    }, 2500)
    document.addEventListener("visibilitychange", this.onVisible)
    window.addEventListener("pageshow", this.onVisible)
  }

  leave() {
    this.closed = true
    document.removeEventListener("visibilitychange", this.onVisible)
    window.removeEventListener("pageshow", this.onVisible)
    for (const timer of this.grace.values()) clearTimeout(timer)
    this.grace.clear()
    if (this.dialTimer) clearTimeout(this.dialTimer)
    this.dialTimer = null
    if (this.helloTimer) clearInterval(this.helloTimer)
    this.helloTimer = null
    this.publish({ t: "bye", id: this.opts.selfId, n: this.nonce() })
    this.wire?.close()
    this.wire = null
    for (const link of this.links.values()) {
      try {
        link.conn.send({ t: "bye", id: this.opts.selfId } satisfies Envelope)
      } catch {
        /* already gone */
      }
    }
    this.stopMic()
    this.peer?.destroy()
    this.peer = null
  }

  broadcast(data: unknown) {
    this.fanout(data)
  }

  send(data: unknown, peerId?: string) {
    const wire = { t: "game" as const, from: this.opts.selfId, data, n: this.nonce() }
    this.publish(wire)
    if (!this.opts.host) {
      for (const link of this.links.values()) {
        if (link.conn.open) link.conn.send(wire)
      }
      return
    }
    const targets = peerId ? [this.links.get(peerId)] : [...this.links.values()]
    for (const link of targets) {
      if (link?.conn.open) link.conn.send(wire)
    }
  }


  setMuted(id: string, on: boolean) {
    if (on) this.silenced.add(id)
    else this.silenced.delete(id)
    const audio = this.speakers.get(id)
    if (audio) audio.muted = on
  }

  /** The host takes a player out. They can't come back to this room on the same phone. */
  remove(id: string) {
    if (!this.opts.host) return
    const out = { t: "out" as const, id, n: this.nonce() }
    this.publish(out)
    for (const link of this.links.values()) if (link.conn.open) link.conn.send(out)
    const conn = this.links.get(id)?.conn
    // Let the message get there before the line closes.
    setTimeout(() => conn?.close(), 500)
    this.bar(id)
  }

  private bar(id: string) {
    this.barred.add(id)
    this.members.delete(id)
    this.arrivals = this.arrivals.filter((item) => item !== id)
    this.drop(id)
  }

  async setMic(on: boolean) {
    this.mic = on
    this.opts.onMic?.(on)
    if (!on) {
      this.stream?.getTracks().forEach((track) => track.stop())
      this.stream = null
      setMicLive(false)
      return
    }
    if (!navigator.mediaDevices?.getUserMedia) return
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
        video: false,
      })
      if (this.closed || !this.mic) {
        stream.getTracks().forEach((track) => track.stop())
        return
      }
      this.stream?.getTracks().forEach((track) => track.stop())
      this.stream = stream
      setMicLive(true)
      // The phone itself can end it, for a real call. Our own stop() does not come here.
      for (const track of stream.getTracks()) track.onended = () => void (this.stream === stream && this.setMic(false))
      this.callEveryone()
    } catch {
      this.mic = false
      this.opts.onMic?.(false)
    }
  }

  private onVisible = () => {
    if (this.closed || document.visibilityState === "hidden") return
    const peer = this.peer
    if (!peer || peer.destroyed) {
      this.open()
      return
    }
    if (peer.disconnected) {
      try {
        peer.reconnect()
      } catch {
        if (this.links.size === 0) this.open()
      }
      return
    }
    if (!this.opts.host && ![...this.links.values()].some((link) => link.conn.open)) this.dialHost()
    if (this.mic) this.callEveryone()
    this.publishHello()
  }

  private async refreshRelay() {
    if (Date.now() < this.relayDue) return
    this.relayDue = Date.now() + RELAY_RETRY_MS
    const servers = await askForRelay()
    if (!servers || this.closed) return
    this.relayDue = Date.now() + RELAY_FRESH_MS
    this.config.iceServers = servers.length > 0 ? [DIRECT[0]!, ...servers] : DIRECT
    for (const { peerConnection } of [...[...this.calls.values()].map((held) => held.call), ...[...this.links.values()].map((link) => link.conn)]) {
      try {
        peerConnection?.setConfiguration(this.config)
      } catch {
        /* already closed */
      }
    }
  }

  private open() {
    const Ctor = this.PeerCtor
    if (!Ctor || this.closed) return
    this.peer?.destroy()
    const id = this.opts.host ? hostPeerId(this.opts.code) : this.opts.selfId
    const peer = new Ctor(id, peerOptions(BROKERS[this.broker] ?? BROKERS[0]!, this.config))
    this.peer = peer
    peer.on("open", () => {
      if (this.closed || this.peer !== peer) return
      this.attempt = 0
      this.opts.onTrouble?.(null)
      this.opts.onJoined?.()
      if (!this.opts.host) this.dialHost()
      this.emitPeers()
    })
    peer.on("connection", (conn) => this.take(conn, true))
    peer.on("call", (call) => this.takeCall(call, false))
    peer.on("disconnected", () => {
      if (!this.closed) this.onVisible()
    })
    peer.on("error", (err) => {
      if (this.closed || this.peer !== peer) return
      const kind = err.type
      if (kind === "peer-unavailable") {
        this.scheduleDial()
        return
      }
      // A second phone failing to connect must not kick the people already in the room.
      if (peer.open && kind !== "unavailable-id") return
      const retry =
        kind === "unavailable-id" ||
        kind === "network" ||
        kind === "server-error" ||
        kind === "socket-error" ||
        kind === "socket-closed" ||
        kind === "disconnected" ||
        kind === "ssl-unavailable"
      const limit = kind === "unavailable-id" ? 24 : 6
      if (retry && this.attempt < limit) {
        this.attempt += 1
        if (kind !== "unavailable-id") this.broker = (this.broker + 1) % BROKERS.length
        window.setTimeout(() => {
          if (!this.closed && this.peer === peer) this.open()
        }, kind === "unavailable-id" ? 2500 : 800)
        return
      }
      if (!peer.open) this.opts.onTrouble?.("Still linking the phones. Leave the room and try the code again.")
    })
  }

  private scheduleDial() {
    if (this.opts.host || this.closed || this.dialTimer != null) return
    this.dialTimer = setTimeout(() => {
      this.dialTimer = null
      if (!this.closed) this.dialHost()
    }, 1500)
  }

  private dialHost() {
    const peer = this.peer
    if (!peer || this.opts.host || this.dialing || !peer.open) return
    if ([...this.links.values()].some((link) => link.conn.open)) return
    this.dialing = true
    const conn = peer.connect(hostPeerId(this.opts.code), {
      reliable: true,
      serialization: "json",
      // This goes through the public connection server, so the name waits for the direct line.
      metadata: { id: this.opts.selfId },
    })
    conn.on("open", () => {
      this.dialing = false
    })
    this.take(conn, false)
    if (this.mic && this.stream) {
      this.endCall(hostPeerId(this.opts.code))
      this.callEveryone()
    }
  }

  private take(conn: DataConnection, incoming: boolean) {
    const meta = (conn.metadata ?? {}) as { id?: string }
    let gameId = incoming ? meta.id || conn.peer : conn.peer
    let name = incoming ? "" : "Host"
    if (this.barred.has(gameId)) {
      conn.on("open", () => {
        conn.send({ t: "out", id: gameId } satisfies Envelope)
        setTimeout(() => conn.close(), 500)
      })
      return
    }
    const save = (state: PeerInfo["connectionState"]) => {
      this.links.set(gameId, { conn, name, state })
    }
    conn.on("open", () => {
      for (const [id, link] of this.links) {
        if (link.conn === conn && id !== gameId) this.links.delete(id)
      }
      save("connected")
      const pending = this.grace.get(gameId)
      if (pending) clearTimeout(pending)
      this.grace.delete(gameId)
      conn.send({ t: "hello", id: this.opts.selfId, name: this.opts.name, ...this.dress, n: this.nonce() } satisfies Envelope)
      if (this.mic && this.stream) this.callEveryone()
      this.emitPeers()
    })
    conn.on("data", (raw) => {
      const msg = raw as Envelope
      if (msg && typeof msg === "object" && msg.t === "hello" && !incoming) {
        this.links.delete(gameId)
        gameId = msg.id
        name = msg.name || name
        save("connected")
        this.noteFar(gameId, name, msg)
        return
      }
      this.onData(gameId, raw)
    })
    conn.on("close", () => {
      const current = this.links.get(gameId)
      if (current && current.conn !== conn) return
      if (!incoming) this.dialing = false
      this.markAway(gameId)
      if (!incoming) this.scheduleDial()
    })
    conn.on("error", () => {
      const current = this.links.get(gameId)
      if (current && current.conn !== conn) return
      if (!incoming) this.dialing = false
      this.markAway(gameId)
      if (!incoming) this.scheduleDial()
    })
  }

  private onData(id: string, raw: unknown) {
    const msg = raw as Envelope
    if (!msg || typeof msg !== "object" || !("t" in msg)) return
    if (this.barred.has(id)) return
    if (msg.n && !this.fresh(msg.n)) return
    if (msg.t === "hello") {
      if (msg.id === this.opts.selfId) return
      this.noteFar(msg.id, msg.name, msg)
      return
    }
    if (msg.t === "out") {
      if (this.opts.host) return
      if (msg.id === this.opts.selfId) this.opts.onOut?.()
      else this.bar(msg.id)
      return
    }
    if (msg.t === "roster" && !this.opts.host) {
      this.sawRoster = true
      this.members = new Set(msg.peers.filter((peer) => peer.connectionState === "connected").map((peer) => peer.id))
      this.callEveryone()
      this.opts.onFull?.(msg.peers.length >= ROOM_SIZE && !msg.peers.some((peer) => peer.id === this.opts.selfId))
      this.opts.onPlace?.(msg.peers.findIndex((peer) => peer.id === this.opts.selfId))
      this.opts.onPeersChanged?.(
        msg.peers
          .filter((peer) => peer.id !== this.opts.selfId)
          .map((peer) => ({
            id: peer.id,
            name: peer.name,
            seat: peer.seat,
            piece: peer.piece,
            connectionState: peer.connectionState,
            candidateType: null,
            rttMs: null,
          })),
      )
      return
    }
    if (msg.t === "bye") {
      this.far.delete(msg.id || id)
      this.arrivals = this.arrivals.filter((item) => item !== (msg.id || id))
      this.drop(msg.id || id)
      return
    }
    if (msg.t === "game") {
      this.opts.onMessage?.(msg.from || id, msg.data)
      if (this.opts.host) this.fanout(msg.data, id)
    }
  }

  private fanout(data: unknown, except?: string) {
    const wire = { t: "game" as const, from: this.opts.selfId, data, n: this.nonce() }
    this.publish(wire)
    for (const [id, link] of this.links) {
      if (id === except || !link.conn.open) continue
      link.conn.send(wire)
    }
  }

  private markAway(id: string) {
    if (this.far.has(id)) {
      const link = this.links.get(id)
      if (link) link.state = "connected"
      const pending = this.grace.get(id)
      if (pending) clearTimeout(pending)
      this.grace.delete(id)
      this.emitPeers()
      return
    }
    const link = this.links.get(id)
    if (!link || this.grace.has(id)) return
    link.state = "disconnected"
    this.emitPeers()
    this.grace.set(
      id,
      setTimeout(() => this.drop(id), GRACE_MS),
    )
  }

  private drop(id: string) {
    this.far.delete(id)
    const timer = this.grace.get(id)
    if (timer) clearTimeout(timer)
    this.grace.delete(id)
    this.links.delete(id)
    this.endCall(id)
    const speaker = this.speakers.get(id)
    if (speaker) stopPlaying(speaker)
    this.speakers.delete(id)
    this.emitPeers()
  }

  private emitPeers() {
    const everyone = this.listedPeers()
    if (this.opts.host) {
      for (const peer of everyone) if (!this.arrivals.includes(peer.id)) this.arrivals.push(peer.id)
      // Places go to whoever came first, so a latecomer can never push a player out.
      const peers = everyone
        .sort((a, b) => this.arrivals.indexOf(a.id) - this.arrivals.indexOf(b.id))
        .slice(0, ROOM_SIZE - 1)
      const roster = [
        { id: this.opts.selfId, name: this.opts.name, ...this.dress, connectionState: "connected" as const },
        ...peers.map((peer) => ({ id: peer.id, name: peer.name, seat: peer.seat, piece: peer.piece, connectionState: peer.connectionState })),
      ]
      const wire = { t: "roster" as const, peers: roster, n: this.nonce() }
      this.publish(wire)
      for (const link of this.links.values()) {
        if (link.conn.open) link.conn.send(wire)
      }
      this.opts.onPeersChanged?.(peers)
      return
    }
    if (this.sawRoster) return
    this.opts.onPeersChanged?.(everyone)
  }

  private listedPeers() {
    const map = new Map<string, PeerInfo>()
    for (const [id, info] of this.far) {
      map.set(id, { id, name: info.name, seat: info.seat, piece: info.piece, rules: info.rules, connectionState: "connected", candidateType: null, rttMs: null })
    }
    for (const [id, link] of this.links) {
      const viaRelay = this.far.get(id)
      map.set(id, {
        id,
        name: link.name || viaRelay?.name || "Player",
        seat: viaRelay?.seat,
        piece: viaRelay?.piece,
        rules: viaRelay?.rules,
        connectionState: link.state === "connected" || viaRelay ? "connected" : link.state,
        candidateType: null,
        rttMs: null,
      })
    }
    return [...map.values()]
  }

  private publishHello() {
    this.publish({ t: "hello", id: this.opts.selfId, name: this.opts.name, ...this.dress, n: this.nonce() })
  }

  private onWire(msg: Envelope) {
    if (!msg || typeof msg !== "object" || !("t" in msg)) return
    if (msg.t === "hello") {
      if (msg.n && !this.fresh(msg.n)) return
      if (msg.id === this.opts.selfId) return
      this.noteFar(msg.id, msg.name, msg)
      return
    }
    const from = msg.t === "game" ? msg.from : msg.t === "bye" ? msg.id || "relay" : "relay"
    this.onData(from, msg)
  }

  private noteFar(id: string, name: string, { seat, piece, rules }: Dress) {
    if (!id || id === this.opts.selfId) return
    if (this.barred.has(id)) {
      if (this.opts.host) this.publish({ t: "out", id, n: this.nonce() })
      return
    }
    const prev = this.far.get(id)
    const next = { name: name || prev?.name || "Player", seat: seat || prev?.seat, piece: piece || prev?.piece, rules: rules || prev?.rules }
    const same = prev?.name === next.name && prev?.seat === next.seat && prev?.piece === next.piece && prev?.rules === next.rules
    this.far.set(id, next)
    const link = this.links.get(id)
    if (link && link.state !== "connected") {
      link.state = "connected"
      const pending = this.grace.get(id)
      if (pending) clearTimeout(pending)
      this.grace.delete(id)
    }
    if (!same) this.emitPeers()
    if (!prev) this.callEveryone()
  }

  private publish(env: Envelope) {
    let immediate = true
    if (env.t === "game" && env.data && typeof env.data === "object") {
      const data = env.data as { t?: string; phase?: { type?: string; elapsed?: number } }
      if (data.t === "motion") {
        const elapsed = data.phase?.elapsed
        immediate = data.phase?.type === "rolling" && (typeof elapsed !== "number" || elapsed < 0.12)
      }
    }
    this.wire?.send(JSON.stringify(env), immediate)
  }

  private nonce() {
    return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
  }

  private fresh(id: string) {
    if (this.wireSeen.has(id)) return false
    this.wireSeen.add(id)
    if (this.wireSeen.size > 500) {
      const first = this.wireSeen.values().next().value
      if (first) this.wireSeen.delete(first)
    }
    return true
  }

  /** Calls everyone in the room who can't hear this phone yet. Safe to run at any time. */
  private callEveryone() {
    const peer = this.peer
    const stream = this.stream
    const track = stream?.getAudioTracks()[0]
    if (!peer?.open || !stream || !track || !this.mic) return
    const ids = new Set([...this.members, ...this.far.keys()])
    if (!this.opts.host) ids.add(hostPeerId(this.opts.code))
    for (const link of this.links.values()) ids.add(link.conn.peer)
    ids.delete(this.opts.selfId)
    for (const id of this.barred) ids.delete(id)
    for (const remote of ids) {
      const held = this.calls.get(remote)
      const sender = held?.call.peerConnection?.getSenders().find((item) => item.track?.kind === "audio")
      if (held && sender && (this.connected(held.call) || this.waiting(held.at))) {
        if (sender.track?.readyState !== "live") void sender.replaceTrack(track)
        continue
      }
      const call = peer.call(remote, stream, { metadata: { id: this.opts.selfId, over: held?.call.connectionId } })
      if (call) this.takeCall(call, true)
    }
  }

  /** A dropped line counts as connected for now: it often comes back, and it closes itself if not. */
  private connected(call: MediaConnection) {
    const state = call.peerConnection?.connectionState
    return state === "connected" || state === "disconnected"
  }

  private waiting(at: number) {
    return Date.now() - at < CALL_WAIT_MS
  }

  private takeCall(call: MediaConnection, mine: boolean) {
    const id = call.peer
    if (this.barred.has(id)) {
      call.close()
      return
    }
    const held = this.calls.get(id)
    if (!mine && held?.mine && !this.connected(held.call) && this.waiting(held.at)) {
      // Both phones called at the same moment. Unless this call was meant to replace ours, both
      // keep the one from the lower id, or each would hang up on the other.
      const over = (call.metadata as { over?: string } | undefined)?.over
      if (over !== held.call.connectionId && this.opts.selfId < id) {
        call.close()
        return
      }
    }
    this.calls.set(id, { call, mine, at: Date.now() })
    held?.call.close()
    if (!mine) call.answer(this.mic && this.stream ? this.stream : undefined)
    call.on("stream", (remote) => {
      if (this.calls.get(id)?.call === call) this.play(id, remote)
    })
    call.on("close", () => {
      if (this.calls.get(id)?.call === call) this.calls.delete(id)
    })
  }

  private endCall(id: string) {
    const held = this.calls.get(id)
    this.calls.delete(id)
    held?.call.close()
  }

  private play(id: string, remote: MediaStream) {
    let audio = this.speakers.get(id)
    if (!audio) {
      audio = document.createElement("audio")
      audio.autoplay = true
      audio.setAttribute("playsinline", "")
      document.body.appendChild(audio)
      this.speakers.set(id, audio)
    }
    audio.srcObject = remote
    audio.muted = this.silenced.has(id)
    keepPlaying(audio)
  }

  private stopMic() {
    this.stream?.getTracks().forEach((track) => track.stop())
    this.stream = null
    setMicLive(false)
    for (const id of [...this.calls.keys()]) this.endCall(id)
    for (const audio of this.speakers.values()) stopPlaying(audio)
    this.speakers.clear()
  }
}

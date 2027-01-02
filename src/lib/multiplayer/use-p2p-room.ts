import { useCallback, useEffect, useRef, useState } from "react"
import { hostPeerId, PeerMesh } from "./peer-room"
import type { PeerInfo } from "./p2p"

export interface UseP2PRoomOptions {
  room?: string
  name?: string
  host?: boolean
}

export interface P2PRoomHandle {
  selfId: string
  room: string
  peers: PeerInfo[]
  joined: boolean
  /** All the places were taken before this player came. */
  full: boolean
  mic: boolean
  setMic: (on: boolean) => void
  muted: string[]
  toggleMute: (id: string) => void
  /** Blocked on this phone, in this room: not heard, and their name and reactions stay hidden. */
  blocked: string[]
  toggleBlock: (id: string) => void
  /** Host only: takes a player out of the room. */
  remove: (id: string) => void
  /** The host took this phone out of the room. */
  out: boolean
  setSeat: (seat: string) => void
  broadcast: (data: unknown) => void
  send: (data: unknown, peerId?: string) => void
  onMessage: (fn: (from: string, data: unknown, channel: "state" | "reliable") => void) => () => void
}

function guestId() {
  if (typeof localStorage === "undefined") return "sg-pending"
  const existing = localStorage.getItem("saap-self") || sessionStorage.getItem("saap-self")
  if (existing && /^sg[a-z0-9]+$/.test(existing)) {
    localStorage.setItem("saap-self", existing)
    return existing
  }
  const id = `sg${Math.random().toString(36).slice(2, 10)}`
  localStorage.setItem("saap-self", id)
  return id
}

export function useP2PRoom(options: UseP2PRoomOptions = {}): P2PRoomHandle {
  const host = options.host ?? false
  const room = options.room ?? "room"
  const name = options.name ?? "Player"
  const [selfId] = useState(() => (host ? hostPeerId(room) : guestId()))
  const [peers, setPeers] = useState<PeerInfo[]>([])
  const [joined, setJoined] = useState(false)
  const [full, setFull] = useState(false)
  const [mic, setMicState] = useState(false)
  const [muted, setMuted] = useState<string[]>([])
  const [blocked, setBlocked] = useState<string[]>([])
  const [out, setOut] = useState(false)
  const meshRef = useRef<PeerMesh | null>(null)
  const listeners = useRef(new Set<(from: string, data: unknown, channel: "state" | "reliable") => void>())

  useEffect(() => {
    const mesh = new PeerMesh({
      code: room,
      name,
      host,
      selfId,
      onPeersChanged: setPeers,
      onFull: setFull,
      onJoined: () => setJoined(true),
      onMic: setMicState,
      onOut: () => setOut(true),
      onMessage: (from, data) => {
        for (const fn of listeners.current) fn(from, data, "reliable")
      },
    })
    meshRef.current = mesh
    void mesh.join()
    return () => {
      meshRef.current = null
      mesh.leave()
    }
  }, [room, selfId, name, host])

  const broadcast = useCallback((data: unknown) => meshRef.current?.broadcast(data), [])
  const send = useCallback((data: unknown, peerId?: string) => meshRef.current?.send(data, peerId), [])
  const setMic = useCallback((on: boolean) => {
    void meshRef.current?.setMic(on)
  }, [])
  const toggleMute = useCallback((id: string) => {
    setMuted((list) => {
      const on = !list.includes(id)
      meshRef.current?.setMuted(id, on)
      return on ? [...list, id] : list.filter((item) => item !== id)
    })
  }, [])
  const toggleBlock = useCallback((id: string) => {
    setBlocked((list) => {
      const on = !list.includes(id)
      meshRef.current?.setMuted(id, on)
      return on ? [...list, id] : list.filter((item) => item !== id)
    })
    setMuted((list) => list.filter((item) => item !== id))
  }, [])
  const remove = useCallback((id: string) => meshRef.current?.remove(id), [])
  const setSeat = useCallback((seat: string) => meshRef.current?.setSeat(seat), [])
  const onMessage = useCallback((fn: (from: string, data: unknown, channel: "state" | "reliable") => void) => {
    listeners.current.add(fn)
    return () => {
      listeners.current.delete(fn)
    }
  }, [])

  return { selfId, room, peers, joined, full, mic, setMic, muted, toggleMute, blocked, toggleBlock, remove, out, setSeat, broadcast, send, onMessage }
}

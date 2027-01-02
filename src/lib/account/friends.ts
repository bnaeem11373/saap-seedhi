import { earned } from "../../game/pieces.ts"
import { useCallback, useEffect, useState } from "react"
import { SEATS, type Seat } from "../../game/rules.ts"
import { cleanWords } from "../../game/words.ts"
import { getClient } from "./client"

export type Friend = {
  handle: string
  name: string
  seat: Seat
  piece: string
  games: number
  wins: number
  state: "friend" | "asked_me" | "waiting"
  /** Online games you were both in, and how many each of you won. */
  together: number
  myWins: number
  theirWins: number
}

export type Blocked = { handle: string; name: string }

export type Friends = {
  /** Null until the list has loaded. */
  list: Friend[] | null
  failed: boolean
  refresh: () => Promise<void>
  /** Sends a request, or accepts theirs. Throws an Error whose message can be shown. */
  add: (handle: string) => Promise<Friend["state"]>
  /** Removes a friend, turns down their request or cancels yours. */
  remove: (handle: string) => Promise<void>
  blocked: Blocked[]
  /** Ends the friendship too. Neither can add the other until it is undone. */
  block: (handle: string) => Promise<void>
  unblock: (handle: string) => Promise<void>
}

const OFFLINE = "Couldn't reach your friends list. Check your connection and try again."

function readFriend(row: Record<string, unknown>): Friend {
  return {
    handle: String(row.handle ?? ""),
    name: cleanWords(String(row.name ?? "")),
    seat: SEATS.find((seat) => seat === row.seat) ?? "gold",
    piece: earned(row.piece, Number(row.wins) || 0),
    games: Number(row.games) || 0,
    wins: Number(row.wins) || 0,
    state: row.state === "friend" || row.state === "asked_me" ? row.state : "waiting",
    together: Number(row.together) || 0,
    myWins: Number(row.my_wins) || 0,
    theirWins: Number(row.their_wins) || 0,
  }
}

export function useFriends(signedIn: boolean): Friends {
  const [list, setList] = useState<Friend[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [blocked, setBlocked] = useState<Blocked[]>([])

  const call = useCallback(async (name: string, args?: Record<string, unknown>) => {
    const sb = await getClient()
    const { data, error } = await sb.rpc(name, args)
    // P0001 is a message our own database functions wrote for the player.
    if (error) throw new Error(error.code === "P0001" ? error.message : OFFLINE)
    return data as unknown
  }, [])

  const refresh = useCallback(async () => {
    try {
      const [rows, shut] = (await Promise.all([call("saap_friend_list"), call("saap_blocked")])) as Record<string, unknown>[][]
      setList(rows!.map(readFriend))
      setBlocked(shut!.map((row) => ({ handle: String(row.handle), name: cleanWords(String(row.name)) })))
      setFailed(false)
    } catch {
      setFailed(true)
    }
  }, [call])

  useEffect(() => {
    if (!signedIn) {
      setList(null)
      setBlocked([])
      return
    }
    void refresh()
    const onShow = () => {
      if (document.visibilityState === "visible") void refresh()
    }
    document.addEventListener("visibilitychange", onShow)
    return () => document.removeEventListener("visibilitychange", onShow)
  }, [signedIn, refresh])

  const add = useCallback(
    async (handle: string) => {
      const state = (await call("saap_add_friend", { friend_handle: handle })) as Friend["state"]
      await refresh()
      return state
    },
    [call, refresh],
  )

  const remove = useCallback(
    async (handle: string) => {
      await call("saap_remove_friend", { friend_handle: handle })
      await refresh()
    },
    [call, refresh],
  )

  const block = useCallback(
    async (handle: string) => {
      await call("saap_block", { friend_handle: handle })
      await refresh()
    },
    [call, refresh],
  )

  const unblock = useCallback(
    async (handle: string) => {
      await call("saap_unblock", { friend_handle: handle })
      await refresh()
    },
    [call, refresh],
  )

  return { list, failed, refresh, add, remove, blocked, block, unblock }
}

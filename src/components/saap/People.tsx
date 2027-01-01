import { useEffect, useState, type FormEvent } from "react"
import { ChevronLeft, ChevronRight, Share2, Users, X } from "lucide-react"
import type { Seat } from "@/game/rules"
import type { Friend, Friends } from "@/lib/account/friends"
import { cleanHandle, cleanName, isHandle, type Profile } from "@/lib/account/profile"
import type { Account } from "@/lib/account/use-account"
import { returnAddress } from "@/lib/account/client"
import { NameFields } from "./Account"
import { SureButton } from "./Leave"
import { Sheet } from "./LookPicker"
import { Token } from "./Setup"

export type PeopleTab = "profile" | "friends"

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again."
}

/** The full page a signed-in player gets: their profile, and their friends. */
export function People({
  account,
  profile,
  friends,
  tab,
  onTab,
  onBack,
}: {
  account: Account
  profile: Profile
  friends: Friends
  tab: PeopleTab
  onTab: (tab: PeopleTab) => void
  onBack: () => void
}) {
  const requests = friends.list?.filter((friend) => friend.state === "asked_me").length ?? 0
  const { refresh } = friends
  useEffect(() => {
    if (tab === "friends") void refresh()
  }, [tab, refresh])
  return (
    <div className="screen screen-plain">
      <div className="screen-head">
        <button type="button" className="icon-btn" aria-label="Back" onClick={onBack}>
          <ChevronLeft size={20} />
        </button>
        <div className="tabs" role="tablist">
          <button type="button" role="tab" aria-selected={tab === "profile"} onClick={() => onTab("profile")}>
            My profile
          </button>
          <button type="button" role="tab" aria-selected={tab === "friends"} onClick={() => onTab("friends")}>
            Friends
            {requests ? (
              <span className="count" aria-label={`${requests} new`}>
                {requests}
              </span>
            ) : null}
          </button>
        </div>
      </div>
      {tab === "profile" ? (
        <MyProfile account={account} profile={profile} />
      ) : (
        <FriendsTab friends={friends} profile={profile} onPickUsername={() => onTab("profile")} />
      )}
    </div>
  )
}

function rate(player: { games: number; wins: number }) {
  return player.games ? `${Math.round((player.wins / player.games) * 100)}%` : "–"
}

function Stats({ player }: { player: { games: number; wins: number } }) {
  const items = [
    ["Games", player.games],
    ["Wins", player.wins],
    ["Win rate", rate(player)],
  ]
  return (
    <dl className="stats">
      {items.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="display">{value}</dd>
        </div>
      ))}
    </dl>
  )
}

function MyProfile({ account, profile }: { account: Account; profile: Profile }) {
  const [editing, setEditing] = useState(profile.handle === null)
  return (
    <div className="screen-body">
      <div className="flex items-center gap-4">
        <Token player={profile} large />
        <div className="min-w-0">
          <h1 className="text-[2rem] break-words">{profile.name}</h1>
          {profile.handle ? <p className="text-muted">@{profile.handle}</p> : null}
        </div>
      </div>
      <Stats player={profile} />
      {editing ? (
        <EditProfile account={account} profile={profile} onDone={() => setEditing(false)} />
      ) : (
        <button type="button" className="btn btn-soft" onClick={() => setEditing(true)}>
          Edit profile
        </button>
      )}
      {account.error ? (
        <p role="alert" className="text-danger">
          {account.error}
        </p>
      ) : null}
      <div className="mt-auto flex flex-col items-center pt-4">
        <p className="max-w-full break-words text-center text-sm text-muted">Signed in as {account.email}</p>
        <button type="button" className="text-btn font-semibold" onClick={() => void account.signOut()}>
          Sign out
        </button>
        <SureButton className="text-btn text-danger" onYes={() => void account.remove()}>
          Delete my Saap Seedhi account
        </SureButton>
      </div>
    </div>
  )
}

function EditProfile({ account, profile, onDone }: { account: Account; profile: Profile; onDone: () => void }) {
  const [name, setName] = useState(profile.name)
  const [handle, setHandle] = useState(profile.handle ?? cleanHandle(profile.name))
  const [seat, setSeat] = useState<Seat>(profile.seat)
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setBusy(true)
        const saved = await account.save({ name, handle, seat })
        setBusy(false)
        if (saved) onDone()
      }}
    >
      {profile.handle === null ? <p>Pick a username so friends can find you.</p> : null}
      <NameFields name={name} handle={handle} seat={seat} onName={setName} onHandle={setHandle} onSeat={setSeat} />
      <div className={profile.handle === null ? undefined : "grid grid-cols-2 gap-2.5"}>
        {profile.handle === null ? null : (
          <button type="button" className="btn btn-soft" disabled={busy} onClick={onDone}>
            Cancel
          </button>
        )}
        <button type="submit" className="btn" disabled={busy || !cleanName(name) || !isHandle(handle)}>
          Save
        </button>
      </div>
    </form>
  )
}

function FriendsTab({ friends, profile, onPickUsername }: { friends: Friends; profile: Profile; onPickUsername: () => void }) {
  const [typed, setTyped] = useState("")
  const [busy, setBusy] = useState(false)
  const [note, setNote] = useState<{ ok: boolean; text: string } | null>(null)
  const [openHandle, setOpenHandle] = useState<string | null>(null)

  if (profile.handle === null) {
    return (
      <div className="screen-body">
        <h1 className="text-[2.1rem]">Add your friends</h1>
        <p className="text-muted">You need a username first, so friends can find you too.</p>
        <button type="button" className="btn" onClick={onPickUsername}>
          Pick a username
        </button>
      </div>
    )
  }

  const run = async (work: () => Promise<string | null>) => {
    setBusy(true)
    setNote(null)
    try {
      const text = await work()
      setNote(text ? { ok: true, text } : null)
    } catch (error) {
      setNote({ ok: false, text: messageOf(error) })
    }
    setBusy(false)
  }
  const add = (handle: string) =>
    run(async () => {
      const state = await friends.add(handle)
      setTyped("")
      return state === "friend" ? `You and @${handle} are friends now.` : `Request sent to @${handle}.`
    })
  const remove = (handle: string) =>
    run(async () => {
      await friends.remove(handle)
      setOpenHandle(null)
      return null
    })
  const submit = (event: FormEvent) => {
    event.preventDefault()
    if (isHandle(typed)) void add(typed)
  }

  const list = friends.list ?? []
  const asked = list.filter((friend) => friend.state === "asked_me")
  const waiting = list.filter((friend) => friend.state === "waiting")
  const mates = list.filter((friend) => friend.state === "friend")
  const me = { ...profile, handle: profile.handle, me: true }
  const board = [me, ...mates.map((friend) => ({ ...friend, me: false }))].sort(
    (a, b) => b.wins - a.wins || a.games - b.games || a.name.localeCompare(b.name),
  )
  const open = mates.find((friend) => friend.handle === openHandle)

  return (
    <div className="screen-body">
      <form className="flex flex-col gap-1.5" onSubmit={submit}>
        <label htmlFor="friend-handle" className="display text-[1.6rem]">
          Add a friend
        </label>
        <div className="flex gap-2.5">
          <input
            id="friend-handle"
            className="field min-w-0 flex-1"
            value={typed}
            placeholder="Their username"
            autoComplete="off"
            autoCapitalize="none"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="send"
            onChange={(event) => {
              setTyped(cleanHandle(event.target.value))
              setNote(null)
            }}
          />
          <button type="submit" className="btn px-7" disabled={busy || !isHandle(typed)}>
            Add
          </button>
        </div>
        {note ? (
          <p role={note.ok ? "status" : "alert"} className={note.ok ? "" : "text-danger"}>
            {note.text}
          </p>
        ) : null}
      </form>

      {asked.length ? (
        <ul className="card" aria-label="Friend requests">
          {asked.map((friend) => (
            <li key={friend.handle} className="person">
              <Token player={friend} />
              <Who friend={friend} note="Added you" />
              <button type="button" className="pill-btn accept" disabled={busy} aria-label={`Accept ${friend.name}`} onClick={() => void add(friend.handle)}>
                Accept
              </button>
              <button type="button" className="row-x" disabled={busy} aria-label={`Turn down ${friend.name}`} onClick={() => void remove(friend.handle)}>
                <X size={17} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <div className="flex flex-col gap-2">
        <h2 className="text-[1.6rem]">Most wins</h2>
        {friends.list === null ? (
          friends.failed ? (
            <button type="button" className="btn btn-soft" onClick={() => void friends.refresh()}>
              Couldn’t load friends. Try again
            </button>
          ) : (
            <p className="text-muted">Loading…</p>
          )
        ) : (
          <ol className="card">
            {board.map((player, index) => {
              const row = (
                <>
                  <span className="rank display">{index + 1}</span>
                  <Token player={player} />
                  <Who friend={player} note={player.me ? "You" : undefined} />
                  <span className="text-right">
                    <span className="display block text-xl">{player.wins}</span>
                    <span className="block text-sm text-muted">{player.wins === 1 ? "win" : "wins"}</span>
                  </span>
                </>
              )
              return (
                <li key={player.handle}>
                  {player.me ? (
                    <div className="person">{row}</div>
                  ) : (
                    <button type="button" className="person" onClick={() => setOpenHandle(player.handle)}>
                      {row}
                    </button>
                  )}
                </li>
              )
            })}
          </ol>
        )}
      </div>

      {waiting.length ? (
        <ul className="card" aria-label="Requests you sent">
          {waiting.map((friend) => (
            <li key={friend.handle} className="person">
              <Token player={friend} />
              <Who friend={friend} note="Not answered yet" />
              <button type="button" className="row-x" disabled={busy} aria-label={`Cancel request to ${friend.name}`} onClick={() => void remove(friend.handle)}>
                <X size={17} />
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      <ShareMine handle={profile.handle} />

      {open ? (
        <Sheet title={open.name} onClose={() => setOpenHandle(null)}>
          <p className="-mt-3 text-muted">@{open.handle}</p>
          <Stats player={open} />
          <SureButton className="text-btn justify-center text-danger" onYes={() => void remove(open.handle)}>
            Remove friend
          </SureButton>
        </Sheet>
      ) : null}
    </div>
  )
}

function Who({ friend, note }: { friend: { name: string; handle: string }; note?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block truncate font-semibold">{friend.name}</span>
      <span className="block truncate text-sm text-muted">{note ?? `@${friend.handle}`}</span>
    </span>
  )
}

function ShareMine({ handle }: { handle: string }) {
  const [copied, setCopied] = useState(false)
  const share = async () => {
    const text = `Add me on Saap Seedhi. My username is ${handle}.`
    const url = returnAddress()
    try {
      if (navigator.share) {
        await navigator.share({ text, url })
      } else {
        await navigator.clipboard.writeText(`${text} ${url}`)
        setCopied(true)
      }
    } catch {
      /* closed the share sheet */
    }
  }
  return (
    <button type="button" className="text-btn self-center" onClick={() => void share()}>
      <Share2 size={18} />
      {copied ? "Copied" : `Share my username, @${handle}`}
    </button>
  )
}

/** The line on the start screen that opens friends. */
export function FriendsRow({ friends, onOpen }: { friends: Friends; onOpen: () => void }) {
  const requests = friends.list?.filter((friend) => friend.state === "asked_me").length ?? 0
  return (
    <button type="button" className="row-item" onClick={onOpen}>
      <Users size={20} className="friends-icon" />
      <span className="flex-1 font-semibold">Friends</span>
      {requests ? <span className="count">{requests === 1 ? "1 request" : `${requests} requests`}</span> : null}
      <ChevronRight size={18} className="text-muted" />
    </button>
  )
}

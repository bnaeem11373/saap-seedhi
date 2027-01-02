import { useEffect, useState, type FormEvent } from "react"
import { House, UserRound, Users, X } from "lucide-react"
import type { Friend, Friends } from "@/lib/account/friends"
import { cleanHandle, cleanName, isHandle, rankOf, type Profile } from "@/lib/account/profile"
import type { Account } from "@/lib/account/use-account"
import { returnAddress } from "@/lib/account/client"
import { NameFields, NoAccount, type AccountSettings } from "./Account"
import { SureButton } from "./Leave"
import { LegalLinks, ReportForm } from "./Safety"
import { Sheet } from "./LookPicker"
import { Token } from "./Coin"
import { ShareButton } from "./ShareButton"

export type Page = "home" | "friends" | "profile"

const PAGES = [
  { id: "home", label: "Home", Icon: House },
  { id: "friends", label: "Friends", Icon: Users },
  { id: "profile", label: "My profile", Icon: UserRound },
] as const

/** The bar at the bottom of the start screen, Friends and My profile. */
export function NavBar({ page, friends, onPage }: { page: Page; friends: Friends; onPage: (page: Page) => void }) {
  const requests = friends.list?.filter((friend) => friend.state === "asked_me").length ?? 0
  return (
    <nav className="nav" aria-label="Pages">
      {PAGES.map(({ id, label, Icon }) => (
        <button
          key={id}
          type="button"
          aria-label={id === "friends" && requests ? `Friends, ${requests === 1 ? "1 request" : `${requests} requests`}` : label}
          aria-current={id === page ? "page" : undefined}
          onClick={() => onPage(id)}
        >
          <span className="nav-icon">
            <Icon size={22} />
            {id === "friends" && requests ? <span className="count">{requests}</span> : null}
          </span>
          {label}
        </button>
      ))}
    </nav>
  )
}

function messageOf(error: unknown) {
  return error instanceof Error ? error.message : "Something went wrong. Please try again."
}

/** The Friends and My profile pages. */
export function People({
  account,
  friends,
  settings,
  page,
  onPage,
}: {
  account: Account
  friends: Friends
  settings: AccountSettings
  page: "friends" | "profile"
  onPage: (page: Page) => void
}) {
  const { profile } = account
  const { refresh } = friends
  const signedIn = profile !== null
  useEffect(() => {
    if (page === "friends" && signedIn) void refresh()
  }, [page, signedIn, refresh])
  return (
    <div className="screen screen-plain">
      {profile === null ? (
        <NoAccount account={account} settings={settings} friends={page === "friends"} />
      ) : page === "profile" ? (
        <MyProfile account={account} profile={profile} />
      ) : (
        <FriendsTab friends={friends} profile={profile} onPickUsername={() => onPage("profile")} />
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
        <LegalLinks />
      </div>
    </div>
  )
}

function EditProfile({ account, profile, onDone }: { account: Account; profile: Profile; onDone: () => void }) {
  const [name, setName] = useState(profile.name)
  const [handle, setHandle] = useState(profile.handle ?? cleanHandle(profile.name))
  const [dress, setDress] = useState({ seat: profile.seat, piece: profile.piece })
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setBusy(true)
        const saved = await account.save({ name, handle, ...dress })
        setBusy(false)
        if (saved) onDone()
      }}
    >
      {profile.handle === null ? <p>Pick a username so friends can find you.</p> : null}
      <NameFields name={name} handle={handle} dress={dress} wins={profile.wins} onName={setName} onHandle={setHandle} onDress={(change) => setDress({ ...dress, ...change })} />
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
        <h1 className="text-[2.35rem]">Add your friends</h1>
        <p className="text-muted">You need a username first, so friends can find you too.</p>
        <button type="button" className="btn" onClick={onPickUsername}>
          Pick a username
        </button>
      </div>
    )
  }

  // A game may have ended since the list was loaded.
  useEffect(() => void friends.refresh(), [friends.refresh])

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
  const block = (handle: string) =>
    run(async () => {
      await friends.block(handle)
      setOpenHandle(null)
      return `@${handle} is blocked and can’t add you.`
    })
  const unblock = (handle: string) =>
    run(async () => {
      await friends.unblock(handle)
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
  const open = list.find((friend) => friend.handle === openHandle)

  return (
    <div className="screen-body">
      <h1 className="text-[2.35rem]">Friends</h1>
      <form className="flex flex-col gap-1.5" onSubmit={submit}>
        <label htmlFor="friend-handle" className="font-semibold">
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
              <button type="button" className="flex min-w-0 flex-1 items-center gap-3 text-left" aria-label={`About ${friend.name}`} onClick={() => setOpenHandle(friend.handle)}>
                <Token player={friend} />
                <Who friend={friend} note="Added you" />
              </button>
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
            {board.map((player) => {
              const row = (
                <>
                  <span className="rank display">{rankOf(board, player.wins)}</span>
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

      {friends.blocked.length ? (
        <div className="flex flex-col gap-2">
          <h2 className="text-[1.6rem]">Blocked</h2>
          <ul className="card">
            {friends.blocked.map((player) => (
              <li key={player.handle} className="person">
                <Who friend={player} />
                <button type="button" className="pill-btn" disabled={busy} aria-label={`Unblock ${player.name}`} onClick={() => void unblock(player.handle)}>
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <ShareButton
        className="text-btn self-center"
        label={`Share my username, @${profile.handle}`}
        text={`Add me on Saap Seedhi. My username is ${profile.handle}.`}
        url={returnAddress()}
      />

      {open ? (
        <Sheet title={open.name} onClose={() => setOpenHandle(null)}>
          <p className="-mt-3 text-muted">@{open.handle}</p>
          {open.state === "friend" ? (
            <>
              <HeadToHead me={profile} friend={open} />
              <div className="flex flex-col gap-2">
                <h3 className="font-semibold">All games {open.name} has played</h3>
                <Stats player={open} />
              </div>
            </>
          ) : null}
          <ReportForm who={open} />
          <div className="flex flex-wrap justify-center gap-x-6">
            {open.state === "friend" ? (
              <SureButton className="text-btn text-danger" onYes={() => void remove(open.handle)}>
                Remove friend
              </SureButton>
            ) : null}
            <SureButton className="text-btn text-danger" onYes={() => void block(open.handle)}>
              Block
            </SureButton>
          </div>
        </Sheet>
      ) : null}
    </div>
  )
}

function HeadToHead({ me, friend }: { me: Profile; friend: Friend }) {
  const { together, myWins, theirWins } = friend
  const sides = [
    { player: me, name: "You", wins: myWins, ahead: myWins > theirWins },
    { player: friend, name: friend.name, wins: theirWins, ahead: theirWins > myWins },
  ]
  return (
    <section className="h2h" aria-label={`You ${myWins}, ${friend.name} ${theirWins}`}>
      <div className="h2h-row">
        {sides.map(({ player, name, wins, ahead }) => (
          <div key={name} className="h2h-side" data-ahead={ahead ? "true" : undefined}>
            <Token player={player} />
            <span className="h2h-wins display">{wins}</span>
            <span className="h2h-name">{name}</span>
          </div>
        ))}
        <span className="h2h-vs" aria-hidden="true">
          vs
        </span>
      </div>
      <p className="text-sm text-muted">
        {together ? `${together} online ${together === 1 ? "game" : "games"} together` : "Play online while you’re both signed in to start the score."}
      </p>
    </section>
  )
}

function Who({ friend, note }: { friend: { name: string; handle: string }; note?: string }) {
  return (
    <span className="min-w-0 flex-1">
      <span className="block font-semibold [overflow-wrap:anywhere]">{friend.name}</span>
      <span className="block truncate text-sm text-muted">{note ?? `@${friend.handle}`}</span>
    </span>
  )
}

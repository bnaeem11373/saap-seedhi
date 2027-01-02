import { useState } from "react"
import { NAME_MAX } from "@/game/names"
import { earned } from "@/game/pieces"
import type { ThemeId } from "@/game/themes"
import type { Account } from "@/lib/account/use-account"
import { cleanHandle, cleanName, isHandle } from "@/lib/account/profile"
import { rememberedDress } from "./dress"
import { rememberedName } from "./name"
import { AgreeLine } from "./Safety"
import { PieceRow, type Dress } from "./PiecePicker"

const PRIMARY = "btn"
const PLAIN = "btn btn-soft"

export type AccountSettings = { theme: ThemeId; sound: boolean; exact: boolean }

/** What My profile and Friends show until there is an account. */
export function NoAccount({ account, settings, friends }: { account: Account; settings: AccountSettings; friends: boolean }) {
  const { status, error } = account
  return (
    <div className="screen-body">
      {status === "loading" ? <p className="text-muted">Loading your account…</p> : null}
      {status === "out" ? (
        <>
          <h1 className="text-[2.35rem]">{friends ? "Add your friends" : "Save your profile"}</h1>
          <p className="text-muted">
            {friends
              ? "Sign in to add friends and see who has the most wins."
              : "Keep your name, piece, look and wins on any phone, and add friends."}{" "}
            You can still play without signing in.
          </p>
          <GoogleButton onPress={account.signIn} />
          <AgreeLine doing="signing in" />
        </>
      ) : null}
      {status === "stuck" ? (
        <>
          <h1 className="text-[2.35rem]">Account not loaded</h1>
          <button type="button" className={PRIMARY} onClick={() => void account.retry()}>
            Try again
          </button>
          <button type="button" className={PLAIN} onClick={() => void account.signOut()}>
            Sign out
          </button>
        </>
      ) : null}
      {status === "new" ? <NewAccount account={account} settings={settings} /> : null}
      {error ? (
        <p role="alert" className="text-danger">
          {error}
        </p>
      ) : null}
    </div>
  )
}

export function GoogleButton({ onPress }: { onPress: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  return (
    <button
      type="button"
      className="inline-flex h-14 w-full items-center justify-center gap-3 rounded-full border border-[#747775] bg-white text-base font-semibold text-[#1f1f1f] disabled:opacity-50"
      disabled={busy}
      onClick={async () => {
        setBusy(true)
        await onPress()
        setBusy(false)
      }}
    >
      <GoogleMark />
      Continue with Google
    </button>
  )
}

function NewAccount({ account, settings }: { account: Account; settings: AccountSettings }) {
  const [name, setName] = useState(() => {
    const saved = rememberedName()
    return saved && !/^Player \d$/.test(saved) ? saved : account.suggestedName
  })
  const [handle, setHandle] = useState(() => cleanHandle(name))
  const [dress, setDress] = useState<Dress>(() => {
    const { seat, piece } = rememberedDress()
    // A new account starts without wins, so without a rim.
    return { seat: seat ?? "gold", piece: earned(piece, 0) }
  })
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setBusy(true)
        await account.create({ ...settings, name, handle, ...dress })
        setBusy(false)
      }}
    >
      <h1 className="text-[2.1rem]">Create your Saap Seedhi account?</h1>
      <p className="text-muted">
        <span className="break-words text-fg">{account.email}</span> doesn’t have a Saap Seedhi account yet.
      </p>
      <NameFields name={name} handle={handle} dress={dress} wins={0} onName={setName} onHandle={setHandle} onDress={(change) => setDress({ ...dress, ...change })} />
      <button type="submit" className={PRIMARY} disabled={busy || !cleanName(name) || !isHandle(handle)}>
        Create account
      </button>
      <button type="button" className={PLAIN} disabled={busy} onClick={() => void account.signOut()}>
        Not now
      </button>
    </form>
  )
}

export function NameFields({
  name,
  handle,
  dress,
  wins,
  onName,
  onHandle,
  onDress,
}: {
  name: string
  handle: string
  dress: Dress
  wins: number
  onName: (name: string) => void
  onHandle: (handle: string) => void
  onDress: (change: Partial<Dress>) => void
}) {
  return (
    <>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Name</span>
        <input value={name} maxLength={NAME_MAX} className="field" onChange={(event) => onName(event.target.value)} />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Username</span>
        <input
          value={handle}
          className="field"
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          onChange={(event) => onHandle(cleanHandle(event.target.value))}
        />
        <span className="text-sm text-muted">Friends add you with this. At least 3 letters or numbers.</span>
      </label>
      <div className="card">
        <PieceRow {...dress} name={name} wins={wins} onPick={onDress} />
      </div>
    </>
  )
}

function GoogleMark() {
  return (
    <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z" />
      <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z" />
      <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z" />
    </svg>
  )
}

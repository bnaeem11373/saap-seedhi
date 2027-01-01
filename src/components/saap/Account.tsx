import { useState } from "react"
import { UserRound } from "lucide-react"
import type { Seat } from "@/game/rules"
import type { ThemeId } from "@/game/themes"
import type { Account } from "@/lib/account/use-account"
import { cleanName } from "@/lib/account/profile"
import { SureButton } from "./Leave"
import { Sheet } from "./LookPicker"
import { rememberedName } from "./name"
import { SeatDots } from "./Setup"

const PRIMARY = "btn"
const PLAIN = "btn btn-soft"

export function AccountButton({ account, onOpen }: { account: Account; onOpen: () => void }) {
  const { status, profile } = account
  const label =
    status === "ready" && profile ? profile.name : status === "new" ? "Finish sign-up" : status === "loading" ? "Loading…" : status === "stuck" ? "Try again" : "Sign in"
  return (
    <button
      type="button"
      className="pill-btn max-w-[10rem]"
      aria-label={status === "ready" ? `Your account, ${label}` : label}
      onClick={onOpen}
    >
      {status === "ready" && profile ? (
        <span className="size-4 shrink-0 rounded-full" style={{ background: `var(--color-seat-${profile.seat})` }} />
      ) : (
        <UserRound size={16} className="shrink-0" />
      )}
      <span className="truncate">{label}</span>
    </button>
  )
}

export function AccountSheet({
  account,
  settings,
  onClose,
}: {
  account: Account
  settings: { theme: ThemeId; sound: boolean; exact: boolean }
  onClose: () => void
}) {
  const { status, profile, error } = account

  const title =
    status === "out" ? "Save your profile" : status === "loading" ? "Loading your account…" : status === "stuck" ? "Account not loaded" : status === "new" ? "Create your Saap Seedhi account?" : "Your account"

  return (
    <Sheet title={title} onClose={onClose}>
        {status === "out" ? <SignedOut account={account} /> : null}
        {status === "stuck" ? (
          <>
            <button type="button" className={PRIMARY} onClick={() => void account.retry()}>
              Try again
            </button>
            <button type="button" className={PLAIN} onClick={() => void account.signOut()}>
              Sign out
            </button>
          </>
        ) : null}
        {status === "new" ? <NewAccount account={account} settings={settings} /> : null}
        {status === "ready" && profile ? <Ready key={`${profile.name}:${profile.seat}`} account={account} /> : null}
        {error ? (
          <p role="alert" className="text-sm text-danger">
            {error}
          </p>
        ) : null}
    </Sheet>
  )
}

function SignedOut({ account }: { account: Account }) {
  const [busy, setBusy] = useState(false)
  return (
    <>
      <p className="text-sm text-muted">Keep your name, color, look and wins on any phone. You can still play without signing in.</p>
      <button
        type="button"
        className="inline-flex h-14 w-full items-center justify-center gap-3 rounded-full border border-[#747775] bg-white text-base font-semibold text-[#1f1f1f] disabled:opacity-50"
        disabled={busy}
        onClick={async () => {
          setBusy(true)
          await account.signIn()
          setBusy(false)
        }}
      >
        <GoogleMark />
        Continue with Google
      </button>
    </>
  )
}

function NewAccount({ account, settings }: { account: Account; settings: { theme: ThemeId; sound: boolean; exact: boolean } }) {
  const [name, setName] = useState(() => {
    const saved = rememberedName()
    return saved && !/^Player \d$/.test(saved) ? saved : account.suggestedName
  })
  const [seat, setSeat] = useState<Seat>("gold")
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setBusy(true)
        await account.create({ ...settings, name, seat })
        setBusy(false)
      }}
    >
      <p className="text-sm text-muted">
        <span className="break-words text-fg">{account.email}</span> doesn’t have a Saap Seedhi account yet.
      </p>
      <NameAndColor name={name} seat={seat} onName={setName} onSeat={setSeat} />
      <button type="submit" className={PRIMARY} disabled={busy || !cleanName(name)}>
        Create account
      </button>
      <button type="button" className={PLAIN} disabled={busy} onClick={() => void account.signOut()}>
        Not now
      </button>
    </form>
  )
}

function Ready({ account }: { account: Account }) {
  const profile = account.profile!
  const [name, setName] = useState(profile.name)
  const [seat, setSeat] = useState<Seat>(profile.seat)
  const [busy, setBusy] = useState(false)
  const changed = cleanName(name) !== profile.name || seat !== profile.seat
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={async (event) => {
        event.preventDefault()
        setBusy(true)
        await account.save({ name, seat })
        setBusy(false)
      }}
    >
      <p className="-mt-3 break-words text-muted">{account.email}</p>
      <dl className="grid grid-cols-3 gap-2 text-center">
        <Stat label="Games" value={String(profile.games)} />
        <Stat label="Wins" value={String(profile.wins)} />
        <Stat label="Win rate" value={profile.games ? `${Math.round((profile.wins / profile.games) * 100)}%` : "–"} />
      </dl>
      <NameAndColor name={name} seat={seat} onName={setName} onSeat={setSeat} />
      <button type="submit" className={PRIMARY} disabled={busy || !changed || !cleanName(name)}>
        Save
      </button>
      <button type="button" className={PLAIN} disabled={busy} onClick={() => void account.signOut()}>
        Sign out
      </button>
      <SureButton className="text-btn w-full justify-center text-danger" onYes={() => void account.remove()}>
        Delete my Saap Seedhi account
      </SureButton>
    </form>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col-reverse rounded-2xl bg-bg py-2">
      <dt className="text-xs text-muted">{label}</dt>
      <dd className="text-xl font-bold tabular-nums">{value}</dd>
    </div>
  )
}

function NameAndColor({
  name,
  seat,
  onName,
  onSeat,
}: {
  name: string
  seat: Seat
  onName: (name: string) => void
  onSeat: (seat: Seat) => void
}) {
  return (
    <>
      <input
        value={name}
        maxLength={16}
        placeholder="Your name"
        aria-label="Your account name"
        className="field"
        onChange={(event) => onName(event.target.value)}
      />
      <SeatDots value={seat} onPick={onSeat} />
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

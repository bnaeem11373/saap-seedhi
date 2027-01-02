import { useState, type ReactNode } from "react"
import { Flag, UserX, Volume2, VolumeX } from "lucide-react"
import { cleanWords } from "@/game/words"
import { REASONS, sendReport, type Reason, type Reported } from "@/lib/report"
import { SureButton } from "./Leave"
import { Sheet } from "./LookPicker"

const page = (name: string) => `${import.meta.env.BASE_URL}${name}.html`

function PageLink({ to, children }: { to: string; children: ReactNode }) {
  return (
    <a className="underline" href={page(to)} target="_blank" rel="noopener">
      {children}
    </a>
  )
}

/** Shown wherever someone is about to sign in or meet other players. */
export function AgreeLine({ doing }: { doing: string }) {
  return (
    <p className="text-center text-sm text-muted">
      By {doing} you agree to the <PageLink to="terms">terms</PageLink> and <PageLink to="privacy">privacy policy</PageLink>. You must be 13 or older.
    </p>
  )
}

export function LegalLinks() {
  return (
    <p className="flex flex-wrap justify-center gap-x-5 gap-y-2 text-sm text-muted">
      <PageLink to="privacy">Privacy</PageLink>
      <PageLink to="terms">Terms</PageLink>
      <PageLink to="support">Help and contact</PageLink>
    </p>
  )
}

/** A button that opens the report form in its place. */
export function ReportForm({ who }: { who: Reported }) {
  const [step, setStep] = useState<"closed" | "open" | "busy" | "failed" | "sent">("closed")
  const [reason, setReason] = useState<Reason>("abuse")
  const [more, setMore] = useState("")
  if (step === "sent") return <p role="status">Thanks. We got your report and will look at it.</p>
  if (step === "closed") {
    return (
      <button type="button" className="btn btn-soft gap-2.5" onClick={() => setStep("open")}>
        <Flag size={18} />
        Report
      </button>
    )
  }
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={async (event) => {
        event.preventDefault()
        setStep("busy")
        setStep((await sendReport(who, reason, more)) ? "sent" : "failed")
      }}
    >
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">What happened?</span>
        <select className="field" value={reason} onChange={(event) => setReason(event.target.value as Reason)}>
          {Object.entries(REASONS).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="font-semibold">Details, if you like</span>
        <input className="field" value={more} maxLength={500} onChange={(event) => setMore(event.target.value)} />
      </label>
      <p className="text-sm text-muted">We get their name and what you write here. If someone is in danger, call your local emergency number.</p>
      {step === "failed" ? (
        <p role="alert" className="text-danger">
          The report wasn’t sent. Check your connection and try again.
        </p>
      ) : null}
      <button type="submit" className="btn" disabled={step === "busy"}>
        Send report
      </button>
    </form>
  )
}

/** What you can do about another player in an online room. */
export function PlayerSheet({
  name,
  room,
  muted,
  blocked,
  onMute,
  onBlock,
  onRemove,
  onClose,
}: {
  /** As they typed it, so that a report shows the real thing. */
  name: string
  room: string
  muted: boolean
  blocked: boolean
  onMute: () => void
  onBlock: () => void
  /** Only the host can take someone out of the room. */
  onRemove?: () => void
  onClose: () => void
}) {
  return (
    <Sheet title={blocked ? "Blocked player" : cleanWords(name)} onClose={onClose}>
      {blocked ? null : (
        <button type="button" className="btn btn-soft gap-2.5" aria-pressed={muted} onClick={onMute}>
          {muted ? <Volume2 size={18} /> : <VolumeX size={18} />}
          {muted ? "Hear them again" : "Mute their voice"}
        </button>
      )}
      <ReportForm who={{ name, room }} />
      <button type="button" className="btn btn-soft gap-2.5" onClick={onBlock}>
        <UserX size={18} />
        {blocked ? "Unblock" : "Block"}
      </button>
      <p className="-mt-1 text-sm text-muted">{blocked ? "Their voice, name and reactions are hidden on your phone." : "Blocking hides their voice, name and reactions on your phone in this room."}</p>
      {onRemove ? (
        <SureButton className="text-btn justify-center text-danger" onYes={onRemove}>
          Remove from the room
        </SureButton>
      ) : null}
    </Sheet>
  )
}

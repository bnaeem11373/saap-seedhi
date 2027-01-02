import type { GameMode } from "@/game/machine"
import { CardFace, CardGuide } from "./PowerCards"

const MODES: { id: GameMode; name: string; note: string }[] = [
  { id: "classic", name: "Classic", note: "The board you know" },
  { id: "reloaded", name: "Reloaded", note: "New board every game, and power cards" },
]

/** Without onChange it only shows what the host picked. */
export function ModePicker({ value, onChange }: { value: GameMode; onChange?: (mode: GameMode) => void }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="mode-tiles" role="group" aria-label="Kind of game">
        {MODES.map((item) => (
          <button key={item.id} type="button" className="mode-tile" aria-pressed={item.id === value} disabled={!onChange && item.id !== value} onClick={() => onChange?.(item.id)}>
            <ModeArt mode={item.id} />
            <strong>{item.name}</strong>
            <span>{item.note}</span>
          </button>
        ))}
      </div>
      {value === "reloaded" ? <CardGuide /> : null}
    </div>
  )
}

function ModeArt({ mode }: { mode: GameMode }) {
  return (
    <span className="mode-art" aria-hidden="true">
      <svg viewBox="0 0 150 56" preserveAspectRatio="xMidYMid slice">
        <path d="M0 0h28v28H0zM56 0h28v28H56zM112 0h28v28h-28zM28 28h28v28H28zM84 28h28v28H84zM140 28h28v28h-28z" fill="var(--b2)" />
        {mode === "classic" ? (
          <>
            <path d="M108 54 130 4M122 60 144 10M113 43l14 6M119 30l14 6M125 17l14 6" stroke="var(--rail)" strokeWidth="4" strokeLinecap="round" fill="none" />
            <path d="M20 14C54-4 52 52 92 36" stroke="var(--snake-a)" strokeWidth="11" strokeLinecap="round" fill="none" />
            <ellipse cx="20" cy="15" rx="11" ry="8.500" fill="var(--snake-a)" />
            <circle cx="17" cy="12" r="1.900" fill="var(--snake-eye)" />
          </>
        ) : (
          <path d="M126 8 131 21 145 22 134 31 138 45 126 37 114 45 118 31 107 22 121 21z" fill="var(--star)" stroke="var(--star-edge)" strokeWidth="2" strokeLinejoin="round" />
        )}
      </svg>
      {mode === "reloaded" ? (
        <span className="mode-cards">
          <CardFace card="charm" />
          <CardFace card="swap" />
          <CardFace card="twice" />
        </span>
      ) : null}
    </span>
  )
}

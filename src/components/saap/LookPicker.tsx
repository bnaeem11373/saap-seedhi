import { useEffect, useState, type ReactNode } from "react"
import { ChevronRight, X } from "lucide-react"
import { buzzKind, buzzOn, setBuzz } from "@/game/buzz"
import { LOOKS, isNight, splitTheme, type Look, type Mode, type ThemeId } from "@/game/themes"
import { CastleTile } from "./Castle"
import { CatFace } from "./Cats"
import { fur, plume, trackFrom } from "./fur"
import { useLook } from "./look"

export function Switch({ label, note, on, disabled, onChange }: { label: string; note?: string; on: boolean; disabled?: boolean; onChange: (on: boolean) => void }) {
  return (
    <label className="row-item">
      <span className="min-w-0 flex-1">
        <span className="block font-semibold">{label}</span>
        {note ? <span className="block text-sm text-muted">{note}</span> : null}
      </span>
      <input type="checkbox" role="switch" className="switch" checked={on} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
    </label>
  )
}

/** Without onClose it stays until one of its own buttons is used. */
export function Sheet({ title, onClose, children }: { title: string; onClose?: () => void; children: ReactNode }) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose?.()
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [onClose])
  return (
    <div className="sheet-back" onClick={onClose}>
      <div role="dialog" aria-modal="true" aria-label={title} className="sheet" onClick={(event) => event.stopPropagation()}>
        <div className="flex items-center justify-between gap-3">
          <h2 className="min-w-0 text-2xl [overflow-wrap:anywhere]">{title}</h2>
          {onClose ? (
            <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
              <X size={18} />
            </button>
          ) : null}
        </div>
        <div className="sheet-body">{children}</div>
      </div>
    </div>
  )
}

const TILE_CAT = fur(trackFrom("M18 18C50-2 50 50 74 38", true), { half: 6.5, tuft: 3.5, step: 9 })
const TILE_TAIL = fur(trackFrom("M74 38C84 36 92 30 93 17", true), { half: plume(6.5), tuft: 3.5, step: 8 })

type PickerProps = { value: ThemeId; onChange: (id: ThemeId) => void }

function BuzzSwitch() {
  const [on, setOn] = useState(buzzOn)
  return (
    <Switch
      label="Vibration"
      note={buzzKind === "switch" ? "A tap when you roll" : "Feel the die and your piece on your turn"}
      on={on}
      onChange={(next) => {
        setBuzz(next)
        setOn(next)
      }}
    />
  )
}

export function LookSheet({ value, onChange, onClose, children, foot }: PickerProps & { onClose: () => void; children?: ReactNode; foot?: ReactNode }) {
  const { look, mode } = useLook(value)
  const auto = splitTheme(value).mode === "auto"
  const pick = (nextLook: Look, nextMode: Mode) => onChange(`${nextLook}-${auto && nextMode === mode && !isNight(nextLook) ? "auto" : nextMode}` as ThemeId)
  return (
    <Sheet title="Pick a look" onClose={onClose}>
      <div className="grid grid-cols-2 gap-3" role="group" aria-label="Look">
        {LOOKS.flatMap((item) =>
          (isNight(item.id) ? (["dark"] as const) : (["light", "dark"] as const)).map((tone) => (
            <button
              key={`${item.id}-${tone}`}
              type="button"
              className={isNight(item.id) ? "look-tile col-span-2" : "look-tile"}
              data-look={item.id}
              data-mode={tone}
              aria-pressed={item.id === look && tone === mode}
              onClick={() => pick(item.id, tone)}
            >
              {item.id === "doomsday" ? <CastleTile /> : (
              <svg viewBox="0 0 150 52" aria-hidden="true">
                <path d="M0 0h26v26H0zM52 0h26v26H52zM104 0h26v26h-26zM26 26h26v26H26zM78 26h26v26H78zM130 26h26v26h-26z" fill="var(--b2)" />
                <path d="M104 50 128 4M118 54 142 8M109 40l14 7M116 27l14 7M123 14l14 7" stroke="var(--rail)" strokeWidth="4" strokeLinecap="round" />
                {item.id === "ragdoll" ? (
                  <>
                    <g stroke="var(--cat-line)" strokeWidth="1.5" strokeLinejoin="round">
                      <path d={TILE_TAIL} fill="var(--cat-seal)" />
                      <path d={TILE_CAT} fill="var(--cat-fur)" />
                    </g>
                    <g transform="translate(22 24) scale(0.62)">
                      <CatFace coat="seal" />
                    </g>
                  </>
                ) : (
                  <>
                    <path d="M18 14C50-2 50 50 88 32" stroke="var(--snake-a)" strokeWidth="11" strokeLinecap="round" fill="none" />
                    <ellipse cx="18" cy="15" rx="10" ry="8" fill="var(--snake-a)" />
                    <circle cx="15" cy="12" r="1.8" fill="var(--snake-eye)" />
                  </>
                )}
              </svg>
              )}
              <span className="display block text-lg leading-tight">{item.name}</span>
              <span className="block text-sm text-muted">{tone === "light" ? "Light" : "Dark"}</span>
            </button>
          )),
        )}
      </div>
      <div className="card">
        <Switch
          label="Match my phone"
          note={isNight(look) ? "This look is always dark" : "Light or dark, like your phone"}
          on={auto}
          disabled={isNight(look)}
          onChange={(on) => onChange(`${look}-${on ? "auto" : mode}`)}
        />
        {buzzKind ? <BuzzSwitch /> : null}
        {children}
      </div>
      {foot}
    </Sheet>
  )
}

export function LookRow({ value, onChange }: PickerProps) {
  const [open, setOpen] = useState(false)
  const name = LOOKS.find((item) => item.id === splitTheme(value).look)?.name
  return (
    <>
      <button type="button" className="row-item" onClick={() => setOpen(true)}>
        <span className="flex-1 font-semibold">Look</span>
        <span className="text-muted">{name}</span>
        <ChevronRight size={18} className="text-muted" />
      </button>
      {open ? <LookSheet value={value} onChange={onChange} onClose={() => setOpen(false)} /> : null}
    </>
  )
}

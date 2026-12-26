import { THEMES, type ThemeId } from "@/game/themes"

export function ThemePicker({ value, onChange }: { value: ThemeId; onChange: (id: ThemeId) => void }) {
  return (
    <div className="relative z-20 grid grid-cols-5 gap-1.5" role="group" aria-label="Board theme">
      {THEMES.map((theme) => {
        const on = value === theme.id
        return (
          <button
            key={theme.id}
            type="button"
            aria-pressed={on}
            className="relative h-11 rounded-xl text-[10px] font-bold leading-none"
            style={{
              background: theme.swatch,
              color: theme.ink,
              boxShadow: on ? `0 0 0 2px ${theme.ink}, inset 0 -4px 0 ${theme.accent}` : `inset 0 -3px 0 ${theme.accent}`,
              opacity: on ? 1 : 0.72,
              touchAction: "manipulation",
            }}
            onPointerDown={(event) => {
              event.preventDefault()
              onChange(theme.id)
            }}
          >
            {theme.name}
          </button>
        )
      })}
    </div>
  )
}

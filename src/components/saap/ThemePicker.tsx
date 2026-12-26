import { THEMES, type ThemeId } from "@/game/themes"

export function ThemePicker({ value, onChange }: { value: ThemeId; onChange: (id: ThemeId) => void }) {
  return (
    <div className="grid grid-cols-5 gap-1.5" role="group" aria-label="Board theme">
      {THEMES.map((theme) => (
        <button
          key={theme.id}
          type="button"
          aria-pressed={value === theme.id}
          className={
            value === theme.id
              ? "h-9 rounded-xl text-[10px] font-semibold leading-none ring-2 ring-fg"
              : "h-9 rounded-xl text-[10px] font-semibold leading-none ring-1 ring-white/20"
          }
          style={{ background: theme.swatch, color: theme.ink, boxShadow: `inset 0 -3px 0 ${theme.accent}` }}
          onClick={() => onChange(theme.id)}
        >
          {theme.name}
        </button>
      ))}
    </div>
  )
}

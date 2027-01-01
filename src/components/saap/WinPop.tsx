const STOPS = [0, 1, 2, 3, 4]
/** Set on the shapes, not in the stylesheet, where older Safari would look for it in the wrong file. */
const FLOW = "url(#win-flow)"

/** The winner's name is below the board, next to their color. */
export function WinPop({ seat }: { seat: string }) {
  return (
    <div className="win-pop" role="status" style={{ ["--win" as string]: `var(--color-seat-${seat})` }}>
      <svg className="win-snakes" viewBox="0 0 400 560" preserveAspectRatio="xMidYMid meet" aria-hidden="true">
        <defs>
          {/* The theme's colors, flowing from the top of the snakes to the bottom. */}
          <linearGradient id="win-flow" gradientUnits="userSpaceOnUse" x1="0" y1="20" x2="0" y2="540">
            {STOPS.map((stop) => (
              <stop key={stop} className="win-stop" offset={stop / (STOPS.length - 1)} style={{ ["--stop" as string]: stop }} />
            ))}
          </linearGradient>
        </defs>
        <g className="win-snake">
          <path stroke={FLOW} d="M36 36 C 92 78, 8 150, 70 210 S 4 320, 78 392 S 24 480, 96 530" />
          <ellipse fill={FLOW} cx="104" cy="528" rx="16" ry="10" transform="rotate(18 104 528)" />
          <circle cx="112" cy="524" r="2.2" fill="var(--color-fg)" />
          <circle cx="114" cy="533" r="2.2" fill="var(--color-fg)" />
        </g>
        <g className="win-snake win-snake-late">
          <path stroke={FLOW} d="M364 28 C 308 86, 392 168, 330 228 S 398 338, 322 408 S 376 486, 304 534" />
          <ellipse fill={FLOW} cx="296" cy="532" rx="16" ry="10" transform="rotate(-16 296 532)" />
          <circle cx="288" cy="527" r="2.2" fill="var(--color-fg)" />
          <circle cx="286" cy="536" r="2.2" fill="var(--color-fg)" />
        </g>
        <g className="win-snake win-snake-mid">
          <path stroke={FLOW} d="M70 300 C 120 250, 150 360, 200 310 S 250 240, 330 292" />
        </g>
      </svg>
      <div className="win-card">
        <p className="win-name">Winner!</p>
      </div>
    </div>
  )
}

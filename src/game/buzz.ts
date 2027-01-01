const PATTERNS = { turn: [35, 50, 35], snake: [110], win: [60, 60, 60, 60, 180] }

/** A short vibration. iPhones don't let web pages do this, so nothing happens there. */
export function buzz(kind: keyof typeof PATTERNS) {
  try {
    navigator.vibrate?.(PATTERNS[kind])
  } catch {
    /* not allowed here */
  }
}

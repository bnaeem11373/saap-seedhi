/** Milliseconds on, off, on… Steps and spins are short, since they come many times in a row. */
const PATTERNS = {
  turn: [35, 50, 35],
  spin: [14],
  step: [22],
  ladder: [16, 90, 18, 90, 20, 90, 22, 90, 26],
  snake: [110],
  win: [60, 60, 60, 60, 180],
}

const OFF_KEY = "saap-vibration-off"

/**
 * Safari has no vibration for web pages, but flipping a real switch gives a small tap on iPhones. Since iOS 26.5
 * only a finger can do that, so there the feel comes from the switch over the die, and the calls below are silent.
 */
function hasTapSwitch() {
  return typeof HTMLInputElement !== "undefined" && "switch" in HTMLInputElement.prototype && navigator.maxTouchPoints > 0
}

export const buzzKind: "vibrate" | "switch" | null =
  typeof navigator === "undefined"
    ? null
    : typeof navigator.vibrate === "function" && navigator.maxTouchPoints > 0
      ? "vibrate"
      : hasTapSwitch()
        ? "switch"
        : null

export function buzzOn(): boolean {
  try {
    return localStorage.getItem(OFF_KEY) === null
  } catch {
    return true
  }
}

/** Kept on this phone. Web pages need no permission to vibrate, so there is nothing else to allow. */
export function setBuzz(on: boolean) {
  try {
    if (on) localStorage.removeItem(OFF_KEY)
    else localStorage.setItem(OFF_KEY, "1")
  } catch {
    /* private mode */
  }
  if (on) buzz("step")
}

let flip: HTMLLabelElement | null = null

/** Works on iOS 17.4 to 26.4. */
function flipSwitch() {
  if (!flip?.isConnected) {
    flip = document.createElement("label")
    flip.setAttribute("aria-hidden", "true")
    flip.style.cssText = "position:fixed;left:-99px;top:0;width:1px;height:1px;opacity:0;pointer-events:none"
    const input = document.createElement("input")
    input.type = "checkbox"
    input.tabIndex = -1
    input.setAttribute("switch", "")
    flip.append(input)
    flip.addEventListener("click", (event) => event.stopPropagation())
    document.body.append(flip)
  }
  flip.click()
}

export function buzz(kind: keyof typeof PATTERNS) {
  if (!buzzKind || !buzzOn()) return
  try {
    if (buzzKind === "vibrate") navigator.vibrate(PATTERNS[kind])
    else flipSwitch()
  } catch {
    /* not allowed here */
  }
}

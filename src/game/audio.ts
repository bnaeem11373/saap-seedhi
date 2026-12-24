let ctx: AudioContext | null = null

function context() {
  if (typeof window === "undefined") return null
  if (!ctx) ctx = new AudioContext()
  return ctx
}

export function unlockAudio() {
  const audio = context()
  if (audio && audio.state === "suspended") void audio.resume()
}

function tone(freq: number, start: number, dur: number, type: OscillatorType, gain: number) {
  const audio = context()
  if (!audio) return
  const osc = audio.createOscillator()
  const amp = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(freq, audio.currentTime + start)
  amp.gain.setValueAtTime(0.0001, audio.currentTime + start)
  amp.gain.exponentialRampToValueAtTime(gain, audio.currentTime + start + 0.02)
  amp.gain.exponentialRampToValueAtTime(0.0001, audio.currentTime + start + dur)
  osc.connect(amp)
  amp.connect(audio.destination)
  osc.start(audio.currentTime + start)
  osc.stop(audio.currentTime + start + dur + 0.02)
}

export function playCue(kind: "dice" | "snake" | "ladder" | "win" | "bust") {
  unlockAudio()
  if (kind === "dice") {
    tone(180, 0, 0.08, "triangle", 0.05)
    tone(240, 0.07, 0.08, "triangle", 0.05)
    tone(160, 0.14, 0.1, "square", 0.03)
    return
  }
  if (kind === "ladder") {
    tone(392, 0, 0.12, "triangle", 0.06)
    tone(494, 0.1, 0.12, "triangle", 0.06)
    tone(587, 0.2, 0.18, "triangle", 0.07)
    return
  }
  if (kind === "snake") {
    tone(440, 0, 0.14, "sawtooth", 0.03)
    tone(330, 0.1, 0.14, "sawtooth", 0.03)
    tone(220, 0.2, 0.22, "triangle", 0.05)
    return
  }
  if (kind === "bust") {
    tone(196, 0, 0.16, "sine", 0.05)
    return
  }
  tone(523, 0, 0.14, "triangle", 0.06)
  tone(659, 0.12, 0.14, "triangle", 0.06)
  tone(784, 0.24, 0.28, "triangle", 0.07)
}

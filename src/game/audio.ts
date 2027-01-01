import type { Look } from "./themes.ts"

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

/** A cat's voice: a buzzy note whose pitch and mouth shape both move. Each step is [second, pitch, mouth]. */
function voice(steps: [number, number, number][], gain: number, start = 0, trill = 0) {
  const audio = context()
  if (!audio) return
  const from = audio.currentTime + start
  const last = steps[steps.length - 1]![0]
  const osc = audio.createOscillator()
  const mouth = audio.createBiquadFilter()
  const amp = audio.createGain()
  osc.type = "sawtooth"
  mouth.type = "bandpass"
  mouth.Q.value = 2.2
  steps.forEach(([at, pitch, shape], index) => {
    if (index === 0) {
      osc.frequency.setValueAtTime(pitch, from)
      mouth.frequency.setValueAtTime(shape, from)
    } else {
      osc.frequency.linearRampToValueAtTime(pitch, from + at)
      mouth.frequency.linearRampToValueAtTime(shape, from + at)
    }
  })
  amp.gain.setValueAtTime(0.0001, from)
  amp.gain.exponentialRampToValueAtTime(gain, from + Math.min(0.07, last * 0.25))
  amp.gain.setValueAtTime(gain, from + last * 0.55)
  amp.gain.exponentialRampToValueAtTime(0.0001, from + last)
  osc.connect(mouth)
  mouth.connect(amp)
  amp.connect(audio.destination)
  if (trill) {
    const roll = audio.createOscillator()
    const depth = audio.createGain()
    roll.frequency.value = trill
    depth.gain.value = 45
    roll.connect(depth)
    depth.connect(osc.frequency)
    roll.start(from)
    roll.stop(from + last)
  }
  osc.start(from)
  osc.stop(from + last + 0.02)
}

/** Soft noise that rumbles about 24 times a second, breathing in and out. High enough for a phone's small speaker. */
function purr(start: number, seconds: number, gain: number) {
  const audio = context()
  if (!audio) return
  const rate = audio.sampleRate
  const buffer = audio.createBuffer(1, Math.round(rate * seconds), rate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) {
    const t = i / rate
    const beat = (t * 24) % 1
    const breath = 0.65 + 0.35 * Math.cos(t * Math.PI * 2)
    data[i] = (Math.random() * 2 - 1) * Math.exp(-beat * 5) * breath * Math.min(1, t * 6, (seconds - t) * 3)
  }
  const source = audio.createBufferSource()
  const tone = audio.createBiquadFilter()
  const amp = audio.createGain()
  source.buffer = buffer
  tone.type = "bandpass"
  tone.frequency.value = 320
  tone.Q.value = 0.8
  amp.gain.value = gain
  source.connect(tone)
  tone.connect(amp)
  amp.connect(audio.destination)
  source.start(audio.currentTime + start)
}

export function playCue(kind: "dice" | "snake" | "ladder" | "win" | "bust", look?: Look) {
  unlockAudio()
  if (look === "ragdoll") {
    if (kind === "snake") return voice([[0, 480, 700], [0.16, 760, 1500], [0.36, 690, 1300], [0.72, 360, 600]], 0.16)
    if (kind === "ladder") return voice([[0, 420, 900], [0.14, 560, 1300], [0.34, 900, 2000]], 0.13, 0, 27)
    if (kind === "win") purr(0.5, 3.2, 0.5)
  }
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

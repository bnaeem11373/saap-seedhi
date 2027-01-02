import type { SoundKind } from "./machine"
import type { Look } from "./themes.ts"

/** iPhones and iPads. Every browser there is Safari underneath, and an iPad says it is a Mac. */
const ios =
  typeof navigator !== "undefined" && (/iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.platform) && navigator.maxTouchPoints > 1))

/** Everything goes through one volume and one limiter, so louder never means crackling. */
type Out = { audio: AudioContext; volume: GainNode; end: AudioNode; speaker: HTMLAudioElement | null }

let out: Out | null = null
let micOn = false
/** Louder during a call, where voices are loud too. */
const LOUD = 2
const CALL_LOUD = 3.4
/** A sound that could not start by then would no longer match what is on the screen. */
const LATE_MS = 600

function open(): Out | null {
  const Ctor = typeof window === "undefined" ? undefined : (window.AudioContext ?? (window as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext)
  if (!Ctor) return null
  try {
    const audio = new Ctor()
    const volume = audio.createGain()
    const end = audio.createDynamicsCompressor()
    volume.gain.value = micOn ? CALL_LOUD : LOUD
    end.threshold.value = -10
    end.knee.value = 8
    end.ratio.value = 12
    end.attack.value = 0.002
    end.release.value = 0.12
    volume.connect(end)
    end.connect(audio.destination)
    return { audio, volume, end, speaker: null }
  } catch {
    return null
  }
}

function context() {
  out ??= open()
  return out?.audio ?? null
}

/** Runs once the sound is really on. iOS also pauses it with a state of its own, "interrupted", after calls and alarms. */
function whenOn(run: () => void) {
  const audio = context()
  if (!audio) return
  const asked = Date.now()
  const start = () => {
    if (out?.audio !== audio || audio.state !== "running" || Date.now() - asked > LATE_MS) return
    run()
    const before = audio.currentTime
    // Sometimes iOS says the sound is on while its clock stands still. Only a new one helps then.
    window.setTimeout(() => {
      if (out?.audio === audio && audio.state === "running" && audio.currentTime === before && document.visibilityState === "visible") renew()
    }, 400)
  }
  if (audio.state === "running") start()
  else void audio.resume().then(start, () => {})
}

function renew() {
  const old = out
  out = open()
  old?.speaker?.remove()
  void old?.audio.close().catch(() => {})
  wake()
  route()
}

/** Voices, and on iPhones the game's own sounds, play through these. */
const playing = new Set<HTMLMediaElement>()

/** Plays this now, and again after the phone stopped it or first refused. */
export function keepPlaying(element: HTMLMediaElement) {
  playing.add(element)
  void element.play().catch(() => {})
}

export function stopPlaying(element: HTMLMediaElement) {
  playing.delete(element)
  element.pause()
  element.srcObject = null
  element.remove()
}

function wake() {
  const audio = out?.audio
  if (audio && audio.state !== "running" && audio.state !== "closed") void audio.resume().catch(() => {})
  for (const element of playing) if (element.paused) void element.play().catch(() => {})
}

export function unlockAudio() {
  context()
  wake()
}

/**
 * While the microphone is on, iOS turns web sounds far down but leaves calls alone (WebKit bug 236219). So there the
 * game's sounds are sent the way a voice is. They move over only once that really plays, and never play twice.
 */
function route() {
  const now = out
  if (!now) return
  now.volume.gain.value = micOn ? CALL_LOUD : LOUD
  const asCall = ios && micOn && typeof now.audio.createMediaStreamDestination === "function"
  if (!asCall) {
    if (!now.speaker) return
    stopPlaying(now.speaker)
    now.speaker = null
    now.end.disconnect()
    now.end.connect(now.audio.destination)
    return
  }
  if (now.speaker) return
  const line = now.audio.createMediaStreamDestination()
  const speaker = document.createElement("audio")
  speaker.setAttribute("playsinline", "")
  speaker.dataset.game = "sounds"
  speaker.srcObject = line.stream
  speaker.addEventListener(
    "playing",
    () => {
      if (out !== now || now.speaker !== speaker) return
      now.end.disconnect()
      now.end.connect(line)
    },
    { once: true },
  )
  now.speaker = speaker
  document.body.append(speaker)
  keepPlaying(speaker)
}

/** Call when the microphone has really started or stopped. */
export function setMicLive(on: boolean) {
  if (micOn === on) return
  micOn = on
  // The phone switches to another sound system for the call, and sound that started before it can stay silent.
  if (ios && on && out) renew()
  else {
    route()
    wake()
  }
}

if (typeof window !== "undefined" && typeof document !== "undefined") {
  // On a touch screen only the end of a tap counts as permission to play.
  for (const kind of ["pointerup", "touchend", "click", "keydown"]) window.addEventListener(kind, unlockAudio, { capture: true, passive: true })
  const back = () => {
    if (document.visibilityState !== "visible" || !out) return
    const { audio } = out
    // Coming back from another app, iOS can be silent although it says the sound is on. Off and on again helps.
    if (ios && audio.state === "running") void audio.suspend().then(wake, wake)
    else wake()
  }
  document.addEventListener("visibilitychange", back)
  window.addEventListener("pageshow", back)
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
  amp.connect(out!.volume)
  osc.start(audio.currentTime + start)
  osc.stop(audio.currentTime + start + dur + 0.02)
}

/** One note that slides to another. */
function glide(from: number, to: number, start: number, dur: number, type: OscillatorType, gain: number) {
  const audio = context()
  if (!audio) return
  const at = audio.currentTime + start
  const osc = audio.createOscillator()
  const amp = audio.createGain()
  osc.type = type
  osc.frequency.setValueAtTime(from, at)
  osc.frequency.exponentialRampToValueAtTime(to, at + dur)
  amp.gain.setValueAtTime(0.0001, at)
  amp.gain.exponentialRampToValueAtTime(gain, at + 0.05)
  amp.gain.setValueAtTime(gain, at + dur * 0.7)
  amp.gain.exponentialRampToValueAtTime(0.0001, at + dur)
  osc.connect(amp)
  amp.connect(out!.volume)
  osc.start(at)
  osc.stop(at + dur + 0.02)
}

/** A snake's hiss. */
function hiss(start: number, seconds: number, gain: number) {
  const audio = context()
  if (!audio) return
  const buffer = audio.createBuffer(1, Math.round(audio.sampleRate * seconds), audio.sampleRate)
  const data = buffer.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((Math.PI * i) / data.length)
  const source = audio.createBufferSource()
  const high = audio.createBiquadFilter()
  const amp = audio.createGain()
  source.buffer = buffer
  high.type = "highpass"
  high.frequency.value = 3200
  amp.gain.value = gain
  source.connect(high)
  high.connect(amp)
  amp.connect(out!.volume)
  source.start(audio.currentTime + start)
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
  amp.connect(out!.volume)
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
  amp.connect(out!.volume)
  source.start(audio.currentTime + start)
}

/** A pipe with its two higher ranks. */
function organ(note: number, start: number, seconds: number, gain: number) {
  tone(note, start, seconds, "square", gain * 0.35)
  tone(note * 2, start, seconds, "triangle", gain)
  tone(note * 3, start, seconds, "sine", gain * 0.5)
}

export function playCue(kind: SoundKind, look?: Look) {
  whenOn(() => sound(kind, look))
}

/** No sound is deeper than about 300 Hz alone: the small speaker of a phone hardly plays that. */
function sound(kind: SoundKind, look?: Look) {
  if (look === "ragdoll") {
    if (kind === "snake") return voice([[0, 480, 700], [0.16, 760, 1500], [0.36, 690, 1300], [0.72, 360, 600]], 0.16)
    if (kind === "ladder") return voice([[0, 420, 900], [0.14, 560, 1300], [0.34, 900, 2000]], 0.13, 0, 27)
    if (kind === "win") purr(0.5, 3.2, 0.5)
  }
  if (look === "doomsday") {
    // Iron on stone, a slow organ, and lightning for a bite.
    if (kind === "dice") {
      for (const at of [0, 0.08, 0.17]) {
        tone(1180 - at * 900, at, 0.06, "triangle", 0.05)
        tone(1770 - at * 1300, at, 0.05, "square", 0.012)
      }
      return
    }
    if (kind === "ladder") {
      ;[392, 466, 587, 784].forEach((note, index) => organ(note, index * 0.1, index === 3 ? 0.5 : 0.16, 0.04))
      return
    }
    if (kind === "snake") {
      hiss(0, 0.22, 0.1)
      glide(1400, 320, 0.02, 0.42, "sawtooth", 0.04)
      organ(311, 0.34, 0.5, 0.04)
      return
    }
    if (kind === "win") {
      for (const note of [392, 466, 587]) organ(note, 0, 0.42, 0.03)
      for (const note of [349, 440, 523]) organ(note, 0.44, 0.42, 0.03)
      for (const note of [392, 494, 587, 784]) organ(note, 0.9, 1.5, 0.03)
      return
    }
  }
  if (kind === "dice") {
    tone(420, 0, 0.07, "triangle", 0.06)
    tone(560, 0.07, 0.07, "triangle", 0.06)
    tone(380, 0.14, 0.1, "square", 0.03)
    return
  }
  if (kind === "ladder") {
    tone(392, 0, 0.12, "triangle", 0.06)
    tone(494, 0.1, 0.12, "triangle", 0.06)
    tone(587, 0.2, 0.18, "triangle", 0.07)
    return
  }
  if (kind === "snake") {
    tone(660, 0, 0.14, "sawtooth", 0.035)
    tone(494, 0.1, 0.14, "sawtooth", 0.035)
    tone(330, 0.2, 0.26, "sawtooth", 0.035)
    return
  }
  if (kind === "card") {
    tone(1047, 0, 0.09, "triangle", 0.05)
    tone(1319, 0.08, 0.09, "triangle", 0.05)
    tone(1568, 0.16, 0.09, "triangle", 0.05)
    tone(2093, 0.24, 0.3, "triangle", 0.045)
    return
  }
  // Someone has to decide: two notes that end like a question.
  if (kind === "ask") {
    tone(659, 0, 0.12, "triangle", 0.05)
    tone(988, 0.15, 0.26, "triangle", 0.05)
    return
  }
  // "Nuh-uh."
  if (kind === "nope") {
    glide(523, 466, 0, 0.16, "square", 0.03)
    glide(415, 330, 0.24, 0.34, "square", 0.034)
    return
  }
  if (kind === "twice") {
    for (const at of [0, 0.22]) {
      tone(523, at, 0.08, "triangle", 0.06)
      tone(784, at + 0.08, 0.12, "triangle", 0.06)
    }
    return
  }
  // The pieces set off about a second after the card comes up.
  if (kind === "swap") {
    tone(587, 0, 0.1, "triangle", 0.05)
    tone(880, 0.1, 0.14, "triangle", 0.05)
    glide(440, 1180, 0.95, 0.7, "triangle", 0.05)
    glide(1180, 440, 0.95, 0.7, "triangle", 0.04)
    return
  }
  // A snake charmer's pipe.
  if (kind === "charm") {
    const notes = [622, 659, 784, 659, 831, 784, 659]
    notes.forEach((note, index) => tone(note, index * 0.13, index === notes.length - 1 ? 0.45 : 0.15, "square", 0.022))
    return
  }
  if (kind === "sent") {
    hiss(0.05, 0.55, 0.09)
    hiss(0.68, 0.3, 0.07)
    glide(720, 300, 0.95, 0.75, "sawtooth", 0.035)
    return
  }
  if (kind === "bust") {
    tone(392, 0, 0.13, "triangle", 0.06)
    tone(330, 0.13, 0.2, "triangle", 0.06)
    return
  }
  tone(523, 0, 0.14, "triangle", 0.06)
  tone(659, 0.12, 0.14, "triangle", 0.06)
  tone(784, 0.24, 0.28, "triangle", 0.07)
}

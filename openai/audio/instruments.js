// Synth voices. Every function schedules at an AudioContext time `t` and cleans up after itself.
import { audio, bus, distortion, gain, noiseBuffer } from './engine.js'

export const midi = (n) => 440 * 2 ** ((n - 69) / 12)

function envelope(node, t, peak, attack, decay, hold = 0) {
  const g = node.gain
  g.setValueAtTime(0.0001, t)
  g.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + attack)
  if (hold) g.setValueAtTime(peak, t + attack + hold)
  g.exponentialRampToValueAtTime(0.0001, t + attack + hold + decay)
  return t + attack + hold + decay
}

function osc(type, hz, t, end, detune = 0) {
  const o = audio().createOscillator()
  o.type = type
  o.frequency.setValueAtTime(hz, t)
  o.detune.value = detune
  o.start(t)
  o.stop(end + 0.05)
  return o
}

function noiseSource(t, end) {
  const n = audio().createBufferSource()
  n.buffer = noiseBuffer()
  n.loop = true
  n.start(t, Math.random() * 1.5)
  n.stop(end + 0.05)
  return n
}

function filter(type, hz, q = 0.8) {
  const f = audio().createBiquadFilter()
  f.type = type
  f.frequency.value = hz
  f.Q.value = q
  return f
}

function send(node, amount) {
  if (!amount) return
  const s = gain(amount)
  node.connect(s).connect(bus.reverb)
}

// Generic pitched tone with optional glide.
export function tone(t, { hz, to = hz, dur = 0.2, vol = 0.1, type = 'sine', attack = 0.006, dest, verb = 0 }) {
  const g = gain(0)
  const end = envelope(g, t, vol, attack, dur)
  const o = osc(type, hz, t, end)
  if (to !== hz) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + attack + dur)
  o.connect(g).connect(dest ?? bus.sfx)
  send(g, verb)
  return o
}

export function kick(t, vol = 0.9, dest = bus.music) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.002, 0.38)
  const o = osc('sine', 165, t, end)
  o.frequency.exponentialRampToValueAtTime(42, t + 0.12)
  o.connect(g).connect(dest)
  const c = gain(0)
  envelope(c, t, vol * 0.25, 0.001, 0.02)
  noiseSource(t, t + 0.03).connect(filter('highpass', 3000)).connect(c).connect(dest)
}

export function snare(t, vol = 0.35, dest = bus.music, verb = 0.25) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.001, 0.19)
  noiseSource(t, end).connect(filter('bandpass', 1900, 0.7)).connect(g).connect(dest)
  const body = gain(0)
  envelope(body, t, vol * 0.6, 0.001, 0.09)
  osc('triangle', 196, t, t + 0.1).connect(body).connect(dest)
  send(g, verb)
}

export function clap(t, vol = 0.32, dest = bus.music) {
  for (const offset of [0, 0.011, 0.023]) {
    const g = gain(0)
    const end = envelope(g, t + offset, vol, 0.001, offset === 0.023 ? 0.16 : 0.03)
    noiseSource(t + offset, end).connect(filter('bandpass', 1250, 1.1)).connect(g).connect(dest)
    send(g, 0.3)
  }
}

export function hat(t, vol = 0.07, open = false, dest = bus.music) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.001, open ? 0.24 : 0.035)
  noiseSource(t, end).connect(filter('highpass', 7800)).connect(g).connect(dest)
}

// 808 with drive and optional pitch slide (the phonk / trap bass).
export function bass808(t, hz, dur = 0.5, { vol = 0.5, slide, dirty = true, dest = bus.music } = {}) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.004, dur)
  const o = osc('sine', hz * 1.9, t, end)
  o.frequency.exponentialRampToValueAtTime(hz, t + 0.05)
  if (slide) o.frequency.exponentialRampToValueAtTime(slide, t + dur * 0.8)
  if (dirty) {
    const pre = gain(1.7)
    o.connect(pre).connect(distortion()).connect(filter('lowpass', 1400)).connect(g).connect(dest)
  } else o.connect(g).connect(dest)
}

// Two detuned squares through a band-pass: the cowbell that every phonk track leans on.
export function cowbell(t, pitch = 1, vol = 0.09, dest = bus.music) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.002, 0.32)
  const bp = filter('bandpass', 2400 * pitch, 1.4)
  for (const hz of [587, 845]) osc('square', hz * pitch, t, end).connect(bp)
  bp.connect(g).connect(dest)
  send(g, 0.2)
}

export function supersaw(t, notes, dur = 0.4, vol = 0.05, { cutoff = 3800, dest = bus.music, verb = 0.3 } = {}) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.008, dur)
  const lp = filter('lowpass', cutoff, 0.9)
  lp.frequency.setValueAtTime(cutoff, t)
  lp.frequency.exponentialRampToValueAtTime(cutoff * 0.35, end)
  for (const n of notes) for (const d of [-22, -9, 0, 9, 22]) osc('sawtooth', midi(n), t, end, d).connect(lp)
  lp.connect(g).connect(dest)
  send(g, verb)
}

export function pluck(t, note, dur = 0.22, vol = 0.07, dest = bus.music, verb = 0.25) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.003, dur)
  const lp = filter('lowpass', 5200, 2)
  lp.frequency.setValueAtTime(5200, t)
  lp.frequency.exponentialRampToValueAtTime(600, end)
  osc('square', midi(note), t, end).connect(lp)
  osc('triangle', midi(note + 12), t, end, 7).connect(lp)
  lp.connect(g).connect(dest)
  send(g, verb)
}

// Bell-ish sparkle for hyperpop toplines and coins.
export function bell(t, note, vol = 0.05, dur = 0.5, dest = bus.music) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.002, dur)
  osc('sine', midi(note), t, end).connect(g)
  const fm = gain(0)
  envelope(fm, t, vol * 0.5, 0.002, dur * 0.4)
  osc('sine', midi(note) * 3.01, t, end).connect(fm).connect(dest)
  g.connect(dest)
  send(g, 0.35)
}

// Additive "old upright" piano for the black-and-white crash scene.
export function piano(t, note, dur = 1.6, vol = 0.09, dest = bus.music) {
  const hz = midi(note)
  ;[
    [1, 1],
    [2, 0.42],
    [3, 0.2],
    [4.02, 0.1],
  ].forEach(([ratio, level], i) => {
    const g = gain(0)
    const end = envelope(g, t, vol * level, 0.004, dur / (1 + i * 0.6))
    osc(i ? 'sine' : 'triangle', hz * ratio, t, end, (Math.random() - 0.5) * 9).connect(g).connect(dest)
    send(g, 0.4)
  })
}

export function pad(t, notes, dur = 2, vol = 0.03, dest = bus.music) {
  const g = gain(0)
  envelope(g, t, vol, dur * 0.35, dur * 0.65)
  const lp = filter('lowpass', 1600)
  for (const n of notes) for (const d of [-8, 8]) osc('triangle', midi(n), t, t + dur, d).connect(lp)
  lp.connect(g).connect(dest)
  send(g, 0.5)
}

// Formant "vocal chop": a saw through two vowel band-passes. Pure hyperpop seasoning.
const vowels = { a: [800, 1150], e: [400, 2000], i: [280, 2250], o: [450, 800], u: [325, 700] }
export function chop(t, note, vowel = 'a', dur = 0.12, vol = 0.09, dest = bus.music) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.004, dur)
  const o = osc('sawtooth', midi(note), t, end)
  o.frequency.setValueAtTime(midi(note) * 1.03, t)
  o.frequency.exponentialRampToValueAtTime(midi(note), t + 0.03)
  for (const f of vowels[vowel]) o.connect(filter('bandpass', f, 9)).connect(g)
  g.connect(dest)
  send(g, 0.3)
}

export function riser(t, dur = 2, vol = 0.12, dest = bus.music) {
  const g = gain(0)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + dur)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.05)
  const bp = filter('bandpass', 300, 3)
  bp.frequency.setValueAtTime(300, t)
  bp.frequency.exponentialRampToValueAtTime(9000, t + dur)
  noiseSource(t, t + dur).connect(bp).connect(g).connect(dest)
  const o = osc('sawtooth', 110, t, t + dur)
  o.frequency.exponentialRampToValueAtTime(880, t + dur)
  const og = gain(0.25)
  o.connect(filter('lowpass', 2500)).connect(og).connect(g)
}

// Big low hit: drops, landings, failures.
export function impact(t, vol = 0.8, dest = bus.sfx) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.003, 1.6)
  const o = osc('sine', 120, t, end)
  o.frequency.exponentialRampToValueAtTime(28, t + 1.2)
  o.connect(g).connect(dest)
  const n = gain(0)
  envelope(n, t, vol * 0.5, 0.002, 0.5)
  noiseSource(t, t + 0.6).connect(filter('lowpass', 900)).connect(n).connect(dest)
  send(n, 0.6)
}

// The meme air horn: BWAA BWAA BWAAAAA.
export function airhorn(t, vol = 0.13, dest = bus.sfx) {
  ;[
    [0, 0.12],
    [0.18, 0.12],
    [0.36, 0.5],
  ].forEach(([offset, len]) => {
    const g = gain(0)
    const end = envelope(g, t + offset, vol, 0.01, 0.06, len)
    const lp = filter('lowpass', 3200, 1)
    for (const hz of [466, 470, 554, 698]) {
      const o = osc('sawtooth', hz, t + offset, end)
      o.frequency.setValueAtTime(hz * 0.92, t + offset)
      o.frequency.exponentialRampToValueAtTime(hz, t + offset + 0.04)
      o.connect(lp)
    }
    lp.connect(g).connect(dest)
    send(g, 0.25)
  })
}

// Wah-wah-wah-waaah, for getting sent back to intern.
export function sadTrombone(t, vol = 0.12, dest = bus.sfx) {
  ;[
    [67, 0, 0.36],
    [66, 0.42, 0.36],
    [65, 0.84, 0.36],
    [64, 1.26, 1.3],
  ].forEach(([note, offset, len], i) => {
    const g = gain(0)
    const end = envelope(g, t + offset, vol, 0.03, 0.12, len)
    const lp = filter('lowpass', 900, 4)
    const wobble = audio().createOscillator()
    wobble.frequency.value = i === 3 ? 5.5 : 0.01
    const depth = gain(i === 3 ? 380 : 0)
    wobble.connect(depth).connect(lp.frequency)
    wobble.start(t + offset)
    wobble.stop(end + 0.05)
    const o = osc('sawtooth', midi(note - 12), t + offset, end)
    if (i < 3) o.frequency.exponentialRampToValueAtTime(midi(note - 12) * 0.97, end)
    o.connect(lp).connect(g).connect(dest)
  })
}

export function scratch(t, vol = 0.16, dest = bus.sfx) {
  const g = gain(0)
  const end = envelope(g, t, vol, 0.005, 0.32)
  const bp = filter('bandpass', 900, 4)
  bp.frequency.setValueAtTime(400, t)
  bp.frequency.exponentialRampToValueAtTime(2600, t + 0.11)
  bp.frequency.exponentialRampToValueAtTime(300, t + 0.3)
  noiseSource(t, end).connect(bp).connect(g).connect(dest)
}

export function whoosh(t, dur = 0.6, vol = 0.18, dest = bus.sfx, up = true) {
  const g = gain(0)
  g.gain.setValueAtTime(0.0001, t)
  g.gain.exponentialRampToValueAtTime(vol, t + dur * 0.55)
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur)
  const bp = filter('bandpass', up ? 400 : 4000, 1.2)
  bp.frequency.exponentialRampToValueAtTime(up ? 4500 : 300, t + dur)
  noiseSource(t, t + dur).connect(bp).connect(g).connect(dest)
}

// Continuous noise bed (wind, engine rumble, wall rumble). Returns a level/colour handle.
export function bed({ type = 'lowpass', hz = 500, q = 0.7, dest = bus.sfx, hum = 0 } = {}) {
  const ctx = audio()
  const g = gain(0)
  const f = filter(type, hz, q)
  const n = ctx.createBufferSource()
  n.buffer = noiseBuffer()
  n.loop = true
  n.connect(f).connect(g).connect(dest)
  n.start()
  let o = null
  if (hum) {
    o = ctx.createOscillator()
    o.type = 'sawtooth'
    o.frequency.value = hum
    const hg = gain(0.18)
    o.connect(filter('lowpass', 260)).connect(hg).connect(g)
    o.start()
  }
  return {
    set(level, freq, pitch) {
      const t = ctx.currentTime
      g.gain.setTargetAtTime(level, t, 0.15)
      if (freq) f.frequency.setTargetAtTime(freq, t, 0.2)
      if (pitch && o) o.frequency.setTargetAtTime(pitch, t, 0.2)
    },
    stop() {
      const t = ctx.currentTime
      g.gain.setTargetAtTime(0, t, 0.1)
      n.stop(t + 0.6)
      o?.stop(t + 0.6)
    },
  }
}

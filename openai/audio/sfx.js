// Game sound effects and ambience beds, all synthesised.
import { bus, now, ready } from './engine.js'
import * as I from './instruments.js'

const go = (fn) => {
  if (ready()) fn(now() + 0.005)
}

export const ui = () => go((t) => I.tone(t, { hz: 880, to: 1320, dur: 0.12, vol: 0.08, type: 'triangle' }))

// Coins climb in pitch with the combo, like every mobile game you've ever regretted.
export function token(combo = 0) {
  go((t) => {
    const base = 83 + Math.min(combo, 12)
    I.bell(t, base, 0.07, 0.25, bus.sfx)
    I.bell(t + 0.055, base + 7, 0.06, 0.35, bus.sfx)
  })
}

export const gate = () => go((t) => I.whoosh(t, 0.5, 0.2))
export const skip = () => go((t) => I.whoosh(t, 0.45, 0.12, bus.sfx, false))

export function questStart() {
  go((t) => {
    I.impact(t, 0.35)
    I.airhorn(t + 0.05, 0.1)
  })
}
export function win() {
  go((t) => {
    ;[72, 76, 79, 84].forEach((n, i) => I.bell(t + i * 0.07, n, 0.09, 0.6, bus.sfx))
    I.airhorn(t + 0.25, 0.11)
  })
}
export function lose() {
  go((t) => {
    I.scratch(t, 0.18)
    I.impact(t + 0.12, 0.7)
  })
}
export const correct = () =>
  go((t) => {
    I.bell(t, 84, 0.08, 0.3, bus.sfx)
    I.bell(t + 0.06, 91, 0.06, 0.4, bus.sfx)
  })
export const wrong = () =>
  go((t) => I.tone(t, { hz: 140, to: 90, dur: 0.28, vol: 0.14, type: 'sawtooth' }))
export const yoink = () =>
  go((t) => {
    I.tone(t, { hz: 500, to: 1900, dur: 0.12, vol: 0.09, type: 'square' })
    I.chop(t + 0.05, 88, 'i', 0.08, 0.05, bus.sfx)
  })
export const hired = () => go((t) => (I.airhorn(t, 0.13), I.airhorn(t + 0.95, 0.11)))
export const fired = () => go((t) => I.sadTrombone(t, 0.12))

// Intro set pieces.
export const plunge = () =>
  go((t) => {
    // A slide whistle all the way down: the funny half of "sad and funny".
    I.tone(t, { hz: 1900, to: 240, dur: 2.6, vol: 0.06, type: 'sine', attack: 0.05 })
    I.impact(t + 2.7, 0.4)
  })
export const typewriter = () =>
  go((t) => {
    for (let i = 0; i < 14; i++) I.hat(t + i * 0.085 + Math.random() * 0.03, 0.09, false, bus.sfx)
    I.tone(t + 1.3, { hz: 2600, dur: 0.4, vol: 0.05, type: 'sine' })
    I.whoosh(t + 0.1, 0.7, 0.14)
  })
export const phone = () =>
  go((t) => {
    for (const offset of [0, 0.5, 2, 2.5]) {
      I.tone(t + offset, { hz: 440, dur: 0.38, vol: 0.05, type: 'sine', attack: 0.01 })
      I.tone(t + offset, { hz: 480, dur: 0.38, vol: 0.05, type: 'sine', attack: 0.01 })
    }
  })
export const tinnitus = () =>
  go((t) => {
    I.tone(t, { hz: 6200, dur: 3.2, vol: 0.025, type: 'sine', attack: 0.3 })
    I.whoosh(t + 0.2, 1.4, 0.06, bus.sfx, false)
  })
export const landing = () =>
  go((t) => {
    I.impact(t, 0.9)
    I.tone(t + 0.35, { hz: 220, to: 660, dur: 0.25, vol: 0.08, type: 'triangle' })
  })
export const demon = () => go((t) => (I.impact(t, 0.7), I.tone(t, { hz: 90, to: 30, dur: 2.5, vol: 0.12, type: 'sawtooth' })))
export const heart = () =>
  go((t) => [60, 64, 67, 71].forEach((n, i) => I.piano(t + i * 0.09, n, 2.2, 0.05, bus.sfx)))
export const fanfare = () => go((t) => [60, 64, 67, 72].forEach((n, i) => I.supersaw(t + i * 0.12, [n], 0.3, 0.04, { dest: bus.sfx })))
export const crackle = () => go((t) => { for (let i = 0; i < 30; i++) I.hat(t + Math.random() * 1.5, 0.03 + Math.random() * 0.05, false, bus.sfx) })

// Continuous beds, created lazily once audio is running.
let beds = null
function ensureBeds() {
  if (beds || !ready()) return beds
  beds = {
    wind: I.bed({ type: 'bandpass', hz: 700, q: 0.6 }),
    rattle: I.bed({ type: 'bandpass', hz: 2400, q: 6 }),
    engine: I.bed({ type: 'lowpass', hz: 180, hum: 55 }),
    rumble: I.bed({ type: 'lowpass', hz: 120 }),
    neon: I.bed({ type: 'highpass', hz: 4000, hum: 120 }),
  }
  return beds
}

// level 0..1 per bed; anything not listed fades out.
export function ambience(levels) {
  const b = ensureBeds()
  if (!b) return
  b.wind.set(0.09 * (levels.wind ?? 0), 500 + 1500 * (levels.wind ?? 0))
  b.rattle.set(0.03 * (levels.rattle ?? 0), 1800 + 2000 * (levels.rattle ?? 0))
  b.engine.set(0.16 * (levels.engine ?? 0), 160 + 140 * (levels.engine ?? 0), 50 + 20 * (levels.engine ?? 0))
  b.rumble.set(0.35 * (levels.rumble ?? 0), 80 + 260 * (levels.rumble ?? 0))
  b.neon.set(0.012 * (levels.neon ?? 0))
}

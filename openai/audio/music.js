// Step sequencer with an AudioContext look-ahead clock. Each song gets a 16th-note step
// index, its exact start time and the shared mood (stock colour, intro cue, easter eggs).
import { audio, bus, pumpAt, ready } from './engine.js'
import * as I from './instruments.js'

export const mood = { green: false, cue: 'crash', jacket: false, dance: false, demon: false }

const A_MINOR = {
  roots: [33, 29, 31, 28],
  chords: [
    [57, 60, 64],
    [53, 57, 60],
    [55, 59, 62],
    [52, 56, 59],
  ],
}
const C_MAJOR = {
  roots: [36, 31, 33, 29],
  chords: [
    [60, 64, 67],
    [55, 59, 62],
    [57, 60, 64],
    [53, 57, 60],
  ],
}
const MENU = {
  roots: [29, 31, 28, 33],
  chords: [
    [53, 57, 60, 64],
    [55, 59, 62, 65],
    [52, 55, 59, 62],
    [57, 60, 64, 67],
  ],
}
const COWBELL = [0, null, 0, null, 0, 3, null, 0, null, 7, null, 5, 3, null, null, 0]
const CHOPS = ['a', null, null, 'i', null, 'a', null, null, 'o', null, 'e', null, null, 'a', null, null]
const ratio = (semitones) => 2 ** (semitones / 12)
const shift = () => (mood.jacket ? 2 : 0) - (mood.demon ? 5 : 0)

function kickPump(t, vol) {
  I.kick(t, vol)
  pumpAt(t)
}

const songs = {
  menu: {
    bpm: 140,
    step(s, t) {
      const i = s % 16,
        bar = Math.floor(s / 16),
        k = bar % 4
      const full = bar % 8 >= 4
      if (i === 0) I.pad(t, MENU.chords[k], 1.7, 0.028)
      if (i === 0 || (full && i % 4 === 0)) kickPump(t, full ? 0.75 : 0.6)
      if (i === 8) I.clap(t, full ? 0.28 : 0.2)
      if (i % 2 === 1) I.hat(t, 0.035)
      if (i === 0 || i === 10) I.bass808(t, I.midi(MENU.roots[k]), 0.5, { vol: 0.32, dirty: false })
      const notes = MENU.chords[k]
      I.pluck(t, notes[(i * 3) % notes.length] + 12, 0.16, 0.035)
      if (i % 4 === 2) I.bell(t, notes[(i / 2 + bar) % notes.length] + 24, 0.025, 0.6)
      if (full && CHOPS[i] && bar % 2) I.chop(t, notes[0] + 12, CHOPS[i], 0.1, 0.05)
    },
  },

  intro: {
    bpm: 140,
    step(s, t) {
      const i = s % 16
      if (mood.cue === 'crash' || mood.cue === 'paper') {
        // Black-and-white slapstick: half-time upright piano plus vinyl crackle.
        if (Math.random() < 0.55) I.hat(t + Math.random() * 0.05, 0.006 + Math.random() * 0.01)
        if (s % 2) return
        const q = s / 2,
          bar = Math.floor(q / 16) % 4,
          j = q % 16
        const chords = [
          [45, 57, 60, 64],
          [41, 57, 60, 65],
          [38, 53, 57, 62],
          [40, 56, 59, 64],
        ]
        if (j === 0) chords[bar].forEach((n, k) => I.piano(t + k * 0.012, n, 2.6, 0.06))
        const melody = [76, null, 74, null, 72, null, 71, null, 69, null, null, 68, 69, null, null, null]
        if (melody[j]) I.piano(t, melody[j] - (bar === 3 ? 1 : 0), 1.2, 0.07)
      } else if (mood.cue === 'call') {
        if (i === 0 || i === 3) I.kick(t, i ? 0.35 : 0.55)
        if (i === 0 && Math.floor(s / 16) % 2 === 0) I.pad(t, [45, 51, 58], 3, 0.03)
        if (i % 4 === 2) I.hat(t, 0.02)
      } else if (mood.cue === 'wake') {
        if (i === 0 || i === 4) I.kick(t, i ? 0.25 : 0.4)
      } else if (mood.cue === 'flight') {
        const bar = Math.floor(s / 16) % 4
        if (i % 4 === 0) kickPump(t, 0.7)
        if (i % 2 === 0) I.hat(t, 0.02 + bar * 0.012)
        if (i === 8 || i === 12) I.clap(t, 0.22)
        if (i === 0) I.supersaw(t, A_MINOR.chords[bar], 1.4, 0.022 + bar * 0.006, { cutoff: 1200 + bar * 900 })
        if (i === 0 && bar === 2) I.riser(t, 3, 0.09)
      }
    },
  },

  drive: {
    bpm: 160,
    step(s, t) {
      const i = s % 16,
        bar = Math.floor(s / 16) % 8,
        k = Math.floor(s / 16) % 4
      const key = mood.green ? C_MAJOR : A_MINOR
      const root = key.roots[k] + shift()
      const chord = key.chords[k].map((n) => n + shift())
      const build = bar === 7,
        full = bar >= 2,
        half = (60 / this.bpm / 4) * 0.5
      if (bar === 0 && i === 0 && s > 0) {
        I.impact(t, 0.45, undefined)
        I.supersaw(t, chord.map((n) => n + 12), 0.9, 0.05)
      }
      const fourFloor = mood.dance && i % 4 === 0
      if (!(build && i >= 8) && (fourFloor || [0, 6, 10].includes(i) || (full && i === 3 && bar % 2)))
        kickPump(t, 0.9)
      if (i === 4 || i === 12) I.clap(t, 0.3)
      if (build && i >= 8) I.snare(t, 0.08 + (i - 8) * 0.03, undefined, 0.1)
      if (build && i === 0) I.riser(t, 1.5, 0.1)
      if (i % 2 === 0) I.hat(t, 0.05)
      if (mood.dance && i % 4 === 2) I.hat(t, 0.06, true)
      if (i >= 13 && bar % 2) I.hat(t + half, 0.04)
      if (!mood.green && i === 9 && Math.random() < 0.25)
        for (let r = 0; r < 4; r++) I.hat(t + r * half * 0.5, 0.035)
      if ([0, 6, 10].includes(i)) {
        const next = key.roots[(k + 1) % 4] + shift()
        I.bass808(t, I.midi(root), i === 10 ? 0.55 : 0.32, {
          vol: 0.5,
          slide: i === 10 && bar % 2 ? I.midi(next) : undefined,
          dirty: !mood.green,
        })
      }
      if (!mood.green || mood.jacket) {
        const n = COWBELL[i]
        if (n !== null && full) cowbellAt(t, n + (root - 33), mood.jacket ? 2 : 1)
      } else {
        I.pluck(t, chord[i % 3] + 12 + (i % 6 >= 3 ? 12 : 0), 0.14, 0.04)
        if (i % 4 === 0) I.bell(t, chord[(i / 4) % 3] + 24, 0.03, 0.4)
      }
      if (full && (i === 0 || i === 7 || i === 10) && bar % 4 !== 3)
        I.supersaw(t, chord, 0.22, mood.green ? 0.035 : 0.028, { cutoff: mood.green ? 4600 : 2600 })
      if ((bar === 4 || bar === 5) && CHOPS[i]) I.chop(t, chord[i % 3] + 12, CHOPS[i], 0.11, 0.07)
      if (mood.jacket && bar === 0 && i === 0 && s > 0) I.airhorn(t, 0.08, undefined)
    },
  },

  // Jensen's wall: ticking clock, rising stabs, a boss hit every bar.
  wall: {
    bpm: 128,
    step(s, t) {
      const i = s % 16,
        bar = Math.floor(s / 16) % 4
      I.hat(t, i % 2 ? 0.02 : 0.045)
      if (i % 4 === 0) kickPump(t, 0.8)
      if (i % 4 === 0) I.bass808(t, I.midi(33), 0.22, { vol: 0.42 })
      if (i === 0) I.supersaw(t, [57 + bar, 60 + bar, 63 + bar], 0.5, 0.045, { cutoff: 2200 })
      if (i === 8 || i === 14) I.snare(t, 0.22)
      if (i === 12) I.chop(t, 69 + bar, 'o', 0.09, 0.05)
    },
  },

  // Sammy's RAM chase: frantic chiptune.
  ram: {
    bpm: 176,
    step(s, t) {
      const i = s % 16,
        bar = Math.floor(s / 16) % 4
      const lead = [69, 72, 76, 72, 74, 76, 79, 76, 81, 79, 76, 74, 72, 74, 76, 79]
      if (i % 4 === 0) kickPump(t, 0.75)
      if (i === 4 || i === 12) I.snare(t, 0.2, undefined, 0.1)
      I.hat(t, 0.025)
      I.tone(t, { hz: I.midi(lead[i] + (bar === 3 ? 2 : 0)), dur: 0.08, vol: 0.035, type: 'square', dest: bus.music })
      if (i % 2 === 0) I.tone(t, { hz: I.midi((i % 4 ? 45 : 33) + [0, -4, -2, -5][bar]), dur: 0.1, vol: 0.06, type: 'square', dest: bus.music })
      if (Math.random() < 0.05) I.chop(t, 86 + Math.floor(Math.random() * 5), 'i', 0.07, 0.035)
    },
  },

  // Dario's review: neon synthwave with a big gated snare.
  audit: {
    bpm: 100,
    step(s, t) {
      const i = s % 16,
        k = Math.floor(s / 16) % 4
      const chords = [
        [57, 60, 64],
        [53, 57, 60],
        [48, 52, 55],
        [55, 59, 62],
      ]
      if (i === 0 || i === 8) kickPump(t, 0.7)
      if (i === 4 || i === 12) I.snare(t, 0.3, undefined, 0.85)
      if (i % 2) I.hat(t, 0.025)
      I.pluck(t, chords[k][i % 3] + (i % 6 >= 3 ? 12 : 0), 0.18, 0.04)
      if (i === 0) I.pad(t, chords[k].map((n) => n - 12), 2.2, 0.03)
      if (i === 0 || i === 10) I.bass808(t, I.midi(chords[k][0] - 24), 0.5, { vol: 0.35, dirty: false })
    },
  },

  hired: {
    bpm: 150,
    step(s, t) {
      const i = s % 16,
        k = Math.floor(s / 16) % 4
      const chord = C_MAJOR.chords[k]
      if (i % 4 === 0) kickPump(t, 0.8)
      if (i % 4 === 2) I.hat(t, 0.06, true)
      if (i === 4 || i === 12) I.clap(t, 0.28)
      if (i % 4 === 2) I.supersaw(t, chord, 0.15, 0.03, { cutoff: 5000 })
      I.bell(t, chord[(i + k) % 3] + 24, 0.02, 0.25)
    },
  },

  fired: {
    bpm: 140,
    step(s, t) {
      if (s % 2) return
      const q = s / 2,
        j = q % 16,
        bar = Math.floor(q / 16) % 2
      if (j === 0) [45, 57, 60, 64].forEach((n, k) => I.piano(t + k * 0.015, n - bar * 2, 2.8, 0.05))
      if (j === 8) I.piano(t, 72 - bar * 3, 1.8, 0.05)
      if (Math.random() < 0.3) I.hat(t, 0.006)
    },
  },
}

function cowbellAt(t, semitones, octave) {
  I.cowbell(t, ratio(semitones) * octave * 0.5, 0.075)
}

let current = null,
  name = null,
  step = 0,
  next = 0,
  timer = 0

function pump() {
  const ctx = audio()
  if (!current || !ctx) return
  if (!ready()) {
    next = ctx.currentTime + 0.05
    return
  }
  if (next < ctx.currentTime - 0.2) next = ctx.currentTime + 0.05
  const length = 60 / current.bpm / 4
  while (next < ctx.currentTime + 0.12) {
    current.step(step, next)
    next += length
    step++
  }
}

export function play(song) {
  if (song === name) return
  name = song
  current = songs[song] ?? null
  step = 0
  next = (audio()?.currentTime ?? 0) + 0.06
  if (!timer) timer = setInterval(pump, 25)
}
export const playing = () => name
export function stop() {
  play(null)
}

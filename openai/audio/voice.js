// The narrator and quote cards. Every known line is a recorded neural-TTS clip
// (assets/voice/, made by render-voice.py), so the game stays offline and sounds human.
// A line without a clip falls back to the browser's own text-to-speech.
// The narrator always reads in one generic voice and names the speaker first: no voice imitation.
// Real recordings, in order of preference for a quote:
//   1. assets/voice/real/<quote-id>.mp3, if you dropped one in (see the README there);
//   2. the quote's official recording (its `clip` in story/quotes.js), embedded from the
//      speaker's or organiser's own YouTube upload when the game is online;
//   3. the narrator clip, then the browser's voice.
import { duckMusic, isMuted } from './engine.js'
import { settings } from '../ui/settings.js'
import { clips } from './voice-clips.js'
import { playOfficial, warmOfficial } from './youtube.js'
import { spoken } from '../story/quotes.js'

const key = (text) => String(text).replace(/\s+/g, ' ').trim()
const url = (path) => new URL('../' + path, import.meta.url).href

// --- Recorded clips ---

// Quote ids that have a real recording in assets/voice/real/, found at load.
const real = new Set()
const quoteId = (path) => /quote-([\w-]+)\.mp3$/.exec(path)?.[1]
const realPath = (id) => `assets/voice/real/${id}.mp3`
async function findReal() {}

const cache = new Map()
function clip(text) {
  let path = clips[key(text)]
  if (!path) return null
  const id = quoteId(path)
  if (id && real.has(id)) path = realPath(id)
  let audio = cache.get(path)
  if (!audio) {
    audio = new Audio(url(path))
    audio.preload = 'auto'
    cache.set(path, audio)
  }
  return audio
}
let current = null

// Warm the intro so the first line starts on the cut.
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  const warm = () => findReal().then(() => Object.keys(clips).forEach(clip))
  if (document.readyState === 'complete') setTimeout(warm, 500)
  else window.addEventListener('load', () => setTimeout(warm, 500), { once: true })
}

// Resolves when a clip finishes, fails or is stopped.
function ended(audio) {
  return new Promise((resolve) => {
    for (const type of ['ended', 'error', 'pause']) audio.addEventListener(type, resolve, { once: true })
    setTimeout(resolve, 15000)
  })
}

// A line the browser refused to play before the first click plays on that click.
let blocked = null
if (typeof window !== 'undefined')
  for (const type of ['pointerdown', 'keydown'])
    window.addEventListener(type, () => {
      const audio = blocked
      blocked = null
      if (audio && !speaking() && !isMuted() && settings.voice) playClip(audio, 1)
    })

function playClip(audio, rate) {
  current = audio
  audio.currentTime = 0
  audio.playbackRate = rate
  audio.preservesPitch = true
  audio.volume = 1
  duckMusic(true)
  const done = () => {
    if (current === audio) {
      current = null
      duckMusic(false)
    }
  }
  audio.onended = done
  audio.onerror = done
  const started = audio.play()
  started?.catch?.((error) => {
    if (error?.name === 'NotAllowedError' && current === audio) blocked = audio
    done()
  })
}

if (typeof window !== 'undefined') window.addEventListener('pointerdown', warmOfficial, { once: true })

// --- Browser speech fallback ---

const synth = typeof window !== 'undefined' ? window.speechSynthesis : null
let voice = null
function pick() {
  const voices = synth?.getVoices() ?? []
  const en = voices.filter((v) => /^en/i.test(v.lang))
  voice =
    en.find((v) => /premium|enhanced|natural|neural/i.test(v.name)) ??
    en.find((v) => /Google US|Aria|Jenny|Samantha|Ava|Zoe/i.test(v.name)) ??
    en[0] ??
    null
}
if (synth) {
  pick()
  synth.addEventListener?.('voiceschanged', pick)
}

function synthesize(text, rate, pitch) {
  if (!synth) return false
  const line = new SpeechSynthesisUtterance(text)
  line.lang = 'en-US'
  if (voice) line.voice = voice
  line.rate = rate
  line.pitch = pitch
  line.onstart = () => duckMusic(true)
  line.onend = line.onerror = () => {
    if (!synth.speaking && !current) duckMusic(false)
  }
  synth.speak(line)
  return true
}

// --- API ---

// rate/pitch tune the fallback voice; recorded clips keep their natural pace.
export function speak(text, { rate = 1.08, pitch = 0.9, interrupt = true } = {}) {
  if (isMuted() || !settings.voice) return false
  if (!interrupt && speaking()) return false
  stop()
  const audio = clip(text)
  if (audio) {
    playClip(audio, 1)
    return true
  }
  return synthesize(text, rate, pitch)
}

// A quote card: real file → official recording → narrator. `card` comes from showQuote.
let official = null
export function speakQuote(id, q, card, { interrupt = true } = {}) {
  if (isMuted() || !settings.voice) return false
  if (!interrupt && speaking()) return false
  if (real.has(id) || !q.clip || !card?.slot) return speak(spoken(q))
  stop()
  // The narrator reads the line first, then Jensen says it himself.
  const intro = clip(spoken(q))
  if (intro) playClip(intro, 1)
  const narrated = intro ? ended(intro) : Promise.resolve()
  const session = playOfficial(q.clip, card.slot, {
    waitFor: narrated,
    onStart: () => {
      duckMusic(true)
      card.real?.()
    },
    onEnd: () => {
      if (official === session) official = null
      duckMusic(false)
      card.done?.()
    },
    onFail: () => {
      if (official !== session) return
      official = null
      card.slot.remove()
      if (!intro) speak(spoken(q))
    },
  })
  official = session
  return true
}

// A real recording is loading or playing in a quote card.
export const playingOfficial = () => !!official

export const speaking = () =>
  !!official || (!!current && !current.paused && !current.ended) || !!synth?.speaking

function stop() {
  blocked = null
  if (official) {
    const session = official
    official = null
    session.stop()
  }
  if (current) {
    const audio = current
    current = null
    audio.pause()
  }
  synth?.cancel()
}

export function silence() {
  stop()
  duckMusic(false)
}

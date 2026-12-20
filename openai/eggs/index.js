// Easter eggs: type a word anywhere in the game (or the Konami code) to trigger one.
// The full list, with spoilers, is in docs/EASTER-EGGS.md.
import { createMatcher } from './match.js'
import { flash, showQuote, toast } from './card.js'
import { quotes } from '../story/quotes.js'
import { mood } from '../audio/music.js'
import * as sfx from '../audio/sfx.js'
import { speakQuote } from '../audio/voice.js'

function say(id, label) {
  const q = quotes[id]
  speakQuote(id, q, showQuote(q, { label }))
}

function timed(flag, seconds) {
  mood[flag] = true
  flash(flag, seconds)
  setTimeout(() => (mood[flag] = false), seconds * 1000)
}

export const eggs = {
  konami() {
    mood.jacket = !mood.jacket
    document.body.classList.toggle('jacket', mood.jacket)
    sfx.hired()
    toast(mood.jacket ? 'LEATHER JACKET MODE' : 'Jacket returned to the wardrobe', mood.jacket ? 'Cowbells +2 semitones. Pockets: deep.' : '')
    if (mood.jacket) say('buyMore', 'JACKET UNLOCKED')
  },
  please: () => (sfx.token(12), say('politeness', 'YOU SAID PLEASE')),
  thanks: () => (sfx.token(12), say('politeness', 'YOU SAID THANK YOU')),
  her() {
    sfx.heart()
    timed('her', 8)
    say('her', 'ONE-WORD LAUNCH')
  },
  demon() {
    sfx.demon()
    timed('demon', 8)
    say('demon', 'SUMMONED')
  },
  dance() {
    timed('dance', 16)
    sfx.skip()
    say('dance', 'MADE THEM DANCE')
  },
  fire: () => (sfx.crackle(), say('fire', 'MORE PROFOUND THAN')),
  english: () => (sfx.ui(), say('english', 'NEW LANGUAGE UNLOCKED')),
  toilet: () => (sfx.ui(), say('toilets', 'NO TASK BENEATH HIM')),
  pain: () => (sfx.wrong(), say('pain', 'CHARACTER BUILDING')),
  genius: () => (sfx.fanfare(), say('geniuses', 'DATACENTER CENSUS')),
  ceo: () => (sfx.ui(), say('ceoMath', 'CEO MATH')),
  buy() {
    for (let i = 0; i < 8; i++) setTimeout(() => sfx.token(i), i * 70)
    say('buyMore', 'BULK DISCOUNT')
  },
  strawberry: () => (sfx.wrong(), toast('How many r’s in “strawberry”?', 'The model, confidently: two.')),
  sudo: () => (sfx.wrong(), toast('Permission denied', 'You are not in the boardroom sudoers file.')),
  agi: () => (sfx.fanfare(), toast('AGI ACHIEVED INTERNALLY', 'Update: it was a very large spreadsheet.')),
  vibe: () => (sfx.ui(), toast('VIBE STEERING ENABLED', 'Steering is now 30% vibes. Accuracy not guaranteed.')),
}

export function startEggs() {
  const press = createMatcher(Object.keys(eggs).filter((w) => w !== 'konami'))
  window.addEventListener('keydown', (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
    if (e.target.closest?.('input, textarea, [contenteditable]')) return
    const hit = press(e.key)
    if (hit) eggs[hit]()
  })
  // Five quick clicks on the logo: quote roulette.
  let clicks = []
  document.querySelector('#brand')?.addEventListener('click', () => {
    const t = performance.now()
    clicks = [...clicks.filter((c) => t - c < 1800), t]
    if (clicks.length < 5) return
    clicks = []
    const ids = Object.keys(quotes)
    say(ids[Math.floor(Math.random() * ids.length)], 'QUOTE ROULETTE')
  })
}

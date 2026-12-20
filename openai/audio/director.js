// Watches the game's screens and HUD and decides what you hear: which song, which effect,
// which quote. It reads the DOM main.js already maintains, so gameplay code stays untouched
// apart from the four calls in story/sound.js.
import { duckMusic, isMuted, ready, setMusicLevel, setMuted, unlock } from './engine.js'
import { mood, play } from './music.js'
import * as sfx from './sfx.js'
import { playingOfficial, silence, speak, speakQuote, speaking } from './voice.js'
import { settings } from '../ui/settings.js'
import { clearCards, showQuote } from '../eggs/card.js'
import { startEggs } from '../eggs/index.js'
import { questQuotes, quotes } from '../story/quotes.js'

const $ = (selector) => document.querySelector(selector)
const SONGS = { jensen: 'wall', sammy: 'ram', dario: 'audit' }
const MILESTONES = { 25: 'buyMore', 50: 'geniuses', 75: 'ceoMath' }
const ATTRACT = ['endOfWorld', 'fire', 'english', 'demon', 'thirtyDays']
// Jensen's sourced lines, read out one by one while you drive.
const JENSEN = ['buyMore', 'toilets', 'ceoMath', 'pain', 'thirtyDays']
const JENSEN_FIRST = 9000
const JENSEN_EVERY = 28000

const state = {
  mode: null,
  quest: null,
  result: null,
  combo: 0,
  lastToken: 0,
  announced: new Set(),
  milestones: new Set(),
  heard: new Set(),
  quoteAt: 0,
  low: false,
  sticks: 0,
  prompt: '',
  menuSince: performance.now(),
  attractAt: 0,
  music: null,
  threeD: false,
}

export function questOf(text = '') {
  if (/jensen|firewall|keynote|wall|pose/i.test(text)) return 'jensen'
  if (/sammy|\bram\b|memory|courier/i.test(text)) return 'sammy'
  if (/dario|launch|vote|opus|audit|safety|deadline/i.test(text)) return 'dario'
  return null
}

// Say a real quote: card always, voice only if nobody else is talking. A real recording
// keeps its card until it ends; the game's own quotes wait (typed easter eggs still cut in).
function quote(id, label, { voice = true } = {}) {
  const q = quotes[id]
  if (!q || playingOfficial()) return false
  const card = showQuote(q, { label })
  state.heard.add(id)
  state.quoteAt = performance.now()
  if (voice && !speaking()) speakQuote(id, q, card)
  return true
}

// While driving, Jensen chimes in with a line nobody has said yet this run.
function jensenTalk() {
  const t = performance.now()
  const wait = state.heard.size ? JENSEN_EVERY : JENSEN_FIRST
  if (t - state.quoteAt < wait || speaking()) return
  const id = JENSEN.find((q) => !state.heard.has(q))
  if (id) quote(id, 'JENSEN HUANG, ON THE RECORD')
}

function song() {
  switch (state.mode) {
    case 'menu':
      return 'menu'
    case 'intro':
      return 'intro'
    case 'drive':
      return 'drive'
    case 'briefing':
      return SONGS[state.quest] ?? 'drive'
    case 'challenge':
      // 3D quests (quests/shared/host.js) bring their own soundtrack.
      return state.threeD ? null : (SONGS[state.quest] ?? 'drive')
    case 'results':
      return state.result
    default:
      return null
  }
}

function resetRun() {
  state.announced.clear()
  state.milestones.clear()
  state.heard.clear()
  state.quoteAt = performance.now()
  state.low = false
  state.combo = 0
}

function onMode(next) {
  const prev = state.mode
  if (next === prev) return
  state.mode = next
  if (next !== 'briefing') {
    if (playingOfficial()) silence()
    clearCards()
  }
  if (next === 'intro' || (next === 'drive' && ['menu', 'results', 'intro', 'tutorial', null].includes(prev))) resetRun()
  if (next === 'menu') state.menuSince = performance.now()
  if (next === 'briefing') state.quest = questOf($('#briefing')?.textContent) ?? state.quest
  if (next === 'challenge') {
    state.sticks = 0
    state.prompt = ''
    setTimeout(() => (state.quest = questOf($('#challenge')?.textContent) ?? state.quest))
  }
  if (next === 'results') {
    state.result = null
    setTimeout(results)
  }
  play(song())
}

function results() {
  const heading = $('#heading')?.textContent ?? ''
  if (/hired/i.test(heading)) {
    state.result = 'hired'
    sfx.hired()
    quote('dance', 'CLOSING BELL')
  } else if (/acting/i.test(heading)) {
    state.result = 'hired'
    sfx.fanfare()
    quote('ceoMath', 'CLOSING BELL')
  } else {
    state.result = 'fired'
    sfx.fired()
    quote('endOfWorld', 'CLOSING BELL')
  }
  play(state.result)
}

// Boss intro: when a side-quest gate comes into view, its host gets a quote.
function watchGate() {
  const tag = $('#gate')
  if (!tag || tag.hidden || state.mode !== 'drive') return
  const quest = questOf(tag.textContent)
  if (!quest || state.announced.has(quest) || playingOfficial()) return
  state.announced.add(quest)
  sfx.gate()
  quote(questQuotes[quest], 'INCOMING SIDE QUEST')
}

function watchChallenge() {
  const prompt = $('#challenge .prompt')?.textContent ?? ''
  if (prompt !== state.prompt) {
    if (prompt.startsWith('✓')) sfx.correct()
    if (prompt.startsWith('✗')) sfx.wrong()
    state.prompt = prompt
  }
  const sticks = Number(/^(\d+) \/ 4 sticks/.exec($('#challenge .status')?.textContent ?? '')?.[1] ?? 0)
  if (sticks > state.sticks) sfx.yoink()
  state.sticks = sticks
}

function tick() {
  const levels = {}
  const threeD = state.mode === 'challenge' && !!$('.quest-overlay')
  if (threeD !== state.threeD) {
    state.threeD = threeD
    play(song())
  }
  if (state.mode === 'drive') {
    const kmh = parseFloat($('#speed')?.textContent) || 0
    levels.wind = levels.rattle = Math.min(1, kmh / 100)
    const price = parseFloat(/\$([\d.]+)/.exec($('#price')?.textContent ?? '')?.[1])
    if (price < 70 && !state.low && quote('thirtyDays', 'SHARE PRICE ALERT')) state.low = true
    const tokens = Number(/\d+/.exec($('#tokens')?.textContent ?? '')?.[0] ?? 0)
    for (const [count, id] of Object.entries(MILESTONES))
      if (tokens >= count && !state.milestones.has(count) && quote(id, count + ' AI TOKENS'))
        state.milestones.add(count)
    jensenTalk()
  } else if (state.mode === 'intro') {
    if (mood.cue === 'wake') levels.engine = 0.6
    if (mood.cue === 'flight') {
      levels.engine = 1
      levels.wind = 0.45
    }
    if (mood.cue === 'drop') levels.wind = 0.8
  } else if ((state.mode === 'challenge' && !state.threeD) || state.mode === 'briefing') {
    if (state.quest === 'jensen') {
      const ratio = parseFloat(/scaleX\(([\d.]+)\)/.exec($('#challenge .countdown')?.style.transform ?? '')?.[1])
      levels.rumble = Number.isFinite(ratio) ? 1 - ratio : 0.2
    }
    if (state.quest === 'dario') levels.neon = 1
    if (state.mode === 'challenge') watchChallenge()
  } else if (state.mode === 'menu' && ready()) {
    const t = performance.now()
    if (t - state.menuSince > 25000 && t - state.attractAt > 32000) {
      state.attractAt = t
      quote(ATTRACT[Math.floor(Math.random() * ATTRACT.length)], 'WHILE YOU WAIT')
    }
  }
  sfx.ambience(levels)
  if (!speaking()) duckMusic(false)
  if (state.music !== settings.music) {
    state.music = settings.music
    setMusicLevel(settings.music ? 0.5 : 0)
  }
}

// --- The four calls main.js makes (re-exported by story/sound.js) ---

export function beep(freq) {
  unlock()
  if (freq === undefined) sfx.ui()
  else if (freq === 970) sfx.win()
  else if (freq === 165) sfx.lose()
  else if (freq === 345) sfx.questStart()
  else if (freq >= 680 && freq <= 1040) {
    const t = performance.now()
    state.combo = t - state.lastToken < 900 ? state.combo + 1 : 0
    state.lastToken = t
    sfx.token(state.combo)
  } else sfx.ui()
}

const CUES = {
  crash: sfx.plunge,
  paper: sfx.typewriter,
  call: sfx.phone,
  wake: sfx.tinnitus,
  flight: sfx.gate,
  drop: sfx.landing,
}
export function narrate({ text, id }) {
  unlock()
  mood.cue = id
  CUES[id]?.()
  speak(text, { rate: 1.09, pitch: id === 'wake' || id === 'drop' ? 1.06 : 0.86 })
}

export function soundtrack(clock, green) {
  mood.green = !!green
}

export function toggleMute() {
  setMuted(!isMuted())
  if (isMuted()) silence()
  else {
    unlock()
    sfx.ui()
  }
  return isMuted()
}

// --- Boot ---

function boot() {
  const first = () => unlock()
  window.addEventListener('pointerdown', first, { capture: true })
  window.addEventListener('keydown', first, { capture: true })
  new MutationObserver(() => onMode(document.body.dataset.mode)).observe(document.body, {
    attributes: true,
    attributeFilter: ['data-mode'],
  })
  const gate = $('#gate')
  if (gate) new MutationObserver(watchGate).observe(gate, { attributes: true, childList: true, subtree: true, characterData: true })
  const message = $('#message')
  if (message)
    new MutationObserver(() => {
      if (/bypass/i.test(message.textContent)) sfx.skip()
    }).observe(message, { childList: true, characterData: true, subtree: true })
  setInterval(tick, 120)
  startEggs()
  onMode(document.body.dataset.mode)
}
boot()

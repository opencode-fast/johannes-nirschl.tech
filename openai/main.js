import { settings, mountSettings } from './ui/settings.js'
import { brief, gateLabel } from './ui/briefing.js'
import { cameraInput } from './controls/camera.js'
import { beep, narrate, soundtrack, toggleMute } from './story/sound.js'
import { createRun, drive, settle, CRASH_LOSS, GATES, LENGTH } from './game/run.js'
import { mountChallenge } from './ui/challenge.js'
import { playRagdollTutorial } from './ui/ragdoll.js'
import { hasQuest, mountQuest } from './quests/shared/host.js'
import { recordClose } from './ui/record.js'
import { titles } from './story/cinematic.js'
import { intro, ending, INTRO_END } from './story/script.js'
import { makeScene } from './world/scene.js'

const el = (id) => document.getElementById(id)
const show = (id, on) => (el(id).hidden = !on)
let run = createRun(),
  mode = 'menu',
  time = 0,
  last = 0,
  render,
  task,
  active3dQuest = null,
  activeTutorial = null,
  didShowTutorial = false,
  autoStartTimer = null,
  autoReplayTimer = null,
  noticeUntil = 0
let shot = -1,
  songTime = 0
mountSettings()
const showTitles = titles()
const camera = cameraInput()
const held = new Set()
const modal = el('modal')
const tickers = [
  ['NVDA', '−48.62'],
  ['AMD', '−12.30'],
  ['MSFT', '+3.46'],
  ['META', '−6.81'],
  ['TSLA', '+2.03'],
  ['GOOG', '−7.81'],
  ['AAPL', '+1.32'],
]
el('stocks').innerHTML = tickers
  .map(([symbol, change]) => {
    const up = change.startsWith('+')
    return (
      '<span style="--move:' +
      (up ? '#4af2a8' : '#ff626f') +
      '">' +
      symbol +
      '<svg style="color:var(--move)" viewBox="0 0 60 22"><polyline points="' +
      (up
        ? '0,18 8,14 13,16 22,8 29,14 34,10 41,13 52,4 60,3'
        : '0,3 7,7 13,5 18,13 26,7 34,14 41,11 50,19 54,16 60,20') +
      '"/></svg><i>' +
      change +
      '%</i></span>'
    )
  })
  .join('')

function clearAutoTimers() {
  if (autoStartTimer) {
    clearInterval(autoStartTimer)
    autoStartTimer = null
  }
  if (autoReplayTimer) {
    clearInterval(autoReplayTimer)
    autoReplayTimer = null
  }
}
function screen(next) {
  held.clear()
  clearAutoTimers()
  activeTutorial?.dispose?.()
  activeTutorial = null
  modal.close()
  window.speechSynthesis?.cancel()
  document.body.dataset.mode = mode = next
  document.body.classList.remove('awake')
  time = 0
  shot = -1
  for (const name of ['menu', 'intro', 'drive', 'challenge', 'briefing']) show(name, name === next)
  show('ticker', next === 'menu')
  show('pause', ['drive', 'challenge', 'briefing'].includes(next))
  if (next === 'menu' && render) el('start').querySelector('span').textContent = 'Start run'
  if (next !== 'challenge' && next !== 'dario') {
    task = null
    active3dQuest?.dispose?.()
    active3dQuest = null
    document.body.classList.remove('quest-3d')
  }
  el('message').textContent = ''
  el('gate').hidden = true
}
function panel(label, heading, text, target, buttons) {
  held.clear()
  el('kicker').textContent = label
  el('heading').textContent = heading
  el('description').textContent = text
  el('target').textContent = target
  el('actions').replaceChildren(
    ...buttons.map(([label, action], i) => {
      const button = document.createElement('button')
      button.textContent = label
      button.onclick = action
      if (!i) button.className = 'primary'
      return button
    }),
  )
  modal.showModal()
}
function start() {
  if (!render) return
  clearAutoTimers()
  run = createRun()
  beep()
  if (settings.intro) screen('intro')
  else showTutorialThenRide()
}
function showTutorialThenRide() {
  if (didShowTutorial) {
    ride()
    return
  }
  didShowTutorial = true
  screen('tutorial')
  activeTutorial = playRagdollTutorial({
    duration: 7.5,
    onDone: () => {
      activeTutorial = null
      ride()
    },
  })
}
function home() {
  active3dQuest?.dispose?.()
  active3dQuest = null
  screen('menu')
}
function notice(text) {
  el('message').textContent = text
  noticeUntil = time + 2.6
}
function refreshHud() {
  el('bar').style.width = (run.s / LENGTH) * 100 + '%'
  el('price').textContent = 'NVDA  $' + run.price.toFixed(2)
  el('price').style.color = run.crash ? '#ff304b' : run.green ? '#42ffad' : '#ff6875'
  el('tokens').textContent = '◆  ' + run.count + ' AI'
  el('speed').textContent = Math.round(run.speed * 3.6) + ' km/h'
}
function ride() {
  refreshHud()
  screen('drive')
  notice(
    camera.active
      ? 'Move both hands together to steer'
      : '←  Steer  →   ·   Dodge obstacles  ·  Collect tokens',
  )
}
function pause() {
  if (active3dQuest || modal.open || !['drive', 'intro', 'challenge', 'briefing'].includes(mode)) return
  window.speechSynthesis?.cancel()
  panel('Interview on hold', 'Paused', 'Your shareholders can wait.', '', [
    ['Resume', () => modal.close()],
    ['Main menu', home],
  ])
}
function result() {
  screen('results')
  const [title, copy] = run.crash
    ? ['Off the course', `You collided with ${run.crash.name} and fell off the stock chart.`]
    : ending(run)
  const wins = run.outcomes.filter((o) => o === 'won').length
  const best = recordClose(run.price)
  const replayRun = () => {
    clearAutoTimers()
    run = createRun()
    ride()
  }
  panel(
    'Closing bell  /  $' + run.price.toFixed(2),
    title,
    copy,
    [run.count + ' AI tokens', wins + '/' + GATES.length + ' challenges won', best].filter(Boolean).join('  ·  '),
    [
      ['Race again (8s)', replayRun],
      ['Main menu', home],
    ],
  )
  let left = 8
  const replayBtn = el('actions').querySelector('button')
  autoReplayTimer = setInterval(() => {
    if (mode !== 'results' || !modal.open) {
      clearAutoTimers()
      return
    }
    left -= 1
    if (left <= 0) replayRun()
    else if (replayBtn) replayBtn.textContent = `Race again (${left}s)`
  }, 1000)
}
async function beginTask() {
  const practice = mode === 'menu'
  const questId = practice ? 'dario' : run.active.id
  // The deck handles its own animation, music and pause controls.
  const sceneMode = questId === 'audit' || practice ? 'dario' : 'challenge'
  screen(sceneMode)
  if (hasQuest(questId)) {
    el('challenge').hidden = true
    try {
      const quest = await mountQuest(questId, {
        container: document.body,
        camera,
        muted: el('audio').classList.contains('off'),
        continueLabel: practice ? 'Main menu' : 'Continue run',
        onComplete: (res) => {
          active3dQuest = null
          document.body.classList.remove('quest-3d')
          if (practice) home()
          else resolveQuest(Boolean(res?.won))
        },
        onExit: () => {
          active3dQuest = null
          document.body.classList.remove('quest-3d')
          if (practice) home()
          else resolveQuest(false)
        },
      })
      if (mode !== sceneMode || (!practice && run.active?.id !== questId)) {
        quest.dispose()
        return
      }
      active3dQuest = quest
      document.body.classList.add('quest-3d')
      return
    } catch (err) {
      console.warn('3D quest fallback:', err)
      if (mode !== sceneMode) return
      if (practice) {
        home()
        panel('Dario', 'Deck unavailable', 'Check WebGL 2 and reload to try again.', '', [['OK', home]])
        return
      }
      screen('challenge')
    }
  }
  task = mountChallenge(el('challenge'), questId)
}
function resolveQuest(won) {
  settle(run, won)
  screen('drive')
  refreshHud()
  notice(won ? 'Passed  ·  Stock rally  +$12' : 'Failed  ·  Sell-off  −$9')
  beep(won ? 970 : 165)
}
function update(dt) {
  time += dt
  if (settings.music && (mode === 'drive' || mode === 'challenge'))
    soundtrack((songTime += dt), run.green)
  if (mode === 'intro') {
    if (time >= INTRO_END) {
      showTutorialThenRide()
      return
    }
    const current = intro.findLastIndex((cue) => time >= cue.time)
    showTitles(time, current)
    if (current !== shot) {
      shot = current
      narrate(intro[shot])
    }
  } else if (mode === 'briefing') {
    if (time >= 2.1) beginTask()
  } else if (mode === 'challenge' && task) {
    const outcome = task.tick(dt, camera.read(), time)
    if (outcome !== null) resolveQuest(outcome)
  } else if (mode === 'drive') {
    const cam = camera.read()
    const camHud = el('cam-hud')
    const camOn = Boolean(camera.active)
    camHud.hidden = !camOn
    if (camOn) {
      const liveTracked = Boolean(cam.tracked || cam.softTracked)
      camHud.classList.toggle('tracked', liveTracked)
      el('cam-state').textContent = !camera.ready
        ? 'LOADING CAMERA…'
        : liveTracked
          ? 'HANDS TRACKED'
          : 'SHOW BOTH HANDS'
      el('cam-needle').style.left = 50 + cam.steer * 44 + '%'
    }
    const axis = held.size ? Number(held.has(1)) - Number(held.has(-1)) : cam.steer
    for (const event of drive(run, axis, dt)) {
      if (event === 'token') beep(680 + (run.count % 4) * 120)
      if (event === 'challenge') {
        screen('briefing')
        brief(run.active)
        beep(345)
      }
      if (event === 'skip') notice('Gate bypassed')
      if (event === 'crash') {
        notice('Collision  ·  NVDA −$' + CRASH_LOSS)
        beep(165)
      }
      if (event === 'finish') result()
    }
    if (time >= noticeUntil) el('message').textContent = ''
    refreshHud()
  }
}

function frame(now) {
  const dt = Math.max(0, Math.min(0.06, (now - last) / 1000))
  last = now
  if (mode !== 'dario' && !active3dQuest && (!modal.open || mode === 'results')) {
    update(dt)
    const p = render(mode, time, run, dt)
    if (mode === 'drive' && p) {
      const g = GATES[run.gate]
      const distance = (g?.s ?? LENGTH) - run.s
      const tag = el('gate')
      tag.hidden = Boolean(run.crash) || distance > 180 || distance < 7
      gateLabel(g, distance)
      tag.style.color = g?.color ?? 'white'
      tag.style.left = Math.min(innerWidth - 100, Math.max(100, ((p.x + 1) * innerWidth) / 2)) + 'px'
      tag.style.top = Math.max(125, ((1 - p.y) * innerHeight) / 2) + 'px'
    }
  }
  requestAnimationFrame(frame)
}

el('briefing').onclick = beginTask
el('start').onclick = start
el('dario').onclick = beginTask
el('start-cam').onclick = () => {
  if (!render) return
  if (!camera.active) {
    if (typeof camera.enable === 'function') camera.enable()
    else el('camera').click()
  }
  start()
}
el('skip').onclick = showTutorialThenRide
el('pause').onclick = pause
el('help').onclick = () =>
  panel(
    'Candidate briefing',
    'How to play',
    'Steer with A / D, arrows or touch. For motion controls, tap the camera and move both hands left or right together. Video stays on this device. Dodge amber-marked obstacles, collect gold tokens and drive through glowing gates for a challenge.',
    'Finish at $100 or more to get hired.',
    [['Got it', () => modal.close()]],
  )
el('audio').onclick = () => {
  const muted = toggleMute()
  el('audio').classList.toggle('off', muted)
  el('audio').setAttribute('aria-label', muted ? 'Enable audio' : 'Mute audio')
}
if (!document.fullscreenEnabled) show('full', false)
el('full').onclick = () =>
  document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
const direction = (key) => ({ a: -1, arrowleft: -1, d: 1, arrowright: 1 })[key]
window.addEventListener('keydown', (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey || e.repeat) return
  const k = e.key.toLowerCase(),
    dir = direction(k)
  if (modal.open || el('preferences').open) return
  if (k === 'escape' || k === 'p') {
    e.preventDefault()
    pause()
    return
  }
  if (mode === 'challenge') {
    if (!active3dQuest && task) {
      if (dir && run.active.id !== 'pose') task.input(dir < 0 ? 0 : 1)
      if (/^[123]$/.test(k)) task.input(Number(k) - 1)
    }
    return
  }
  if (mode === 'briefing' && (k === ' ' || k === 'enter')) {
    e.preventDefault()
    beginTask()
    return
  }
  if (mode === 'drive' && dir) held.add(dir)
  if (e.target.closest?.('button')) return
  if (k === 'enter' && mode === 'menu') start()
  else if ((k === ' ' || k === 'enter') && mode === 'intro') {
    e.preventDefault()
    showTutorialThenRide()
  }
})
window.addEventListener('keyup', (e) => held.delete(direction(e.key.toLowerCase())))
window.addEventListener('blur', () => {
  held.clear()
  pause()
})
modal.addEventListener('cancel', (e) => {
  if (mode === 'results') e.preventDefault()
})
// Pausing cuts the narration, so the current intro line plays again on resume.
modal.addEventListener('close', () => {
  if (mode === 'intro') shot = -1
})
for (const b of document.querySelectorAll('.steer')) {
  b.onpointerdown = (e) => {
    b.setPointerCapture(e.pointerId)
    held.add(+b.dataset.dir)
  }
  b.onlostpointercapture = () => held.delete(+b.dataset.dir)
}
try {
  render = await makeScene(document.querySelector('#world canvas'))
  el('start').disabled = false
  el('start-cam').disabled = false
  requestAnimationFrame(frame)
  // Auto-start after a short countdown so players never need to click with the mouse
  let autoLeft = 4
  el('start').querySelector('span').textContent = `Start run (${autoLeft}s)`
  autoStartTimer = setInterval(() => {
    if (mode !== 'menu' || modal.open || el('preferences').open) {
      if (mode !== 'menu') clearAutoTimers()
      return
    }
    autoLeft -= 1
    if (autoLeft <= 0) start()
    else el('start').querySelector('span').textContent = `Start run (${autoLeft}s)`
  }, 1000)
} catch (error) {
  console.error(error)
  el('start').querySelector('span').textContent = 'Reload'
  el('start').disabled = false
  el('start').onclick = () => location.reload()
  document.querySelector('#menu p').textContent = 'Check WebGL 2 and reload the game.'
}

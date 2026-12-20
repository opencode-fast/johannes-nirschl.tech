import { settings } from '../../ui/settings.js'
import { makeDeck } from './deck.js'
import { createGame, createPilot, colors, rounds, bonusStart, bonusEnd } from './game.js'

export const meta = {
  id: 'dario',
  title: 'Alignment Tightrope',
  subtitle: 'Dario  /  Safety deck',
  color: '#ffa782',
  badgeUrl: new URL('./assets/badge.svg', import.meta.url).href,
}

export async function startQuest({ root, studioContainer, hud, input, audio, onFinish }) {
  root.classList.add('dario')
  if (!document.getElementById('dario-styles')) {
    const link = document.createElement('link')
    link.id = 'dario-styles'
    link.rel = 'stylesheet'
    link.href = new URL('./deck.css', import.meta.url)
    document.head.append(link)
  }
  const deck = await makeDeck(studioContainer)
  const g = createGame()
  let pilot = createPilot(settings.sensitivity)
  const q = (sel) => root.querySelector(sel)
  const cam = q('.quest-cam-btn')
  const cameraCaption = q('.quest-cam-status')
  cam.title = 'Motion Lab · Local camera and pose tracking'
  const pause = document.createElement('button')
  pause.className = 'quest-icon-btn'
  pause.title = 'Pause (Esc)'
  pause.textContent = 'Ⅱ'
  cam.after(pause)
  hud.customTop.innerHTML = `
    <div class="quest-dual-meters">${['Safety', 'Hype']
      .map(
        (name, i) => `
      <div class="quest-meter" style="--ink-lane:${colors[i]}">
        <div class="quest-meter-head"><span>${name} <b></b></span><span></span></div>
        <div class="quest-meter-bar"><div class="quest-meter-fill"></div></div>
      </div>`,
      )
      .join('')}
    </div>
    <div class="dispatch" role="status"></div>`
  hud.customBottom.innerHTML = `
    <div class="timing"><div></div><i></i></div>
    <div class="pads">
      <button data-key="KeyA"><kbd>A</kbd> Shield</button>
      <button data-key="Space">Pulse <kbd>Space</kbd></button>
      <button data-key="KeyD">Ship <kbd>D</kbd></button>
    </div>
    <div class="instructions">
      <small>Dario  /  Safety deck</small>
      <h3></h3>
      <p>Keep both meters above zero for ${rounds} rounds. Shield to restore safety or ship to fuel hype. The other meter takes the hit.</p>
      <p>Pick a side, then pulse. Hit gold for a bonus. Turn on CAM for local motion controls.</p>
      <button class="quest-btn-primary"></button>
    </div>`
  const instructions = q('.instructions')
  const begin = instructions.querySelector('button')
  const dispatch = q('.dispatch')
  const meters = [...root.querySelectorAll('.quest-meter')]
  const pads = [...root.querySelectorAll('.pads button')]
  const needle = q('.timing i')
  const zone = q('.timing div')
  zone.style.left = bonusStart * 100 + '%'
  zone.style.width = (bonusEnd - bonusStart) * 100 + '%'
  const guide = instructions.querySelector('p:last-of-type')
  const defaultGuide = guide.textContent
  const hint = q('.quest-hint')
  const scorePill = q('.quest-score-pill')
  const setText = (node, text) => {
    if (node.textContent !== text) node.textContent = text
  }
  for (const pad of pads) pad.onclick = () => input.triggerVirtual(pad.dataset.key)

  let phase,
    t = 0,
    last = 0,
    raf,
    manual = false,
    autoReadyTimer = null
  function clearAutoReady() {
    if (autoReadyTimer) {
      clearInterval(autoReadyTimer)
      autoReadyTimer = null
    }
  }
  function enter(next) {
    const starting = phase === 'ready' && next === 'play'
    clearAutoReady()
    phase = next
    hud.setPhase(next)
    instructions.hidden = next !== 'ready' && next !== 'paused'
    pause.hidden = next !== 'play'
    if (!instructions.hidden) {
      instructions.querySelector('h3').textContent =
        next === 'paused' ? 'Deck paused' : 'One drone. Two deadlines.'
      if (next === 'paused') {
        begin.textContent = 'Resume'
      } else {
        let left = 3
        begin.textContent = `Start round 01 (${left}s)`
        autoReadyTimer = setInterval(() => {
          if (phase !== 'ready') return clearAutoReady()
          left -= 1
          if (left <= 0) enter('play')
          else begin.textContent = `Start round 01 (${left}s)`
        }, 1000)
      }
    }
    input.consumePressed()
    if (!starting) pilot = createPilot(settings.sensitivity)
    last = 0
  }
  enter('cutscene')
  hud.setCutscene('Dario  /  Alignment Tightrope', 'Ship today. Take all the time you need.')
  hud.onSkip(() => enter('ready'))
  pause.onclick = () => enter('paused')
  begin.onclick = () => enter('play')
  const blur = () => {
    if (phase === 'play') enter('paused')
  }
  window.addEventListener('blur', blur)
  const visibility = () => {
    if (document.hidden) blur()
  }
  document.addEventListener('visibilitychange', visibility)
  function display(state) {
    const keyHint = 'A / D or tap a side   ·   Press Space or tap Pulse'
    const motionHint =
      phase === 'ready'
        ? g.lane === null
          ? 'Move both hands left or right at any height'
          : (g.lane === 0 ? 'Shield' : 'Ship') + ' locked   ·   Lift or hold both hands up to start'
        : g.feedback
          ? 'Centre or lower your hands for the next round'
          : g.lane === null
            ? 'Move both hands left for Shield or right for Ship'
            : 'Lift both hands to pulse   ·   Already up? Hold for ½ second'
    const shoulders = state.joints?.[11] && state.joints[12]
    const wrists = state.joints?.[15] && state.joints[16]
    const framing = shoulders
      ? 'Lean back and hold both hands at chest height, elbows apart'
      : 'Face the camera with both shoulders in view'
    if (phase === 'ready') {
      const guidance = !shoulders || !wrists ? framing : motionHint
      setText(guide, state.hasCamera ? guidance : defaultGuide)
    }
    if (state.hasCamera) {
      const visible = state.tracked && shoulders && wrists
      setText(
        hint,
        phase === 'ready'
          ? 'Motion Lab   ·   Keep both yellow wrist markers in view'
          : visible
            ? motionHint
            : framing,
      )
      if (!input.hasExternalCamera && visible) {
        const label = g.lane === null ? 'Aim left or right' : g.lane === 0 ? '← Shield' : 'Ship →'
        setText(cameraCaption, g.feedback ? 'Lower hands' : label)
      }
    } else if (!hint.textContent.includes('unavailable')) setText(hint, keyHint)
    if (phase !== 'play') return
    const f = g.feedback
    setText(
      dispatch,
      !f
        ? g.event.text
        : f.lane === null
          ? 'Missed deadline  /  Both meters hit'
          : (f.perfect ? 'Perfect pulse' : f.lane === 0 ? 'Breach contained' : 'Release shipped') +
            '   +' +
            f.points,
    )
    dispatch.style.color = f ? (colors[f.lane] ?? '#ff8686') : '#fff'
    const score = 'Round ' + (g.round + 1) + ' / ' + rounds + '   ·   ' + g.score + ' pts'
    setText(scorePill, score)
    hud.setTimer((g.limit * (1 - g.progress)).toFixed(1) + 's', 1 - g.progress, g.progress > 0.9)
    meters.forEach((meter, i) => {
      setText(meter.querySelector('b'), g.meters[i] + '%')
      const detail = meter.querySelector('span:last-child')
      setText(detail, f ? '' : g.lane === i ? '+' + g.gain : '−' + g.loss(i) + ' at risk')
      meter.classList.toggle('urgent', !f && g.event.urgent === i && g.lane !== i)
      meter.querySelector('.quest-meter-fill').style.width = g.meters[i] + '%'
      pads[i * 2].setAttribute('aria-pressed', String(g.lane === i))
    })
    needle.style.left = g.progress * 100 + '%'
    pads[1].classList.toggle('gold', g.bonus)
    pads[1].disabled = g.lane === null || !!f
    setText(pads[1].firstChild, g.lane === null ? 'Aim ' : g.bonus ? 'Perfect ' : 'Pulse ')
    pads[0].disabled = pads[2].disabled = !!f
  }
  function frame(now) {
    const dt = last ? Math.min((now - last) / 1000, 0.1) : 0
    last = now
    const keys = input.consumePressed()
    const state = input.state()
    const confirm = keys.has('Space') || (keys.has('Enter') && !root.contains(document.activeElement))
    const escape = keys.has('Escape') || keys.has('KeyP')
    if (phase === 'cutscene') {
      t += dt
      if (t >= 2.6 || confirm || escape) enter('ready')
    } else if (phase === 'play') {
      if (escape) enter('paused')
      else {
        t += dt
        if (settings.music) audio.playBeat(t, 0.4 + g.progress * 0.6, 'dario')
        const motion = pilot(state, now, !g.feedback)
        const left = keys.has('KeyA') || keys.has('ArrowLeft')
        const right = keys.has('KeyD') || keys.has('ArrowRight')
        if (!g.feedback && (left || right)) manual = true
        const lane = left ? 0 : right ? 1 : manual ? null : motion.direction
        if (lane !== null && lane !== g.lane && !g.feedback) audio.sfxLock()
        const feedback = g.tick(dt, lane, confirm || motion.pulse)
        if (feedback) {
          manual = false
          deck.fire(feedback.lane)
          if (feedback.lane === null) audio.sfxCrash()
          else if (feedback.perfect) audio.sfxPass()
          else audio.sfxPickup(g.streak)
        }
        if (g.result) {
          enter('result')
          onFinish(g.result)
          return
        }
      }
    } else if (confirm || (escape && phase === 'paused')) enter('play')
    else if (phase === 'ready') {
      const motion = pilot(state, now)
      if (motion.direction !== null) g.lane = motion.direction
      if (motion.pulse && g.lane !== null) enter('play')
    }
    display(state)
    if (phase !== 'paused') {
      deck.render(g, t, dt, phase === 'cutscene' ? Math.pow(1 - t / 2.6, 2) : 0)
    }
    raf = requestAnimationFrame(frame)
  }
  raf = requestAnimationFrame(frame)
  return {
    dispose() {
      clearAutoReady()
      cancelAnimationFrame(raf)
      window.removeEventListener('blur', blur)
      document.removeEventListener('visibilitychange', visibility)
      pause.remove()
      deck.dispose()
    },
  }
}

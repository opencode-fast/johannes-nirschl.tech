import { createQuestAudio } from './audio.js'
import { createQuestInput } from './input.js'

const QUEST_MAP = {
  pose: () => import('../jensen/index.js'),
  jensen: () => import('../jensen/index.js'),
  ram: () => import('../sammy/index.js'),
  sammy: () => import('../sammy/index.js'),
  audit: () => import('../dario/index.js'),
  dario: () => import('../dario/index.js'),
}

const CSS_ID = 'ai-ceo-quest-css'
const CAM_OPTIN_KEY = 'ai-ceo-quest-cam'

const POSE_LINKS = [
  [11, 12],
  [11, 13], [13, 15], [15, 17], [15, 19], [15, 21],
  [12, 14], [14, 16], [16, 18], [16, 20], [16, 22],
  [11, 23], [12, 24], [23, 24],
  [23, 25], [24, 26], [25, 27], [26, 28],
  [27, 29], [28, 30], [27, 31], [28, 32],
]

function ensureStyles() {
  if (document.getElementById(CSS_ID)) return
  const link = document.createElement('link')
  link.id = CSS_ID
  link.rel = 'stylesheet'
  link.href = new URL('./quest.css', import.meta.url).href
  document.head.appendChild(link)
}

export function hasQuest(id) {
  return Object.prototype.hasOwnProperty.call(QUEST_MAP, id)
}

function makeFallbackBadge(title, accent) {
  const c = document.createElement('canvas')
  c.width = 128
  c.height = 128
  const ctx = c.getContext('2d')
  ctx.fillStyle = '#0c1220'
  ctx.fillRect(0, 0, 128, 128)
  ctx.strokeStyle = accent || '#42ffad'
  ctx.lineWidth = 8
  ctx.strokeRect(8, 8, 112, 112)
  ctx.fillStyle = accent || '#42ffad'
  ctx.font = '700 54px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText((title || '?').slice(0, 1).toUpperCase(), 64, 68)
  return c.toDataURL('image/png')
}

export async function mountQuest(
  questId,
  {
    container = document.body,
    camera = null,
    standalone = false,
    muted = false,
    continueLabel,
    onComplete = null,
    onExit = null,
  } = {},
) {
  const loader = QUEST_MAP[questId]
  if (!loader) throw new Error(`Unknown 3D quest: ${questId}`)
  ensureStyles()

  const mod = await loader()
  const meta = mod.meta || {
    id: questId,
    title: questId.toUpperCase(),
    subtitle: 'SIDE QUEST',
    color: '#42ffad',
    badgeUrl: null,
  }

  const root = document.createElement('div')
  root.className = 'quest-overlay'
  root.dataset.phase = 'cutscene'
  root.style.setProperty('--quest-accent', meta.color || '#42ffad')

  root.innerHTML = `
    <div class="quest-stage"></div>
    <div class="quest-vignette"></div>
    <div class="quest-flash"></div>
    <div class="quest-cinema-top"></div>
    <div class="quest-cinema-bottom"></div>
    <div class="quest-cutscene-caption">
      <small></small>
      <strong></strong>
    </div>
    <button class="quest-skip-pill" type="button">Skip <kbd>Space</kbd></button>
    <div class="quest-hud">
      <div>
        <div class="quest-topbar">
          <div class="quest-identity">
            <img class="quest-badge" alt="${meta.title}" />
            <div>
              <small class="quest-sub"></small>
              <h2 class="quest-title"></h2>
            </div>
          </div>
          <div class="quest-center-stats">
            <div class="quest-stat-row">
              <div class="quest-pill quest-score-pill"></div>
              <div class="quest-pill quest-time-pill"></div>
            </div>
            <div class="quest-timer-track"><div class="quest-timer-fill"></div></div>
          </div>
          <div class="quest-controls-bar">
            <button class="quest-icon-btn quest-cam-btn" type="button" title="Toggle Motion Lab camera" aria-pressed="false">CAM</button>
            <button class="quest-icon-btn quest-mute-btn" type="button" title="Mute / Unmute" aria-pressed="false">SFX</button>
            <button class="quest-icon-btn quest-exit-btn" type="button" title="Exit quest">✕</button>
          </div>
        </div>
        <div class="quest-custom-top"></div>
      </div>
      <div class="quest-bottom">
        <div class="quest-custom-bottom"></div>
        <div class="quest-hint"></div>
      </div>
    </div>
    <div class="quest-callout"></div>
    <div class="quest-cam-pip">
      <video playsinline webkit-playsinline muted autoplay></video>
      <canvas class="quest-cam-canvas"></canvas>
      <div class="quest-cam-status"></div>
    </div>
    <div class="quest-result">
      <div class="quest-result-card">
        <small class="quest-res-kicker"></small>
        <h3 class="quest-res-title"></h3>
        <p class="quest-res-copy"></p>
        <div class="quest-result-stats"></div>
        <div class="quest-result-actions">
          <button class="quest-btn-primary quest-continue-btn" type="button">${standalone ? 'Back to Hub' : 'Continue Run'}</button>
          <button class="quest-btn-secondary quest-retry-btn" type="button">Replay</button>
        </div>
      </div>
    </div>
  `
  const prevOverflow = document.documentElement.style.overflow
  document.documentElement.style.overflow = 'hidden'
  container.appendChild(root)

  const q = (sel) => root.querySelector(sel)
  if (continueLabel) q('.quest-continue-btn').textContent = continueLabel
  const badgeEl = q('.quest-badge')
  badgeEl.onerror = () => {
    badgeEl.onerror = null
    badgeEl.src = makeFallbackBadge(meta.title, meta.color)
  }
  badgeEl.src = meta.badgeUrl || makeFallbackBadge(meta.title, meta.color)
  q('.quest-sub').textContent = meta.subtitle || 'SIDE QUEST'
  q('.quest-title').textContent = meta.title || questId

  const studioContainer = q('.quest-stage')
  const audio = createQuestAudio()
  const input = createQuestInput({
    externalCamera: camera,
    onUnlockAudio: () => audio.unlock(),
  })

  let calloutTimer = null
  let flashTimer = null
  let autoAdvanceTimer = null
  let skipHandlers = []
  let activeInstance = null
  let disposed = false
  let finishedResult = null

  function clearAutoAdvance() {
    if (autoAdvanceTimer) {
      clearInterval(autoAdvanceTimer)
      autoAdvanceTimer = null
    }
  }

  const hud = {
    setPhase(phase) {
      root.dataset.phase = phase
    },
    setCutscene(kicker, headline) {
      q('.quest-cutscene-caption small').textContent = kicker || ''
      q('.quest-cutscene-caption strong').textContent = headline || ''
    },
    onSkip(cb) {
      skipHandlers.push(cb)
    },
    setScore(html) {
      q('.quest-score-pill').innerHTML = html
    },
    setTimer(label, ratio = 1, urgent = false) {
      q('.quest-time-pill').textContent = label
      const fill = q('.quest-timer-fill')
      fill.style.transform = `scaleX(${Math.max(0, Math.min(1, ratio))})`
      fill.style.background = urgent
        ? 'linear-gradient(90deg, #ff385c, #ffaa44)'
        : `linear-gradient(90deg, ${meta.color || '#42ffad'}, #ffffff)`
    },
    setHint(text) {
      q('.quest-hint').textContent = text
    },
    get customTop() {
      return q('.quest-custom-top')
    },
    get customBottom() {
      return q('.quest-custom-bottom')
    },
    callout(text, color = meta.color || '#42ffad', ms = 1100) {
      const el = q('.quest-callout')
      el.textContent = text
      el.style.setProperty('--callout-color', color)
      el.classList.add('visible')
      clearTimeout(calloutTimer)
      calloutTimer = setTimeout(() => el.classList.remove('visible'), ms)
    },
    flash(color = meta.color || '#42ffad', opacity = 0.28, ms = 180) {
      const el = q('.quest-flash')
      el.style.setProperty('--flash-color', color)
      el.style.opacity = String(opacity)
      clearTimeout(flashTimer)
      flashTimer = setTimeout(() => {
        el.style.opacity = '0'
      }, ms)
    },
  }

  const triggerSkip = () => {
    for (const cb of skipHandlers) cb()
  }
  q('.quest-skip-pill').onclick = () => {
    audio.unlock()
    triggerSkip()
  }

  const muteBtn = q('.quest-mute-btn')
  if (muted) {
    audio.setMuted(true)
    muteBtn.setAttribute('aria-pressed', 'true')
    muteBtn.textContent = 'OFF'
  }
  muteBtn.onclick = () => {
    const m = audio.toggleMute()
    muteBtn.setAttribute('aria-pressed', String(m))
    muteBtn.textContent = m ? 'OFF' : 'SFX'
  }

  const camBtn = q('.quest-cam-btn')
  const pip = q('.quest-cam-pip')
  const pipVideo = pip.querySelector('video')
  const pipCanvas = pip.querySelector('.quest-cam-canvas')
  const pipCtx = pipCanvas.getContext('2d')
  const pipStatus = pip.querySelector('.quest-cam-status')

  function syncCamBtn(active) {
    const on = Boolean(active)
    camBtn.setAttribute('aria-pressed', String(on))
    camBtn.textContent = on ? 'CAM ON' : 'CAM'
  }

  function clearCamCanvas() {
    pipCtx.clearRect(0, 0, pipCanvas.width, pipCanvas.height)
    pip.classList.remove('tracked')
  }

  function drawCamSkeleton({ allJoints, joints, steer, tracked, detectedPose, stepsPerSec, cadenceSource }) {
    const w = pipVideo.videoWidth || 320
    const h = pipVideo.videoHeight || 240
    if (pipCanvas.width !== w || pipCanvas.height !== h) {
      pipCanvas.width = w
      pipCanvas.height = h
      pip.style.aspectRatio = `${w}/${h}`
    }
    pipCtx.clearRect(0, 0, w, h)
    pip.classList.toggle('tracked', Boolean(tracked))

    const pts = allJoints || joints || []
    pipCtx.save()
    pipCtx.lineWidth = 2.5
    pipCtx.strokeStyle = tracked ? '#42ffad' : 'rgba(100, 232, 255, 0.55)'
    pipCtx.beginPath()
    for (const [a, b] of POSE_LINKS) {
      if (!pts[a] || !pts[b]) continue
      pipCtx.moveTo(pts[a].x * w, pts[a].y * h)
      pipCtx.lineTo(pts[b].x * w, pts[b].y * h)
    }
    pipCtx.stroke()

    for (let i = 0; i < pts.length; i++) {
      const p = pts[i]
      if (!p) continue
      const isWrist = i === 15 || i === 16
      const isKnee = i === 25 || i === 26
      pipCtx.shadowBlur = isWrist ? 10 : isKnee ? 8 : 0
      pipCtx.shadowColor = isWrist ? '#deff40' : isKnee ? '#42ffad' : 'transparent'
      pipCtx.fillStyle = isWrist ? '#deff40' : isKnee ? '#42ffad' : '#ffffff'
      pipCtx.beginPath()
      pipCtx.arc(p.x * w, p.y * h, isWrist ? 6 : isKnee ? 5 : i < 11 ? 2 : 3.5, 0, Math.PI * 2)
      pipCtx.fill()
    }
    pipCtx.restore()

    if (!tracked) {
      pipStatus.textContent = 'Step into frame'
    } else {
      const parts = []
      if (detectedPose) {
        parts.push(detectedPose.replace('_', ' ').toUpperCase())
      } else {
        parts.push(Math.abs(steer) < 0.12 ? 'CENTER' : steer < 0 ? '← LEFT' : 'RIGHT →')
      }
      if (stepsPerSec > 0.2) {
        parts.push(`${stepsPerSec.toFixed(1)}/s ${cadenceSource === 'arms' ? 'ARMS' : 'KNEES'}`)
      }
      pipStatus.textContent = parts.join(' · ')
    }
  }

  let unsubCamera = null
  if (camera) {
    syncCamBtn(camera.active)
    camBtn.title = 'Motion Lab camera synced from main game'
    if (typeof camera.onChange === 'function') {
      unsubCamera = camera.onChange((active) => syncCamBtn(active))
    }
  }

  let userDismissedCam = false
  let cleanupCamRetry = null
  const clearCamRetry = () => {
    if (cleanupCamRetry) {
      cleanupCamRetry()
      cleanupCamRetry = null
    }
  }
  const armCamRetry = () => {
    if (cleanupCamRetry || userDismissedCam || camera || typeof window === 'undefined') return
    const onGesture = (e) => {
      if (e?.target?.closest?.('.quest-cam-btn')) return
      clearCamRetry()
      if (!disposed && !userDismissedCam && camBtn.getAttribute('aria-pressed') !== 'true') {
        startLocalCam(false)
      }
    }
    window.addEventListener('pointerdown', onGesture, { once: true, capture: true })
    window.addEventListener('keydown', onGesture, { once: true, capture: true })
    cleanupCamRetry = () => {
      window.removeEventListener('pointerdown', onGesture, { capture: true })
      window.removeEventListener('keydown', onGesture, { capture: true })
    }
  }

  async function startLocalCam(fromAuto = false) {
    clearCamRetry()
    if (!fromAuto) userDismissedCam = false
    pip.classList.add('active')
    pipStatus.textContent = 'Starting camera…'
    const ok = await input.enableLocalCamera(
      pipVideo,
      (msg) => {
        if (msg && /unavailable|blocked|HTTPS|No camera|in use/i.test(msg)) {
          pip.classList.remove('tracked')
          clearCamCanvas()
          syncCamBtn(false)
          pipStatus.textContent = msg
          hud.setHint(msg)
          if (fromAuto && /blocked/i.test(msg) && !userDismissedCam && window.isSecureContext) {
            armCamRetry()
          }
        } else if (msg && !pip.classList.contains('tracked')) {
          pipStatus.textContent = msg
        }
      },
      drawCamSkeleton,
    )
    syncCamBtn(Boolean(ok))
    try {
      if (ok) localStorage.setItem(CAM_OPTIN_KEY, '1')
    } catch {
      // Ignore storage errors
    }
    return ok
  }

  function stopLocalCam() {
    userDismissedCam = true
    clearCamRetry()
    input.stopLocalCamera()
    clearCamCanvas()
    pip.classList.remove('active')
    syncCamBtn(false)
    try {
      localStorage.removeItem(CAM_OPTIN_KEY)
    } catch {
      // Ignore storage errors
    }
  }

  pipStatus.style.cursor = 'pointer'
  pipStatus.onclick = () => {
    if (!camera && camBtn.getAttribute('aria-pressed') !== 'true') startLocalCam(false)
  }

  camBtn.onclick = async () => {
    if (camera) {
      if (camera.active) {
        camera.stop?.()
      } else {
        await camera.enable?.()
      }
      syncCamBtn(camera.active)
      return
    }
    const isOn = camBtn.getAttribute('aria-pressed') === 'true'
    if (isOn) {
      stopLocalCam()
    } else {
      await startLocalCam()
    }
  }

  if (!camera) {
    const camParam = typeof location !== 'undefined' ? new URLSearchParams(location.search).get('cam') : null
    if (camParam !== '0') {
      startLocalCam(true)
    }
  }

  function showResult(result) {
    finishedResult = result
    const won = Boolean(result?.won)
    const card = q('.quest-result-card')
    card.style.setProperty('--result-color', won ? '#42ffad' : '#ff4d6d')
    q('.quest-res-kicker').textContent = won ? 'QUEST CLEARED' : 'QUEST FAILED'
    q('.quest-res-title').textContent = result?.title || (won ? 'MARKET RALLY!' : 'SELL-OFF!')
    q('.quest-res-copy').textContent = result?.headline || ''
    const stats = Array.isArray(result?.stats) ? result.stats : []
    q('.quest-result-stats').innerHTML = stats
      .map((s) => `<div class="quest-result-stat"><span>${s.label}</span><strong>${s.value}</strong></div>`)
      .join('')
    hud.setPhase('result')
    audio.sfxFanfare(won)
    clearAutoAdvance()
    if (!standalone) {
      let left = 3
      const btn = q('.quest-continue-btn')
      const baseLabel = continueLabel || 'Continue Run'
      btn.textContent = `${baseLabel} (${left}s)`
      autoAdvanceTimer = setInterval(() => {
        if (disposed || !finishedResult) return clearAutoAdvance()
        left -= 1
        if (left <= 0) {
          clearAutoAdvance()
          const res = finishedResult
          teardown()
          onComplete?.(res)
        } else {
          btn.textContent = `${baseLabel} (${left}s)`
        }
      }, 1000)
    } else {
      let left = 6
      const retryBtn = q('.quest-retry-btn')
      retryBtn.textContent = `Replay (${left}s)`
      autoAdvanceTimer = setInterval(() => {
        if (disposed || !finishedResult) return clearAutoAdvance()
        left -= 1
        if (left <= 0) {
          clearAutoAdvance()
          retryBtn.click()
        } else {
          retryBtn.textContent = `Replay (${left}s)`
        }
      }, 1000)
    }
  }

  function finish(result) {
    if (disposed || finishedResult) return
    showResult(result)
  }

  function teardown() {
    if (disposed) return
    disposed = true
    clearTimeout(calloutTimer)
    clearTimeout(flashTimer)
    clearAutoAdvance()
    clearCamRetry()
    try {
      unsubCamera?.()
    } catch {
      // Ignore camera unsubscribe error
    }
    unsubCamera = null
    try {
      activeInstance?.dispose?.()
    } catch {
      // Ignore cleanup errors
    }
    input.dispose()
    audio.dispose()
    document.documentElement.style.overflow = prevOverflow
    root.remove()
  }

  q('.quest-exit-btn').onclick = () => {
    clearAutoAdvance()
    const res = finishedResult
    teardown()
    if (res) onComplete?.(res)
    else onExit?.()
  }

  q('.quest-continue-btn').onclick = () => {
    clearAutoAdvance()
    const res = finishedResult || { won: false, score: 0, headline: 'Exited quest' }
    teardown()
    onComplete?.(res)
  }

  q('.quest-retry-btn').onclick = async () => {
    clearAutoAdvance()
    q('.quest-retry-btn').textContent = 'Replay'
    finishedResult = null
    skipHandlers = []
    q('.quest-custom-top').innerHTML = ''
    q('.quest-custom-bottom').innerHTML = ''
    try {
      activeInstance?.dispose?.()
    } catch {
      // Ignore
    }
    hud.setPhase('cutscene')
    activeInstance = await mod.startQuest({
      root,
      studioContainer,
      hud,
      input,
      audio,
      meta,
      onFinish: finish,
    })
  }

  try {
    activeInstance = await mod.startQuest({
      root,
      studioContainer,
      hud,
      input,
      audio,
      meta,
      onFinish: finish,
    })
  } catch (err) {
    teardown()
    throw err
  }

  return {
    meta,
    dispose: teardown,
  }
}

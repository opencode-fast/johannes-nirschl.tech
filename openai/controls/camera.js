import { settings } from '../ui/settings.js'
import { createMotionSmoother, interpret, links } from './pose.js'

if (typeof window !== 'undefined') {
  const warm = () => {
    const start = () =>
      import('../lab/tracking.js')
        .then((m) => m.loadTrackingFiles?.())
        .catch(() => {})
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(start, { timeout: 2000 })
    } else {
      setTimeout(start, 800)
    }
  }
  if (document.readyState === 'complete') warm()
  else window.addEventListener('load', warm, { once: true })
}

export function drawPreview(video, canvas, preview, frame) {
  if (!canvas) return
  const ctx = canvas.getContext('2d')
  if (!ctx) return
  const width = video?.videoWidth || 640
  const height = video?.videoHeight || 480
  if (canvas.width !== width || canvas.height !== height) {
    canvas.width = width
    canvas.height = height
    if (preview) preview.style.aspectRatio = width + '/' + height
  }
  ctx.clearRect(0, 0, width, height)
  const points = frame?.allJoints ?? frame?.joints ?? []
  if (!points.length) return

  ctx.save()
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'

  // Full skeleton links in bright cyan with subtle glow
  ctx.lineWidth = 3
  ctx.strokeStyle = '#64e8ff'
  ctx.shadowColor = '#64e8ff'
  ctx.shadowBlur = 8
  ctx.beginPath()
  for (const [a, b] of links) {
    const pa = points[a]
    const pb = points[b]
    if (!pa || !pb) continue
    ctx.moveTo(pa.x * width, pa.y * height)
    ctx.lineTo(pb.x * width, pb.y * height)
  }
  ctx.stroke()

  // Live steering center/offset bar connecting wrists when both are visible
  const lw = points[15]
  const rw = points[16]
  if (lw && rw) {
    const lwx = lw.x * width
    const lwy = lw.y * height
    const rwx = rw.x * width
    const rwy = rw.y * height
    const midX = (lwx + rwx) / 2
    const midY = (lwy + rwy) / 2
    const centerX = width / 2

    ctx.shadowColor = '#deff40'
    ctx.shadowBlur = 10
    ctx.strokeStyle = 'rgba(222, 255, 64, 0.55)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(lwx, lwy)
    ctx.lineTo(rwx, rwy)
    ctx.stroke()

    // Center reference tick + live steer offset bar
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)'
    ctx.lineWidth = 1.5
    ctx.beginPath()
    ctx.moveTo(centerX, midY - 9)
    ctx.lineTo(centerX, midY + 9)
    ctx.stroke()

    ctx.strokeStyle = '#deff40'
    ctx.lineWidth = 4
    ctx.beginPath()
    ctx.moveTo(centerX, midY)
    ctx.lineTo(midX, midY)
    ctx.stroke()
  }

  const runningActive = Boolean(frame?.step !== null && frame?.step !== undefined) || (frame?.stepsPerSec ?? 0) > 0.25

  // All 33 tracked points: face dots, body nodes, highlighted wrists & knees
  for (let i = 0; i < points.length; i++) {
    const p = points[i]
    if (!p) continue
    const x = p.x * width
    const y = p.y * height
    const isWrist = i === 15 || i === 16
    const isKnee = i === 25 || i === 26

    if (isWrist) {
      ctx.shadowColor = '#deff40'
      ctx.shadowBlur = 12
      ctx.strokeStyle = '#deff40'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(x, y, 11, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = '#deff40'
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, Math.PI * 2)
      ctx.fill()
      continue
    }

    if (isKnee && runningActive) {
      const lifted = (i === 25 && frame?.step === 0) || (i === 26 && frame?.step === 1)
      const kneeColor = lifted ? '#ff4fd8' : '#42ffad'
      ctx.shadowColor = kneeColor
      ctx.shadowBlur = 12
      ctx.strokeStyle = kneeColor
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.arc(x, y, 10, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillStyle = kneeColor
      ctx.beginPath()
      ctx.arc(x, y, 4, 0, Math.PI * 2)
      ctx.fill()
      continue
    }

    if (i < 11) {
      ctx.shadowBlur = 0
      ctx.fillStyle = '#d6f9ff'
      ctx.beginPath()
      ctx.arc(x, y, 2.2, 0, Math.PI * 2)
      ctx.fill()
    } else {
      ctx.shadowColor = '#64e8ff'
      ctx.shadowBlur = 6
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(x, y, 4.5, 0, Math.PI * 2)
      ctx.fill()
      ctx.strokeStyle = '#64e8ff'
      ctx.lineWidth = 1.5
      ctx.stroke()
    }
  }

  ctx.restore()
}

function describeCameraError(err) {
  if (typeof window !== 'undefined' && (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia)) {
    return 'Camera needs HTTPS or localhost'
  }
  const name = err?.name || ''
  const msg = String(err?.message || '').trim()
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return 'Camera blocked · allow in browser'
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return 'No camera found · use keys or touch'
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return 'Camera in use by another app'
  }
  if (/Missing tracker file/i.test(msg)) {
    return msg + ' · run from repo root'
  }
  if (/DecompressionStream/i.test(msg)) {
    return 'Update browser for Motion Lab'
  }
  if (/did not answer|timed out|abort/i.test(msg)) {
    return 'Tracker timed out · click to retry'
  }
  if (msg) {
    return 'Camera: ' + msg.slice(0, 48)
  }
  return 'Camera unavailable · click to retry'
}

export function cameraInput() {
  const button = document.querySelector('#camera')
  const preview = document.querySelector('#preview')
  const video = preview.querySelector('video')
  const caption = preview.querySelector('output')
  const canvas = preview.querySelector('canvas')
  const smoother = createMotionSmoother()
  const stopped = { ...interpret(), stepsPerSec: 0, runSpeed: 0, cadenceSource: null, cameraDash: false }
  const listeners = new Set()

  let latest = stopped
  let tracker = null
  let session = 0
  let lastSeen = 0
  let active = false
  let ready = false
  let backend = null
  let status = ''
  let pendingEnable = null
  let userDismissed = false
  let cleanupGestureRetry = null

  function clearGestureRetry() {
    if (cleanupGestureRetry) {
      cleanupGestureRetry()
      cleanupGestureRetry = null
    }
  }

  function armGestureRetry() {
    if (cleanupGestureRetry || userDismissed || typeof window === 'undefined') return
    const onGesture = (e) => {
      if (e?.target?.closest?.('#camera, #preview button')) return
      clearGestureRetry()
      if (!active && !userDismissed) enable()
    }
    window.addEventListener('pointerdown', onGesture, { once: true, capture: true })
    window.addEventListener('keydown', onGesture, { once: true, capture: true })
    cleanupGestureRetry = () => {
      window.removeEventListener('pointerdown', onGesture, { capture: true })
      window.removeEventListener('keydown', onGesture, { capture: true })
    }
  }

  function notify() {
    const state = { active, ready, backend, status }
    for (const cb of listeners) {
      try {
        cb(active, state)
      } catch {}
    }
  }

  function setStatus(nextStatus, nextCaption = nextStatus) {
    status = nextStatus
    caption.textContent = nextCaption
  }

  function resolvePending(ok) {
    if (pendingEnable) {
      const resolve = pendingEnable
      pendingEnable = null
      resolve(ok)
    }
  }

  function stop(message = '') {
    const wasActive = active
    session++
    active = false
    ready = false
    backend = null
    tracker?.stop()
    tracker = null
    smoother.reset()
    latest = stopped
    button.setAttribute('aria-pressed', 'false')
    button.title = 'Enable local camera controls'
    preview.classList.remove('is-tracking')
    setStatus(message, message)
    preview.hidden = !message
    drawPreview(video, canvas, preview, stopped)
    resolvePending(false)
    if (wasActive) notify()
  }

  function enable({ fromAuto = false } = {}) {
    if (active && ready) return Promise.resolve(true)
    clearGestureRetry()
    if (!fromAuto) userDismissed = false
    const token = ++session
    const wasActive = active
    active = true
    ready = false
    backend = null
    smoother.reset()
    button.setAttribute('aria-pressed', 'true')
    button.title = 'Stop camera'
    preview.hidden = false
    preview.classList.remove('is-tracking')
    setStatus('Allow camera in browser…')
    if (!wasActive) notify()

    resolvePending(false)
    return new Promise((resolve) => {
      pendingEnable = resolve

      const onPlaying = () => {
        if (token === session && !ready) {
          setStatus('Loading Motion Lab GPU/CPU…')
        }
      }
      video.addEventListener('playing', onPlaying, { once: true })

      function fail(err) {
        if (err) console.error('[Motion Lab camera error]', err)
        video.removeEventListener('playing', onPlaying)
        if (session === token) {
          const isDenied = err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError'
          stop(describeCameraError(err))
          // If a strict browser (e.g. Safari/mobile) suppressed the load-time auto-prompt,
          // retry once on the player's first interaction unless they dismissed the camera.
          if (fromAuto && isDenied && !userDismissed && window.isSecureContext) {
            armGestureRetry()
          }
        } else {
          resolve(false)
        }
      }

      import('../lab/tracking.js')
        .then(({ startTracker }) => {
          if (token !== session) {
            video.removeEventListener('playing', onPlaying)
            resolve(false)
            return
          }
          tracker = startTracker(
            video,
            (nextBackend) => {
              if (token !== session) return
              ready = true
              backend = nextBackend
              preview.classList.add('is-tracking')
              setStatus(`Camera live (${nextBackend})`, `Tracking (${nextBackend})`)
              notify()
              resolvePending(true)
            },
            ({ landmarks }) => {
              if (token !== session) return
              const rawFrame = interpret(landmarks[0])
              rawFrame.steer = Math.min(1, Math.max(-1, rawFrame.steer * settings.sensitivity))
              latest = smoother.update(rawFrame, performance.now() / 1000)
              lastSeen = performance.now()
              drawPreview(video, canvas, preview, latest)
              caption.textContent =
                latest.pose !== null
                  ? ['T pose', 'Y pose', 'Flamingo'][latest.pose]
                  : !latest.tracked
                    ? 'Show both hands'
                    : document.body.dataset.mode === 'drive'
                      ? Math.abs(latest.steer) < 0.1
                        ? 'Centred'
                        : latest.steer < 0
                          ? '← Left'
                          : 'Right →'
                      : latest.handsThrust || latest.cameraDash
                        ? '⚡ Boost!'
                        : latest.stepsPerSec >= 0.8
                          ? `${latest.stepsPerSec.toFixed(1)} steps/s`
                          : Math.abs(latest.steer) < 0.1
                            ? 'Centred'
                            : latest.steer < 0
                              ? '← Left'
                              : 'Right →'
            },
            fail,
          )
        })
        .catch(fail)
    })
  }

  function toggle() {
    if (active) {
      stop()
      return Promise.resolve(false)
    }
    return enable()
  }

  function onChange(cb) {
    listeners.add(cb)
    return () => listeners.delete(cb)
  }

  // Clickable caption lets the user immediately retry if the browser blocked the auto-prompt
  caption.style.cursor = 'pointer'
  caption.title = 'Click to retry camera access'
  caption.onclick = () => {
    if (!active) enable()
  }

  preview.querySelector('button').onclick = () => {
    userDismissed = true
    clearGestureRetry()
    stop()
  }
  button.onclick = () => {
    if (active) {
      userDismissed = true
      clearGestureRetry()
      stop()
      return Promise.resolve(false)
    }
    userDismissed = false
    return enable()
  }
  window.addEventListener('pagehide', () => {
    clearGestureRetry()
    stop()
  })

  // Request camera access every time the app opens (unless explicitly disabled via ?cam=0)
  if (typeof location !== 'undefined' && new URLSearchParams(location.search).get('cam') !== '0') {
    const autoPrompt = () => {
      if (!active && !userDismissed) enable({ fromAuto: true })
    }
    if (document.readyState === 'complete') setTimeout(autoPrompt, 150)
    else window.addEventListener('load', () => setTimeout(autoPrompt, 150), { once: true })
  }

  return {
    enable,
    stop,
    toggle,
    onChange,
    read: () => (active && performance.now() - lastSeen < 650 ? latest : stopped),
    get active() {
      return active
    },
    get ready() {
      return ready
    },
    get backend() {
      return backend
    },
    get status() {
      return status
    },
  }
}

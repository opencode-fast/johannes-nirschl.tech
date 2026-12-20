// Unified keyboard, touch/virtual button, and Motion Lab full-body pose input

const clamp = (v, lo = -1, hi = 1) => Math.max(lo, Math.min(hi, v))
const clamp01 = (v) => clamp(v, 0, 1)
const avg = (a, b) => (a + b) / 2

/**
 * Evaluates normalized MediaPipe 33-landmark pose scores (0..1) for all 5 Jensen keynote poses.
 * Expects mirrored joints [{x, y} | null] from Motion Lab or externalCamera.read().
 */
export function evaluateJensenPoses(joints) {
  const scores = {
    jacket_t: 0,
    chip_y: 0,
    flamingo: 0,
    throttle_squat: 0,
    gpu_split: 0,
  }
  if (!joints || joints.length < 13) return { scores, detectedPose: null, confidence: 0 }

  const nose = joints[0]
  const ls = joints[11]
  const rs = joints[12]
  const le = joints[13]
  const re = joints[14]
  const lw = joints[15]
  const rw = joints[16]
  const lh = joints[23]
  const rh = joints[24]
  const lk = joints[25]
  const rk = joints[26]
  const la = joints[27]
  const ra = joints[28]

  if (!ls || !rs) {
    return { scores, detectedPose: null, confidence: 0 }
  }

  const shoulderY = avg(ls.y, rs.y)
  const shoulderCenterX = avg(ls.x, rs.x)
  const width = Math.max(0.08, Math.abs(ls.x - rs.x))
  const hasHips = Boolean(lh && rh)
  const torso = hasHips
    ? Math.max(0.09, avg(lh.y, rh.y) - shoulderY)
    : Math.max(0.11, width * 1.45)
  const hipY = hasHips ? avg(lh.y, rh.y) : shoulderY + torso

  const hasWrists = Boolean(lw && rw)

  // Always evaluate Power Crouch (works even when wrists dip below the bottom of a laptop camera!)
  const avgWristY = hasWrists ? avg(lw.y, rw.y) : le && re ? avg(le.y, re.y) + torso * 0.3 : shoulderY + torso * 0.8
  const handsLow = clamp01((avgWristY - shoulderY) / (torso * 0.52))
  const handsNotHigh =
    hasWrists ? 1 - clamp01((shoulderY - Math.min(lw.y, rw.y)) / (torso * 0.25)) : 1
  if (hasHips && lk && rk) {
    const thighLen = avg(lk.y, rk.y) - hipY
    const squatComp = clamp01(1 - (thighLen / torso - 0.32) / 0.48)
    const wideStance = la && ra ? clamp01((Math.abs(la.x - ra.x) / width - 0.75) / 0.85) : 0.4
    scores.throttle_squat = clamp01((squatComp * 0.62 + handsLow * 0.23 + wideStance * 0.15) * handsNotHigh)
  } else {
    // On a laptop webcam, normal sitting puts shoulders around y=0.42–0.58; ducking pushes them > 0.60
    const shoulderDrop = clamp01((shoulderY - 0.58) / 0.18)
    const noseDrop = nose ? clamp01((nose.y - 0.44) / 0.2) : shoulderDrop
    const crouchDrop = avg(shoulderDrop, noseDrop)
    const wristsDropped = !hasWrists ? 0.2 : 0
    scores.throttle_squat = clamp01((crouchDrop * 0.72 + handsLow * 0.28 + wristsDropped) * handsNotHigh)
  }

  if (!hasWrists) {
    let detectedPose = null
    let confidence = 0
    for (const [id, score] of Object.entries(scores)) {
      if (score > confidence) {
        confidence = score
        detectedPose = id
      }
    }
    if (confidence < 0.5) detectedPose = null
    return { scores, detectedPose, confidence }
  }

  const armSpan = Math.abs(lw.x - rw.x) / width

  // Shoulder-to-wrist angles (works robustly even on low/upward-angled laptop webcams!)
  // dy > 0 means wrist is ABOVE shoulder; ratio = dy / dx = tan(elevation angle).
  const lDx = Math.max(0.02, Math.abs(lw.x - ls.x))
  const rDx = Math.max(0.02, Math.abs(rw.x - rs.x))
  const lDy = shoulderY - lw.y
  const rDy = shoulderY - rw.y
  const lAngle = Math.atan2(lDy, lDx) * (180 / Math.PI) // 0° = straight out horizontal, +90° = straight up
  const rAngle = Math.atan2(rDy, rDx) * (180 / Math.PI)
  const bothOutWide = armSpan >= 1.25

  // 1) T-Pose GPU Wings (both arms extended wide near horizontal: -32° .. +44° handles upward-angled webcams!)
  const lFlat = 1 - clamp01(Math.max(0, Math.abs(lAngle - 8) - 22) / 34)
  const rFlat = 1 - clamp01(Math.max(0, Math.abs(rAngle - 8) - 22) / 34)
  const spanT = clamp01((armSpan - 1.15) / 0.85)
  const notSteepY = 1 - clamp01((Math.min(lAngle, rAngle) - 36) / 22)
  scores.jacket_t = clamp01((spanT * 0.42 + lFlat * 0.29 + rFlat * 0.29) * notSteepY)

  // 2) Victory Y Keynote (both arms angled steeply upward: > ~42°, not a wide flat T-pose!)
  const lUpY = clamp01((lAngle - 28) / 30)
  const rUpY = clamp01((rAngle - 28) / 30)
  const yHeight = clamp01((Math.min(lDy, rDy) - torso * 0.18) / (torso * 0.36))
  const highY = clamp01(avg(lUpY, rUpY) * 0.65 + yHeight * 0.35)
  scores.chip_y = clamp01(highY * (0.85 + 0.15 * clamp01((armSpan - 0.5) / 0.8)))

  // 3) Flamingo Stock Balance (one arm steeply up, opposite arm held near horizontal + optional raised knee)
  const lUpROut = clamp01((lAngle - 32) / 28) * (1 - clamp01(Math.abs(rAngle - 5) / 38))
  const rUpLOut = clamp01((rAngle - 32) / 28) * (1 - clamp01(Math.abs(lAngle - 5) / 38))
  const flamingoArms = Math.max(lUpROut, rUpLOut)
  if (lk && rk) {
    const kneeDiff = clamp01(Math.abs(lk.y - rk.y) / (torso * 0.35))
    scores.flamingo = clamp01(flamingoArms * 0.56 + kneeDiff * 0.44)
  } else {
    const wideOut = clamp01((armSpan - 1.0) / 0.8)
    scores.flamingo = clamp01(flamingoArms * 0.72 + wideOut * 0.28)
  }

  // 4) Blackwell Chip Reveal (one arm steeply up holding chip, opposite arm clearly LOWER than horizontal)
  const lChip = lAngle > 24 && rAngle < -10 ? Math.sqrt(clamp01((lAngle - 20) / 34) * clamp01((-rAngle - 8) / 34)) : 0
  const rChip = rAngle > 24 && lAngle < -10 ? Math.sqrt(clamp01((rAngle - 20) / 34) * clamp01((-lAngle - 8) / 34)) : 0
  const lean = hasHips
    ? clamp01(Math.abs(shoulderCenterX - avg(lh.x, rh.x)) / (width * 0.4))
    : nose
      ? clamp01(Math.abs(nose.x - shoulderCenterX) / (width * 0.28))
      : 0.3
  const wideDiag = bothOutWide ? 1 : clamp01((armSpan - 0.8) / 0.8)
  scores.gpu_split = clamp01(Math.max(lChip, rChip) * 0.72 + wideDiag * 0.14 + lean * 0.14)

  let detectedPose = null
  let confidence = 0
  for (const [id, score] of Object.entries(scores)) {
    if (score > confidence) {
      confidence = score
      detectedPose = id
    }
  }
  if (confidence < 0.48) detectedPose = null
  return { scores, detectedPose, confidence }
}

function mirrorRawLandmarks(raw, minVis = 0.45) {
  return (raw ?? []).map((p) =>
    p && (p.visibility ?? 1) >= minVis && (p.presence ?? 1) >= minVis ? { x: 1 - p.x, y: p.y } : null,
  )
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
    return 'No camera found · Using keyboard'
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
    return 'Tracker timed out · click CAM'
  }
  if (msg) {
    return 'Camera: ' + msg.slice(0, 48)
  }
  return 'Camera unavailable · Using keyboard'
}

export function createQuestInput({ externalCamera = null, onUnlockAudio = null } = {}) {
  const held = new Set()
  const pressed = new Set()
  const virtual = new Set()

  // Running-on-the-spot cadence detector
  const stepTimestamps = []
  let lastKneeSide = null
  let lastStepAt = 0
  let runSpeed = 0
  let stepsPerSec = 0
  let cadenceSource = null

  // Real-camera EMA steer + Dive Snatch / Dash gesture detector
  let smoothSteer = 0
  let lastValidSteer = 0
  let lastSteerAt = -10
  let prevWristAvgY = null
  let prevWristTime = 0
  let lastCameraDashAt = -10

  // Optional standalone Motion Lab webcam session
  let localTracker = null
  let localVideo = null
  let localActive = false
  let localLatest = null
  let localLastSeen = 0
  let onStatusChange = null
  let cameraStatus = externalCamera
    ? externalCamera.active
      ? 'Camera synced · Full-body ready'
      : 'Camera off · Keyboard ready'
    : 'Camera off · Keyboard ready'

  // Eagerly preload tracker files in standalone mode so CAM starts fast
  if (!externalCamera) {
    const modUrl = new URL('../../lab/tracking.js', import.meta.url).href
    import(modUrl)
      .then((m) => m.loadTrackingFiles?.())
      .catch(() => {})
  }

  const mapKey = (e) => {
    const code = e.code
    if (code) return code
    return e.key
  }

  const onKeyDown = (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return
    onUnlockAudio?.()
    const code = mapKey(e)
    if (
      [
        'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space',
        'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyQ', 'KeyE', 'KeyF',
        'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5',
      ].includes(code)
    ) {
      e.preventDefault()
    }
    if (!held.has(code)) pressed.add(code)
    held.add(code)
  }

  const onKeyUp = (e) => {
    held.delete(mapKey(e))
  }

  const onBlur = () => {
    held.clear()
    virtual.clear()
  }

  const onPointerDown = () => {
    onUnlockAudio?.()
  }

  window.addEventListener('keydown', onKeyDown, { passive: false })
  window.addEventListener('keyup', onKeyUp)
  window.addEventListener('blur', onBlur)
  window.addEventListener('pointerdown', onPointerDown)

  function recordStep(side, nowSec, source = 'knees') {
    if (side === null || side === undefined) return
    if (side !== lastKneeSide && nowSec - lastStepAt > 0.085) {
      lastKneeSide = side
      lastStepAt = nowSec
      cadenceSource = source
      stepTimestamps.push(nowSec)
    }
  }

  function updateCadence(joints, extStep, nowSec) {
    if (extStep !== null && extStep !== undefined) {
      recordStep(extStep, nowSec, 'knees')
    } else if (joints && joints[11] && joints[12]) {
      const hasHips = Boolean(joints[23] && joints[24])
      const torso = hasHips
        ? Math.max(0.08, avg(joints[23].y, joints[24].y) - avg(joints[11].y, joints[12].y))
        : Math.max(0.11, Math.abs(joints[11].x - joints[12].x) * 1.45)

      let kneeStepped = false
      if (joints[25] && joints[26]) {
        const diff = joints[25].y - joints[26].y
        if (Math.abs(diff) > 0.14 * torso) {
          recordStep(diff < 0 ? 0 : 1, nowSec, 'knees')
          kneeStepped = true
        }
      }
      if (!kneeStepped && joints[15] && joints[16] && (cadenceSource !== 'knees' || nowSec - lastStepAt > 0.45)) {
        const armDiff = joints[15].y - joints[16].y
        if (Math.abs(armDiff) > 0.2 * torso) {
          recordStep(armDiff < 0 ? 0 : 1, nowSec, 'arms')
        }
      }
    }
    while (stepTimestamps.length && nowSec - stepTimestamps[0] > 1.25) {
      stepTimestamps.shift()
    }
    // Require at least 2 alternating transitions so a single pose change doesn't show fake steps/s
    stepsPerSec = stepTimestamps.length >= 2 ? stepTimestamps.length / 1.25 : 0
    const target = clamp01((stepsPerSec - 0.5) / 4.2)
    runSpeed += (target - runSpeed) * 0.28
    if (nowSec - lastStepAt > 0.9 && stepTimestamps.length === 0) {
      runSpeed *= 0.85
      if (nowSec - lastStepAt > 1.25) cadenceSource = null
    }
  }

  function detectCameraDash(joints, nowSec) {
    if (!joints || !joints[11] || !joints[12] || !joints[15] || !joints[16]) {
      prevWristAvgY = null
      return false
    }
    const ls = joints[11]
    const rs = joints[12]
    const lw = joints[15]
    const rw = joints[16]
    const lh = joints[23]
    const rh = joints[24]
    const shoulderY = avg(ls.y, rs.y)
    const width = Math.max(0.08, Math.abs(ls.x - rs.x))
    const torso =
      lh && rh
        ? Math.max(0.09, avg(lh.y, rh.y) - shoulderY)
        : Math.max(0.11, width * 1.45)

    const wristAvgY = avg(lw.y, rw.y)
    const wristDist = Math.hypot(lw.x - rw.x, lw.y - rw.y)
    const clapBurst =
      lw.y < shoulderY + torso * 0.25 &&
      rw.y < shoulderY + torso * 0.25 &&
      wristDist < width * 0.65

    let upwardSurge = false
    if (prevWristAvgY !== null && nowSec > prevWristTime && nowSec - prevWristTime < 0.25) {
      const dt = nowSec - prevWristTime
      const upwardVel = (prevWristAvgY - wristAvgY) / dt
      if (upwardVel > torso * 2.2 && wristAvgY < shoulderY + torso * 0.35) {
        upwardSurge = true
      }
    }
    prevWristAvgY = wristAvgY
    prevWristTime = nowSec

    if ((clapBurst || upwardSurge) && nowSec - lastCameraDashAt >= 0.75) {
      lastCameraDashAt = nowSec
      return true
    }
    return false
  }

  function updateStatus(msg) {
    cameraStatus = msg
    onStatusChange?.(msg)
  }

  async function enableLocalCamera(videoEl, statusCb, frameCb = null) {
    onStatusChange = statusCb
    if (externalCamera) {
      updateStatus('Using active Motion Lab camera')
      return true
    }
    if (localActive) return true
    localActive = true
    localVideo = videoEl
    updateStatus('Starting local Motion Lab tracker…')
    try {
      const modUrl = new URL('../../lab/tracking.js', import.meta.url).href
      const { startTracker } = await import(modUrl)
      if (!localActive) return false
      localTracker = startTracker(
        videoEl,
        () => {},
        ({ landmarks }) => {
          if (!localActive) return
          const raw = landmarks?.[0]
          const joints = mirrorRawLandmarks(raw, 0.45)
          const allJoints = mirrorRawLandmarks(raw, 0.3)
          let steer = 0
          let tracked = false
          const nose = joints[0]
          const ls = joints[11]
          const rs = joints[12]
          const lw = joints[15]
          const rw = joints[16]
          const lh = joints[23]
          const rh = joints[24]
          if (ls && rs && lw && rw) {
            const c = avg(ls.x, rs.x)
            const w = Math.max(0.08, Math.abs(ls.x - rs.x))
            const shift = (avg(lw.x, rw.x) - c) / w
            steer = clamp(Math.sign(shift) * Math.max(0, Math.abs(shift) - 0.11) * 2.1)
            tracked = true
          } else if (ls && rs) {
            const w = Math.max(0.08, Math.abs(ls.x - rs.x))
            if (lh && rh) {
              const leanShift = (avg(ls.x, rs.x) - avg(lh.x, rh.x)) / w
              steer = clamp(Math.sign(leanShift) * Math.max(0, Math.abs(leanShift) - 0.08) * 2.4)
              tracked = true
            } else if (nose) {
              const leanShift = (nose.x - avg(ls.x, rs.x)) / w
              steer = clamp(Math.sign(leanShift) * Math.max(0, Math.abs(leanShift) - 0.08) * 2.2)
              tracked = true
            }
          }
          const poseEval = evaluateJensenPoses(allJoints || joints)
          localLatest = { joints, allJoints, steer, tracked, pose: poseEval.detectedPose, step: null }
          localLastSeen = performance.now()
          const msg = tracked ? 'Camera active · Full-body ready' : 'Step into frame to track'
          updateStatus(msg)
          frameCb?.({
            joints,
            allJoints,
            steer,
            tracked,
            poseScores: poseEval.scores,
            detectedPose: poseEval.detectedPose,
            stepsPerSec,
            cadenceSource,
          })
        },
        (err) => {
          if (err) console.error('[Motion Lab quest camera error]', err)
          stopLocalCamera()
          updateStatus(describeCameraError(err))
        },
      )
      return true
    } catch (err) {
      console.error('[Motion Lab quest camera error]', err)
      stopLocalCamera()
      updateStatus(describeCameraError(err))
      return false
    }
  }

  function stopLocalCamera() {
    localActive = false
    try {
      localTracker?.stop()
    } catch {
      // Ignore tracker stop error
    }
    localTracker = null
    localLatest = null
    if (localVideo) {
      localVideo.srcObject = null
      localVideo = null
    }
    updateStatus('Camera off · Keyboard ready')
  }

  function isDown(code) {
    return held.has(code) || virtual.has(code)
  }

  function setVirtual(code, active) {
    if (active) {
      if (!virtual.has(code)) pressed.add(code)
      virtual.add(code)
    } else {
      virtual.delete(code)
    }
  }

  function triggerVirtual(code) {
    pressed.add(code)
  }

  function readCameraFrame() {
    if (externalCamera && typeof externalCamera.read === 'function') {
      return externalCamera.read()
    }
    if (localActive && localLatest && performance.now() - localLastSeen < 650) {
      return localLatest
    }
    return null
  }

  function state() {
    const nowSec = performance.now() / 1000
    const cam = readCameraFrame()
    const joints = cam?.joints ?? null
    const allJoints = cam?.allJoints ?? joints
    const tracked = Boolean(cam?.tracked)
    updateCadence(allJoints || joints, cam?.step ?? null, nowSec)
    const poseEval = evaluateJensenPoses(allJoints || joints)
    let cameraDash = tracked ? detectCameraDash(joints, nowSec) : false
    if (!cameraDash && cam?.cameraDash && nowSec - lastCameraDashAt >= 0.75) {
      lastCameraDashAt = nowSec
      cameraDash = true
    }

    if (tracked || cam?.softTracked) {
      const targetSteer = tracked ? (cam?.steer ?? 0) : (cam?.softSteer ?? 0)
      lastValidSteer = targetSteer
      lastSteerAt = nowSec
      smoothSteer += (targetSteer - smoothSteer) * 0.3
      if (Math.abs(smoothSteer) < 0.01 && targetSteer === 0) smoothSteer = 0
    } else if (nowSec - lastSteerAt <= 0.28) {
      smoothSteer += (lastValidSteer - smoothSteer) * 0.2
    } else {
      smoothSteer *= 0.8
      if (Math.abs(smoothSteer) < 0.01) smoothSteer = 0
    }

    const kx = Number(isDown('KeyD') || isDown('ArrowRight')) - Number(isDown('KeyA') || isDown('ArrowLeft'))
    const kz = Number(isDown('KeyS') || isDown('ArrowDown')) - Number(isDown('KeyW') || isDown('ArrowUp'))
    const hasLiveSteer = tracked || Boolean(cam?.softTracked) || nowSec - lastSteerAt <= 0.28
    const steerVal = kx !== 0 ? kx : hasLiveSteer ? smoothSteer : 0

    return {
      moveX: steerVal,
      moveZ: kz,
      steer: steerVal,
      dash: isDown('Space') || isDown('KeyF') || isDown('ShiftLeft') || isDown('ShiftRight') || cameraDash,
      cameraDash,
      sprintKey: isDown('ShiftLeft') || isDown('ShiftRight'),
      runSpeed,
      stepsPerSec,
      cadenceSource,
      tracked,
      joints,
      allJoints,
      detectedPose: poseEval.detectedPose,
      poseConfidence: poseEval.confidence,
      poseScores: poseEval.scores,
      matchConfidence: (poseId) => poseEval.scores[poseId] ?? 0,
      isDown,
      hasCamera: Boolean(externalCamera?.active || localActive),
      cameraStatus: externalCamera
        ? externalCamera.active
          ? 'Camera synced · Full-body ready'
          : 'Camera off · Keyboard ready'
        : cameraStatus,
    }
  }

  function consumePressed() {
    const out = new Set(pressed)
    pressed.clear()
    return out
  }

  function dispose() {
    window.removeEventListener('keydown', onKeyDown)
    window.removeEventListener('keyup', onKeyUp)
    window.removeEventListener('blur', onBlur)
    window.removeEventListener('pointerdown', onPointerDown)
    stopLocalCamera()
  }

  return {
    state,
    consumePressed,
    setVirtual,
    triggerVirtual,
    enableLocalCamera,
    stopLocalCamera,
    isDown,
    dispose,
    get hasExternalCamera() {
      return Boolean(externalCamera)
    },
  }
}

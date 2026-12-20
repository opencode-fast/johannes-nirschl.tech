// MediaPipe Pose indices. Mirror once so the player's left maps to screen left.
export const links = [
  [11, 12],
  [11, 13],
  [13, 15],
  [15, 17],
  [15, 19],
  [15, 21],
  [12, 14],
  [14, 16],
  [16, 18],
  [16, 20],
  [16, 22],
  [11, 23],
  [12, 24],
  [23, 24],
  [23, 25],
  [24, 26],
  [25, 27],
  [26, 28],
  [27, 29],
  [28, 30],
  [27, 31],
  [28, 32],
]
const clamp = (n) => Math.max(-1, Math.min(1, n))
const clamp01 = (n) => Math.max(0, Math.min(1, n))
const mean = (a, b) => (a + b) / 2
const mapLandmarks = (raw, minConf) =>
  (raw ?? []).map((p) =>
    p && (p.visibility ?? 1) >= minConf && (p.presence ?? 1) >= minConf ? { x: 1 - p.x, y: p.y } : null,
  )

export function interpret(raw) {
  const joints = mapLandmarks(raw, 0.5)
  const allJoints = mapLandmarks(raw, 0.3)
  const result = {
    joints,
    allJoints,
    steer: 0,
    tracked: false,
    pose: null,
    step: null,
    armPump: null,
    torsoLean: 0,
    handsThrust: false,
    raw: raw ?? null,
  }
  const [ls, rs, le, re, lw, rw] = joints.slice(11)
  const [lh, rh, lk, rk, la, ra] = joints.slice(23)
  const [, , , , slw, srw] = allJoints.slice(11)
  const [sls, srs] = allJoints.slice(11)
  if (sls && srs) {
    const sc = mean(sls.x, srs.x)
    const sw = Math.max(0.08, Math.abs(sls.x - srs.x))
    const slh = allJoints[23]
    const srh = allJoints[24]
    const nose = allJoints[0]
    if (slw && srw) {
      const sShift = (mean(slw.x, srw.x) - sc) / sw
      result.softSteer = clamp(Math.sign(sShift) * Math.max(0, Math.abs(sShift) - 0.1) * 1.9)
      result.softTracked = true
    } else if (slh && srh) {
      const lean = ((sc - mean(slh.x, srh.x)) / sw) * 2.2
      result.softSteer = clamp(Math.sign(lean) * Math.max(0, Math.abs(lean) - 0.1) * 1.8)
    } else if (nose) {
      const lean = ((nose.x - sc) / sw) * 2.0
      result.softSteer = clamp(Math.sign(lean) * Math.max(0, Math.abs(lean) - 0.1) * 1.6)
    }
  }
  if (!ls || !rs) return result
  const centre = mean(ls.x, rs.x)
  const shoulderY = mean(ls.y, rs.y)
  const width = Math.max(0.08, Math.abs(ls.x - rs.x))
  const torsoEst = lh && rh ? Math.max(0.08, mean(lh.y, rh.y) - shoulderY) : null
  const refTorso = torsoEst ?? width * 1.35

  if (lw && rw) {
    const shift = (mean(lw.x, rw.x) - centre) / width
    result.steer = clamp(Math.sign(shift) * Math.max(0, Math.abs(shift) - 0.11) * 2.1)
    result.tracked = true

    const pumpThreshold = torsoEst !== null ? 0.22 * torsoEst : 0.28 * width
    if (Math.abs(lw.y - rw.y) > pumpThreshold) {
      result.armPump = lw.y < rw.y ? 0 : 1
    }

    if (
      lw.y < shoulderY - 0.1 * refTorso &&
      rw.y < shoulderY - 0.1 * refTorso &&
      Math.abs(lw.x - rw.x) < width * 1.15
    ) {
      result.handsThrust = true
    }
  }

  if (!lh || !rh) return result
  const torso = torsoEst
  result.torsoLean = clamp(((centre - mean(lh.x, rh.x)) / width) * 2)
  if (lk && rk && Math.abs(lk.y - rk.y) > 0.16 * torso) result.step = lk.y < rk.y ? 0 : 1
  if (![le, re, lw, rw, lk, rk, la, ra].every(Boolean)) return result
  const leftUp = lw.y < ls.y - torso * 0.47 && le.y < ls.y
  const rightUp = rw.y < rs.y - torso * 0.47 && re.y < rs.y
  const planted = la.y > lk.y && ra.y > rk.y && Math.abs(lk.y - rk.y) < torso * 0.37
  const level = [lw, le, rw, re].every((p) => Math.abs(p.y - shoulderY) < torso * 0.32)
  if (planted && level && Math.abs(lw.x - rw.x) > width * 1.9) result.pose = 0
  if (planted && leftUp && rightUp) result.pose = 1
  if (leftUp !== rightUp && Math.abs(lk.y - rk.y) > torso * 0.28) result.pose = 2
  return result
}

export function createMotionSmoother() {
  let smoothedSteer = 0
  let lastValidSteer = 0
  let lastTrackedTime = -Infinity
  let lastTime = null
  let lastStepVal = null
  let activeSource = null
  let stepTimes = []
  let prevThrust = false
  let lastDashTime = -Infinity

  function reset() {
    smoothedSteer = 0
    lastValidSteer = 0
    lastTrackedTime = -Infinity
    lastTime = null
    lastStepVal = null
    activeSource = null
    stepTimes = []
    prevThrust = false
    lastDashTime = -Infinity
  }

  function update(frame, nowSec = typeof performance !== 'undefined' ? performance.now() / 1000 : Date.now() / 1000) {
    const base = frame ?? interpret()
    const dt = lastTime === null ? 1 / 30 : Math.max(0.001, Math.min(0.25, nowSec - lastTime))
    lastTime = nowSec

    // Use confident two-hand steer first, falling back to soft single-hand/lower-confidence steer
    // and holding the last valid steer for up to 280ms across momentary webcam flickers.
    let targetSteer = 0
    if (base.tracked) {
      targetSteer = base.steer ?? 0
      lastValidSteer = targetSteer
      lastTrackedTime = nowSec
    } else if (base.softTracked && base.softSteer !== undefined) {
      targetSteer = base.softSteer
      lastValidSteer = targetSteer
      lastTrackedTime = nowSec
    } else if (nowSec - lastTrackedTime <= 0.28) {
      targetSteer = lastValidSteer
    } else {
      targetSteer = 0
    }
    const delta = Math.abs(targetSteer - smoothedSteer)
    const rate = delta > 0.3 ? 18 : 11
    const alpha = 1 - Math.exp(-dt * rate)
    smoothedSteer += (targetSteer - smoothedSteer) * alpha
    if (Math.abs(smoothedSteer) < 0.008 && Math.abs(targetSteer) < 0.008) smoothedSteer = 0

    const hasKnees = Boolean(base.joints?.[25] && base.joints?.[26])
    const source = hasKnees ? 'knees' : base.armPump !== null && base.armPump !== undefined ? 'arms' : null
    const signal = source === 'knees' ? base.step : source === 'arms' ? base.armPump : null

    if (source && signal !== null && signal !== undefined) {
      if (activeSource !== source) {
        activeSource = source
        lastStepVal = signal
      } else if (lastStepVal === null) {
        lastStepVal = signal
      } else if (signal !== lastStepVal) {
        lastStepVal = signal
        stepTimes.push(nowSec)
      }
    }

    stepTimes = stepTimes.filter((t) => nowSec - t <= 1.5)
    let stepsPerSec = 0
    if (stepTimes.length > 0) {
      const age = nowSec - stepTimes[stepTimes.length - 1]
      if (age <= 1.15) {
        if (stepTimes.length >= 2) {
          const rawRate =
            (stepTimes.length - 1) / Math.max(0.25, stepTimes[stepTimes.length - 1] - stepTimes[0])
          const fade = age > 0.65 ? Math.max(0, 1 - (age - 0.65) / 0.5) : 1
          stepsPerSec = rawRate * fade
        }
      } else {
        stepTimes = []
        activeSource = null
        lastStepVal = null
      }
    }

    const cadenceSource = stepsPerSec > 0.05 ? activeSource : null
    const runSpeed = clamp01(stepsPerSec / 4)

    const thrust = Boolean(base.handsThrust)
    const cameraDash = !prevThrust && thrust && nowSec - lastDashTime >= 0.7
    if (cameraDash) lastDashTime = nowSec
    prevThrust = thrust

    return {
      ...base,
      steer: smoothedSteer,
      stepsPerSec,
      runSpeed,
      cadenceSource,
      cameraDash,
    }
  }

  update.update = update
  update.reset = reset
  return update
}

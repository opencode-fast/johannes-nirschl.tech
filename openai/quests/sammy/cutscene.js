import * as THREE from '../shared/vendor/three.module.min.js'

const INTRO_DURATION = 3.8

const POS_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(24.5, 21.8, -11.5), // High sweep beside East glass wing looking at billboard
  new THREE.Vector3(10.5, 16.5, -18.5), // Sweeping past giant "NEED 10 TRILLION GB DDR5" billboard
  new THREE.Vector3(-11.0, 9.2, -14.0), // Diving low past OOM loading dock & sprinting couriers
  new THREE.Vector3(-4.5, 6.8, 12.5),   // Gliding over Infinity-Ring water basin
  new THREE.Vector3(0.0, 6.2, 26.4),    // Landing smoothly behind CEO chase camera
])

const LOOK_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.0, 17.8, -35.8),  // Billboard hero framing
  new THREE.Vector3(0.0, 10.6, -34.2),  // Tilt down to "OOM: 0 BYTES FREE" header
  new THREE.Vector3(0.0, 2.2, -25.0),   // Watch 12 couriers burst outward across plaza
  new THREE.Vector3(0.0, 2.6, -8.0),    // Track across sunlit Infinity-Ring sculpture
  new THREE.Vector3(0.0, 1.8, 6.0),     // Lock cleanly onto player spawn & plaza ahead
])

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/**
 * 2.8-second skippable golden-hour aerial drone intro sweeping from the rooftop
 * DDR5 billboard down toward the "OOM: 0 BYTES FREE" loading dock as couriers scatter.
 */
export function createIntroCutscene(hud) {
  let elapsed = 0
  let done = false
  let captionSwapped = false
  const posOut = new THREE.Vector3()
  const lookOut = new THREE.Vector3()

  function start() {
    elapsed = 0
    done = false
    captionSwapped = false
    hud.setPhase('cutscene')
    hud.setCutscene('SAM ALTMAN · DDR5 RAM RAID', "You're Sam Altman and those kids have RAM. Go get it.")
  }

  function skip() {
    done = true
  }

  function update(dt, camera) {
    if (done) return true
    elapsed += dt
    const u = Math.min(1, elapsed / INTRO_DURATION)
    const e = easeInOutCubic(u)

    POS_CURVE.getPoint(e, posOut)
    LOOK_CURVE.getPoint(e, lookOut)
    camera.position.copy(posOut)
    camera.lookAt(lookOut)

    if (!captionSwapped && u >= 0.64) {
      captionSwapped = true
      hud.setCutscene('STARGATE PLAZA · OOM ALERT', 'RUN IN PLACE OR USE WASD · STEAL THEIR DDR5')
    }

    if (u >= 1) {
      done = true
      return true
    }
    return false
  }

  return {
    duration: INTRO_DURATION,
    start,
    skip,
    update,
    get isDone() {
      return done
    },
  }
}

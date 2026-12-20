import * as THREE from '../shared/vendor/three.module.min.js'

const INTRO_DURATION = 7.5

const POS_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(9.5, 9.2, -16.0),
  new THREE.Vector3(-6.2, 6.4, -4.5),
  new THREE.Vector3(4.2, 3.8, 7.2),
  new THREE.Vector3(0.0, 3.1, 13.6),
])

const LOOK_CURVE = new THREE.CatmullRomCurve3([
  new THREE.Vector3(0.0, 5.2, -32.0),
  new THREE.Vector3(0.0, 2.4, -6.0),
  new THREE.Vector3(0.0, 1.8, 5.8),
  new THREE.Vector3(0.0, 1.75, 2.0),
])

const easeInOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)

/**
 * 7.5-second skippable GTC keynote stage intro sweeping from the giant LED wall
 * down the emerald runway to lock behind Jensen on stage.
 */
export function createIntroCutscene(hud) {
  let elapsed = 0
  let done = false
  let swapped = false
  const posOut = new THREE.Vector3()
  const lookOut = new THREE.Vector3()

  function start() {
    elapsed = 0
    done = false
    swapped = false
    hud.setPhase('cutscene')
    hud.setCutscene(
      'JENSEN HUANG · GTC KEYNOTE',
      "You're Jensen Huang. Let's do some stretches for your meeting with Alice Huang later.",
    )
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

    if (!swapped && u >= 0.74) {
      swapped = true
      hud.setCutscene('FIREWALL CUTOUT', 'MATCH 3 OF 5 KEYNOTE POSES TO RALLY THE STOCK')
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

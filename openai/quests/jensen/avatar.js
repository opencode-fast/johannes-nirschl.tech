import * as THREE from '../shared/vendor/three.module.min.js'
import { makeLeatherTexture } from '../shared/pbr.js'

const POSE_TARGETS = {
  // 1) T-Pose GPU Wings (arms straight out horizontally)
  jacket_t: {
    pelvisY: 1.14,
    pelvisZ: 0,
    torsoRx: 0.0,
    torsoRz: 0.0,
    lShoulderZ: -1.52,
    lShoulderX: 0.0,
    lElbowZ: -0.05,
    rShoulderZ: 1.52,
    rShoulderX: 0.0,
    rElbowZ: 0.05,
    lHipX: 0.0,
    lHipZ: -0.06,
    lKneeX: 0.0,
    rHipX: 0.0,
    rHipZ: 0.06,
    rKneeX: 0.0,
    chipScale: 0.0,
  },
  // 2) Victory Y Keynote (both arms raised high in Y)
  chip_y: {
    pelvisY: 1.16,
    pelvisZ: 0,
    torsoRx: -0.08,
    torsoRz: 0.0,
    lShoulderZ: -2.48,
    lShoulderX: 0.14,
    lElbowZ: -0.14,
    rShoulderZ: 2.48,
    rShoulderX: 0.14,
    rElbowZ: 0.14,
    lHipX: 0.0,
    lHipZ: -0.1,
    lKneeX: 0.0,
    rHipX: 0.0,
    rHipZ: 0.1,
    rKneeX: 0.0,
    chipScale: 0.0,
  },
  // 3) Flamingo Stock Balance (screen-right arm high, screen-left arm out, screen-left knee raised)
  // Note: avatar root has rotation.y = Math.PI (faces -Z), so local leftArm/leftLeg render on SCREEN RIGHT
  // and local rightArm/rightLeg render on SCREEN LEFT — matching walls.js SILHOUETTES.flamingo!
  flamingo: {
    pelvisY: 1.18,
    pelvisZ: 0,
    torsoRx: -0.04,
    torsoRz: 0.08,
    lShoulderZ: -2.58,
    lShoulderX: 0.15,
    lElbowZ: -0.12,
    rShoulderZ: 1.25,
    rShoulderX: 0.12,
    rElbowZ: 0.35,
    lHipX: 0.0,
    lHipZ: 0.0,
    lKneeX: 0.05,
    rHipX: -1.35,
    rHipZ: -0.05,
    rKneeX: 1.75,
    chipScale: 0.0,
  },
  // 4) Blackwell Chip Reveal (screen-right hand holding up glowing golden GPU chip, screen-left arm low-wide)
  // Matches walls.js SILHOUETTES.gpu_split!
  gpu_split: {
    pelvisY: 1.14,
    pelvisZ: 0,
    torsoRx: -0.06,
    torsoRz: 0.14,
    lShoulderZ: -2.35,
    lShoulderX: 0.42,
    lElbowZ: -0.35,
    rShoulderZ: 0.82,
    rShoulderX: -0.15,
    rElbowZ: 0.28,
    lHipX: -0.04,
    lHipZ: -0.16,
    lKneeX: 0.08,
    rHipX: 0.04,
    rHipZ: 0.16,
    rKneeX: 0.06,
    chipScale: 1.0,
  },
  // 5) Leather Jacket Power Crouch (deep dramatic keynote crouch)
  throttle_squat: {
    pelvisY: 0.68,
    pelvisZ: 0.08,
    torsoRx: 0.36,
    torsoRz: 0.0,
    lShoulderZ: -0.45,
    lShoulderX: -0.65,
    lElbowZ: -1.05,
    rShoulderZ: 0.45,
    rShoulderX: -0.65,
    rElbowZ: 1.05,
    lHipX: -1.12,
    lHipZ: -0.24,
    lKneeX: 1.65,
    rHipX: -1.12,
    rHipZ: 0.24,
    rKneeX: 1.65,
    chipScale: 0.0,
  },
}

function buildBlackwellChip() {
  const chip = new THREE.Group()

  // Gold PCB substrate
  const pcb = new THREE.Mesh(
    new THREE.BoxGeometry(0.46, 0.34, 0.04),
    new THREE.MeshStandardMaterial({
      color: 0xd4a024,
      emissive: 0xffaa22,
      emissiveIntensity: 0.55,
      metalness: 0.86,
      roughness: 0.22,
    }),
  )
  chip.add(pcb)

  // Twin glowing silicon dies
  const dieMat = new THREE.MeshStandardMaterial({
    color: 0x1a2634,
    emissive: 0x42ffad,
    emissiveIntensity: 0.9,
    metalness: 0.92,
    roughness: 0.12,
  })
  for (const dx of [-0.09, 0.09]) {
    const die = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.055), dieMat)
    die.position.set(dx, 0, 0)
    chip.add(die)
  }

  // Halo point light on chip
  const light = new THREE.PointLight(0xffdd57, 4.5, 4.5, 1.5)
  light.position.set(0, 0, 0.18)
  chip.add(light)

  return chip
}

export function createJensenAvatar(scene) {
  const root = new THREE.Group()
  root.position.set(0, 0, 6.0)
  // Face the approaching walls (-Z), slightly angled or straight toward camera?
  // Camera is behind/over shoulder at +Z looking toward -Z, so Jensen faces -Z (rotation.y = Math.PI)
  root.rotation.y = Math.PI
  scene.add(root)

  const leather = makeLeatherTexture(2, 2)
  const jacketMat = new THREE.MeshStandardMaterial({
    map: leather.map,
    roughnessMap: leather.roughnessMap,
    bumpMap: leather.bumpMap,
    bumpScale: 0.025,
    color: 0x181b20,
    roughness: 0.44,
    metalness: 0.15,
  })

  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x11151c,
    roughness: 0.72,
    metalness: 0.08,
  })

  const bootMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d12,
    roughness: 0.35,
    metalness: 0.22,
  })

  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xd9a482,
    roughness: 0.54,
    metalness: 0.04,
  })

  const hairMat = new THREE.MeshStandardMaterial({
    color: 0xc8d0dc,
    roughness: 0.38,
    metalness: 0.2,
  })

  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xd8e0ea,
    roughness: 0.22,
    metalness: 0.9,
  })

  const glassesMat = new THREE.MeshStandardMaterial({
    color: 0x1e242e,
    roughness: 0.2,
    metalness: 0.85,
  })

  // Pelvis root
  const pelvis = new THREE.Group()
  pelvis.position.set(0, 1.14, 0)
  root.add(pelvis)

  const hipBlock = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.18, 0.24), pantsMat)
  hipBlock.castShadow = true
  pelvis.add(hipBlock)

  // Torso
  const torso = new THREE.Group()
  torso.position.set(0, 0.08, 0)
  pelvis.add(torso)

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.62, 0.27), jacketMat)
  chest.position.set(0, 0.32, 0)
  chest.castShadow = true
  torso.add(chest)

  // Signature leather jacket collar + lapels + center silver zipper
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.17, 0.11, 14), jacketMat)
  collar.position.set(0, 0.64, 0)
  torso.add(collar)

  const zipper = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.56, 0.02), silverMat)
  zipper.position.set(0, 0.31, 0.14)
  torso.add(zipper)

  for (const side of [-1, 1]) {
    const lapel = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.24, 0.03), jacketMat)
    lapel.position.set(side * 0.08, 0.49, 0.14)
    lapel.rotation.z = side * -0.25
    torso.add(lapel)
  }

  // Head & Neck
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.085, 0.14, 12), skinMat)
  neck.position.set(0, 0.69, 0)
  torso.add(neck)

  const head = new THREE.Group()
  head.position.set(0, 0.85, 0.01)
  torso.add(head)

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.155, 18, 16), skinMat)
  cranium.scale.set(0.92, 1.12, 0.96)
  cranium.castShadow = true
  head.add(cranium)

  // Swept silver hair cap
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.162, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat)
  hairTop.position.set(0, 0.03, -0.02)
  hairTop.rotation.x = -0.24
  hairTop.scale.set(0.94, 1.04, 1.02)
  head.add(hairTop)

  // Sleek rectangular glasses
  for (const side of [-1, 1]) {
    const rim = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.04, 0.02), glassesMat)
    rim.position.set(side * 0.052, 0.015, 0.145)
    head.add(rim)
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.012, 0.02), glassesMat)
  bridge.position.set(0, 0.02, 0.145)
  head.add(bridge)

  // Arms helper
  function makeArm(side) {
    const shoulder = new THREE.Group()
    shoulder.position.set(side * 0.3, 0.58, 0)
    torso.add(shoulder)

    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.095, 12, 10), jacketMat)
    pad.castShadow = true
    shoulder.add(pad)

    const upper = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.064, 0.34, 12), jacketMat)
    upper.position.set(0, -0.17, 0)
    upper.castShadow = true
    shoulder.add(upper)

    const elbow = new THREE.Group()
    elbow.position.set(0, -0.34, 0)
    shoulder.add(elbow)

    const forearm = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.048, 0.32, 12), jacketMat)
    forearm.position.set(0, -0.16, 0)
    forearm.castShadow = true
    elbow.add(forearm)

    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.04, 12), silverMat)
    cuff.position.set(0, -0.31, 0)
    elbow.add(cuff)

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.052, 10, 10), skinMat)
    hand.position.set(0, -0.35, 0)
    elbow.add(hand)

    return { shoulder, elbow, hand }
  }

  const leftArm = makeArm(-1)
  const rightArm = makeArm(1)

  // Attach Blackwell GPU Chip to leftArm.hand (renders on screen right, matching the wall cutout)
  const chip = buildBlackwellChip()
  chip.position.set(0, -0.14, 0.08)
  chip.scale.setScalar(0.001)
  chip.visible = false
  leftArm.hand.add(chip)

  // Legs helper
  function makeLeg(side) {
    const hip = new THREE.Group()
    hip.position.set(side * 0.13, -0.04, 0)
    pelvis.add(hip)

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.076, 0.5, 12), pantsMat)
    thigh.position.set(0, -0.25, 0)
    thigh.castShadow = true
    hip.add(thigh)

    const knee = new THREE.Group()
    knee.position.set(0, -0.5, 0)
    hip.add(knee)

    const shin = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.48, 12), pantsMat)
    shin.position.set(0, -0.24, 0)
    shin.castShadow = true
    knee.add(shin)

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.11, 0.22), bootMat)
    boot.position.set(0, -0.52, 0.04)
    boot.castShadow = true
    knee.add(boot)

    return { hip, knee }
  }

  const leftLeg = makeLeg(-1)
  const rightLeg = makeLeg(1)

  // Current interpolated state
  const current = { ...POSE_TARGETS.jacket_t }
  let activePoseId = 'jacket_t'
  let stumbleTimer = 0
  let hypeTimer = 0

  function setPose(poseId) {
    if (POSE_TARGETS[poseId]) activePoseId = poseId
  }

  function triggerStumble() {
    stumbleTimer = 0.45
  }

  function triggerHype() {
    hypeTimer = 0.4
  }

  function update(dt, elapsed) {
    const target = POSE_TARGETS[activePoseId] || POSE_TARGETS.jacket_t
    const k = 1 - Math.exp(-15 * dt)

    for (const key of Object.keys(current)) {
      current[key] += (target[key] - current[key]) * k
    }

    stumbleTimer = Math.max(0, stumbleTimer - dt)
    hypeTimer = Math.max(0, hypeTimer - dt)

    const breath = Math.sin(elapsed * 3.2) * 0.015
    const stumbleShake = stumbleTimer > 0 ? Math.sin(elapsed * 42) * 0.16 * (stumbleTimer / 0.45) : 0
    const hypeHop = hypeTimer > 0 ? Math.sin((1 - hypeTimer / 0.4) * Math.PI) * 0.22 : 0

    pelvis.position.set(0, current.pelvisY + breath + hypeHop, current.pelvisZ)
    pelvis.rotation.z = stumbleShake

    torso.rotation.set(current.torsoRx, 0, current.torsoRz)

    leftArm.shoulder.rotation.set(current.lShoulderX, 0, current.lShoulderZ)
    leftArm.elbow.rotation.set(0, 0, current.lElbowZ)

    rightArm.shoulder.rotation.set(current.rShoulderX, 0, current.rShoulderZ)
    rightArm.elbow.rotation.set(0, 0, current.rElbowZ)

    leftLeg.hip.rotation.set(current.lHipX, 0, current.lHipZ)
    leftLeg.knee.rotation.set(current.lKneeX, 0, 0)

    rightLeg.hip.rotation.set(current.rHipX, 0, current.rHipZ)
    rightLeg.knee.rotation.set(current.rKneeX, 0, 0)

    if (current.chipScale > 0.03) {
      chip.visible = true
      chip.scale.setScalar(current.chipScale)
      chip.rotation.y = elapsed * 2.4
    } else {
      chip.visible = false
    }
  }

  return {
    group: root,
    setPose,
    triggerStumble,
    triggerHype,
    get poseId() {
      return activePoseId
    },
    update,
  }
}

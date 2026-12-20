import * as THREE from '../shared/vendor/three.module.min.js'
import { makeRamStick } from './ram.js'

const MAX_SLOTS = 8

/**
 * Articulated 3D CEO Sprinter with custom 8-slot Portable Server Chassis Backpack,
 * dynamic DIMM population as RAM sticks are stolen, floating golden compass chevron ring,
 * and cyan dash/overclock trail rings.
 */
export function createPlayer(scene) {
  const group = new THREE.Group()
  group.name = 'CEOSprinter'
  scene.add(group)

  const body = new THREE.Group()
  group.add(body)

  // Materials (tailored dark blazer/hoodie, crisp white collar, slate slacks, sneakers)
  const blazerMat = new THREE.MeshStandardMaterial({
    color: 0x1b2230,
    roughness: 0.62,
    metalness: 0.08,
  })
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x2f3b52,
    roughness: 0.5,
    metalness: 0.18,
  })
  const shirtMat = new THREE.MeshStandardMaterial({
    color: 0xf4f7fb,
    roughness: 0.58,
  })
  const pantsMat = new THREE.MeshStandardMaterial({
    color: 0x252c38,
    roughness: 0.72,
  })
  const shoeMat = new THREE.MeshStandardMaterial({
    color: 0xf2f4f8,
    roughness: 0.42,
    metalness: 0.05,
  })
  const shoeAccentMat = new THREE.MeshStandardMaterial({
    color: 0xffaa3a,
    roughness: 0.35,
    emissive: 0x6b3a00,
    emissiveIntensity: 0.25,
  })
  const skinMat = new THREE.MeshStandardMaterial({
    color: 0xefc09b,
    roughness: 0.62,
  })
  const hairMat = new THREE.MeshStandardMaterial({
    color: 0x3b2c22,
    roughness: 0.78,
  })
  const glassFrameMat = new THREE.MeshStandardMaterial({
    color: 0x12161f,
    metalness: 0.65,
    roughness: 0.28,
  })
  const chassisMat = new THREE.MeshStandardMaterial({
    color: 0x212834,
    metalness: 0.85,
    roughness: 0.28,
  })
  const aluminumMat = new THREE.MeshStandardMaterial({
    color: 0x9aa8b8,
    metalness: 0.92,
    roughness: 0.2,
  })

  // ── Torso & Tailored Blazer (faces +Z local) ─────────────────────────────
  const torso = new THREE.Group()
  torso.position.y = 1.18
  body.add(torso)

  const chest = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.66, 0.30), blazerMat)
  chest.castShadow = true
  chest.receiveShadow = true
  torso.add(chest)

  // Lapel / open blazer front showing crisp white shirt V
  const shirt = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.52, 0.06), shirtMat)
  shirt.position.set(0, 0.04, 0.145)
  torso.add(shirt)

  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.13, 0.15, 0.1, 14), shirtMat)
  collar.position.set(0, 0.34, 0.01)
  torso.add(collar)

  // Cyan lanyard badge resting on chest
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(0.11, 0.14, 0.025),
    new THREE.MeshBasicMaterial({ color: 0x00eaff }),
  )
  badge.position.set(0.08, -0.02, 0.175)
  torso.add(badge)

  // Tailored shoulder pads & subtle waist taper
  const hipBlock = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.18, 0.27), trimMat)
  hipBlock.position.y = -0.34
  hipBlock.castShadow = true
  torso.add(hipBlock)

  // ── Head, Hair & Designer Glasses ────────────────────────────────────────
  const headGroup = new THREE.Group()
  headGroup.position.y = 0.56
  torso.add(headGroup)

  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.14, 10), skinMat)
  neck.position.y = -0.14
  headGroup.add(neck)

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.21, 18, 16), skinMat)
  skull.scale.set(0.95, 1.05, 0.98)
  skull.castShadow = true
  headGroup.add(skull)

  // Stylized swept-back hair volume
  const hairTop = new THREE.Mesh(new THREE.SphereGeometry(0.215, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), hairMat)
  hairTop.position.set(0, 0.04, -0.02)
  hairTop.rotation.x = -0.18
  hairTop.castShadow = true
  headGroup.add(hairTop)

  const hairQuiff = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.09, 0.18), hairMat)
  hairQuiff.position.set(0, 0.19, 0.09)
  hairQuiff.rotation.x = 0.25
  headGroup.add(hairQuiff)

  // Crisp stylized designer glasses on front (+Z)
  for (const sx of [-0.075, 0.075]) {
    const lens = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.068, 0.028), glassFrameMat)
    lens.position.set(sx, 0.02, 0.198)
    headGroup.add(lens)
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.02, 0.025), glassFrameMat)
  bridge.position.set(0, 0.025, 0.2)
  headGroup.add(bridge)

  // ── Articulated Arms & Legs ──────────────────────────────────────────────
  const makeArm = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.35, 0.24, 0)
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.145, 0.36, 0.155), blazerMat)
    upper.position.y = -0.15
    upper.castShadow = true
    pivot.add(upper)
    const cuff = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.06, 0.135), shirtMat)
    cuff.position.y = -0.34
    pivot.add(cuff)
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.075, 10, 10), skinMat)
    hand.position.y = -0.42
    hand.castShadow = true
    pivot.add(hand)
    // Bent forearm forward look
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.128, 0.26, 0.138), blazerMat)
    fore.position.set(0, -0.34, 0.09)
    fore.rotation.x = -0.58
    fore.castShadow = true
    pivot.add(fore)
    torso.add(pivot)
    return pivot
  }
  const leftArm = makeArm(-1)
  const rightArm = makeArm(1)

  const makeLeg = (side) => {
    const pivot = new THREE.Group()
    pivot.position.set(side * 0.145, 0.80, 0)
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.44, 0.19), pantsMat)
    thigh.position.y = -0.22
    thigh.castShadow = true
    pivot.add(thigh)

    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.155, 0.36, 0.165), pantsMat)
    shin.position.set(0, -0.54, -0.02)
    shin.castShadow = true
    pivot.add(shin)

    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.175, 0.12, 0.30), shoeMat)
    shoe.position.set(0, -0.74, 0.055)
    shoe.castShadow = true
    pivot.add(shoe)

    const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.182, 0.035, 0.22), shoeAccentMat)
    stripe.position.set(0, -0.75, 0.05)
    pivot.add(stripe)

    body.add(pivot)
    return pivot
  }
  const leftLeg = makeLeg(-1)
  const rightLeg = makeLeg(1)

  // ── Portable Server Chassis Backpack (Sam Portrait on -Z Back + 8 Top DIMM Fins!) ─
  const pack = new THREE.Group()
  pack.position.set(0, 0.05, -0.27)
  torso.add(pack)

  const packShell = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.80, 0.24), chassisMat)
  packShell.castShadow = true
  packShell.receiveShadow = true
  pack.add(packShell)

  // Brushed aluminum vertical frame rails & corner bumpers
  for (const sx of [-0.34, 0.34]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.82, 0.26), aluminumMat)
    rail.position.x = sx
    pack.add(rail)
  }
  const topCap = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.06, 0.28), aluminumMat)
  topCap.position.y = 0.41
  pack.add(topCap)

  // Twin shoulder harness straps wrapping onto front chest
  for (const sx of [-0.19, 0.19]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.065, 0.42, 0.04), trimMat)
    strap.position.set(sx, 0.26, 0.26)
    strap.rotation.x = 0.9
    pack.add(strap)
  }

  // Status LED strip across top of chassis
  const statusMat = new THREE.MeshBasicMaterial({ color: 0xffaa3a })
  const statusLed = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.04, 0.03), statusMat)
  statusLed.position.set(0, 0.35, -0.132)
  pack.add(statusLed)

  // Transparent Sam Altman cutout portrait mounted cleanly on the -Z back face toward chase cam
  const samLoader = new THREE.TextureLoader()
  const samBaseW = 0.84
  const samBaseH = 1.0
  const samMat = new THREE.MeshBasicMaterial({
    transparent: true,
    alphaTest: 0.12,
    side: THREE.DoubleSide,
    depthWrite: true,
  })
  const samMesh = new THREE.Mesh(new THREE.PlaneGeometry(samBaseW, samBaseH), samMat)
  samMesh.position.set(0, 0.08, -0.155)
  samMesh.rotation.y = Math.PI
  samMesh.visible = false
  pack.add(samMesh)

  samLoader.load(
    new URL('./assets/sam-back.png', import.meta.url).href,
    (tex) => {
      tex.colorSpace = THREE.SRGBColorSpace
      tex.anisotropy = 8
      const img = tex.image
      if (img && img.naturalWidth > 0 && img.naturalHeight > 0) {
        const aspect = img.naturalWidth / img.naturalHeight
        const targetH = 0.86
        const targetW = targetH * aspect
        samMesh.scale.set(targetW / samBaseW, targetH / samBaseH, 1)
      }
      samMat.map = tex
      samMat.needsUpdate = true
      samMesh.visible = true
    },
    undefined,
    () => {
      samMesh.visible = false
    },
  )

  // 8 Top-Mounted Vertical DIMM Slot Sockets + Glowing Miniature DDR5 RAM Fins!
  const slotGuides = []
  const slotSticks = []

  for (let i = 0; i < MAX_SLOTS; i++) {
    const sx = -0.245 + i * 0.07
    const guide = new THREE.Mesh(
      new THREE.BoxGeometry(0.024, 0.05, 0.16),
      new THREE.MeshBasicMaterial({ color: 0x263242 }),
    )
    guide.position.set(sx, 0.45, 0.0)
    pack.add(guide)
    slotGuides.push(guide)

    // Real miniature DDR5 RAM stick rising vertically out of the top of the pack!
    const ram = makeRamStick({
      scale: 0.62,
      rgbPhase: i / MAX_SLOTS,
      emissiveIntensity: 2.35,
      withHalo: false,
    })
    ram.group.rotation.z = Math.PI / 2
    ram.group.rotation.y = -Math.PI / 2
    ram.group.position.set(sx, 0.56, 0.0)
    ram.group.visible = false
    pack.add(ram.group)
    slotSticks.push({ ram, popAnim: 0 })
  }

  // ── Floating Golden Compass Chevron Ring (points to nearest active runner!)
  const compass = new THREE.Group()
  compass.position.y = 0.12
  group.add(compass)

  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffb83a,
    transparent: true,
    opacity: 0.72,
    depthWrite: false,
  })
  const ringMesh = new THREE.Mesh(new THREE.TorusGeometry(1.22, 0.042, 8, 42), ringMat)
  ringMesh.rotation.x = Math.PI / 2
  compass.add(ringMesh)

  const arrowGeo = new THREE.ConeGeometry(0.24, 0.52, 4)
  arrowGeo.rotateX(Math.PI / 2)
  const arrowMat = new THREE.MeshStandardMaterial({
    color: 0xffdf5e,
    emissive: 0xff9f1a,
    emissiveIntensity: 1.5,
    roughness: 0.2,
    metalness: 0.6,
  })
  const arrowMesh = new THREE.Mesh(arrowGeo, arrowMat)
  arrowMesh.position.set(0, 0.08, 1.52)
  compass.add(arrowMesh)

  // Outer dashed accent ticks
  const glowRing = new THREE.Mesh(
    new THREE.RingGeometry(1.3, 1.48, 42, 1, 0, Math.PI * 0.4),
    new THREE.MeshBasicMaterial({
      color: 0xffdf5e,
      transparent: true,
      opacity: 0.52,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  )
  glowRing.rotation.x = -Math.PI / 2
  glowRing.rotation.z = Math.PI * 0.3
  compass.add(glowRing)

  // ── Cyan Dash / Overclock Trail Rings Pool ───────────────────────────────
  const trailRings = []
  const trailGeo = new THREE.TorusGeometry(0.75, 0.055, 8, 28)
  for (let i = 0; i < 8; i++) {
    const mat = new THREE.MeshBasicMaterial({
      color: 0x00f0ff,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    const m = new THREE.Mesh(trailGeo, mat)
    m.visible = false
    scene.add(m)
    trailRings.push({ mesh: m, life: 0, maxLife: 0.38 })
  }
  let trailCursor = 0
  let trailTimer = 0

  function emitTrailRing(colorHex = 0x00f0ff) {
    const tr = trailRings[trailCursor]
    trailCursor = (trailCursor + 1) % trailRings.length
    tr.mesh.position.set(group.position.x, 1.05, group.position.z)
    tr.mesh.rotation.y = group.rotation.y
    tr.mesh.scale.setScalar(0.75)
    tr.mesh.material.color.setHex(colorHex)
    tr.mesh.material.opacity = 0.85
    tr.mesh.visible = true
    tr.life = tr.maxLife
  }

  let stickCount = 0
  let stridePhase = 0
  let compassAngle = Math.PI
  const tmpVec = new THREE.Vector3()

  function setSticks(n) {
    const clamped = Math.max(0, Math.min(MAX_SLOTS, n))
    stickCount = clamped
    for (let i = 0; i < MAX_SLOTS; i++) {
      const filled = i < clamped
      slotSticks[i].ram.group.visible = filled
      slotGuides[i].material.color.setHex(filled ? 0x42ffad : 0x263242)
      if (filled && slotSticks[i].popAnim <= 0) {
        slotSticks[i].popAnim = 0.001
      }
    }
    statusMat.color.setHex(clamped >= MAX_SLOTS ? 0x42ffad : clamped >= 4 ? 0x00f0ff : 0xffaa3a)
  }

  function addStick(idx = stickCount) {
    const slot = Math.max(0, Math.min(MAX_SLOTS - 1, idx))
    slotSticks[slot].ram.group.visible = true
    slotSticks[slot].popAnim = 1.0
    slotGuides[slot].material.color.setHex(0x42ffad)
    if (slot + 1 > stickCount) stickCount = slot + 1
    statusMat.color.setHex(stickCount >= MAX_SLOTS ? 0x42ffad : stickCount >= 4 ? 0x00f0ff : 0xffaa3a)
  }

  function getSlotWorldPos(slotIndex = stickCount) {
    const slotIdx = Math.max(0, Math.min(MAX_SLOTS - 1, slotIndex))
    pack.updateWorldMatrix(true, false)
    tmpVec.set(-0.245 + slotIdx * 0.07, 0.56, 0.0)
    pack.localToWorld(tmpVec)
    return tmpVec.clone()
  }

  function reset(x = 0, z = 14) {
    group.position.set(x, 0, z)
    group.rotation.set(0, Math.PI, 0) // Face north (-Z) toward Loading Dock & plaza
    stickCount = 0
    stridePhase = 0
    setSticks(0)
    for (const s of slotSticks) s.popAnim = 0
    for (const tr of trailRings) {
      tr.life = 0
      tr.mesh.visible = false
    }
  }

  function update(dt, time, { speed = 0, maxSpeed = 20, turnRate = 0, dashing = false, overclocked = false, nearestTarget = null } = {}) {
    const speedRatio = Math.min(1.4, speed / Math.max(1, maxSpeed))

    // Articulated sprint stride scaled by actual velocity
    if (speed > 0.35) {
      stridePhase += dt * (4.5 + speedRatio * 10.5)
    } else {
      stridePhase += dt * 1.4
    }

    const swing = speed > 0.35 ? Math.min(1.15, 0.35 + speedRatio * 0.8) : 0.04
    const legA = Math.sin(stridePhase) * swing
    leftLeg.rotation.x = legA
    rightLeg.rotation.x = -legA
    leftArm.rotation.x = -legA * 1.05
    rightArm.rotation.x = legA * 1.05

    // Dive lunge dramatic airborne stretch pose!
    if (dashing) {
      body.position.y = 0.28
      torso.rotation.x = 0.68
      body.scale.set(0.94, 1.0, 1.12)
      leftArm.rotation.x = -1.35
      rightArm.rotation.x = -1.35
      leftLeg.rotation.x = 0.55
      rightLeg.rotation.x = 0.42
    } else {
      const bob = speed > 0.35 ? Math.abs(Math.sin(stridePhase)) * 0.14 * Math.min(1, speedRatio) : Math.sin(time * 2.2) * 0.02
      body.position.y = bob
      torso.rotation.x = speedRatio * 0.26
      torso.rotation.z = THREE.MathUtils.clamp(-turnRate * 0.08, -0.22, 0.22)
      body.scale.lerp(new THREE.Vector3(1, 1, 1), 1 - Math.exp(-14 * dt))
    }

    // Update mounted glowing DDR5 RAM sticks on the portable server backpack
    for (let i = 0; i < MAX_SLOTS; i++) {
      const slot = slotSticks[i]
      if (!slot.ram.group.visible) continue
      slot.ram.update(time + i * 0.12)
      if (slot.popAnim > 0.002) {
        slot.popAnim = Math.max(0, slot.popAnim - dt * 3.8)
        const s = 0.62 * (1 + Math.sin(slot.popAnim * Math.PI) * 0.45)
        slot.ram.group.scale.setScalar(s)
        slot.ram.group.position.y = 0.56 + slot.popAnim * 0.14
        slot.ram.group.position.z = 0.0
      } else {
        slot.ram.group.scale.setScalar(0.62)
        slot.ram.group.position.y = 0.56
        slot.ram.group.position.z = 0.0
      }
    }

    // Rotate golden floating compass chevron ring smoothly toward nearest runner
    if (nearestTarget) {
      compass.visible = true
      const worldAngle = Math.atan2(nearestTarget.x - group.position.x, nearestTarget.z - group.position.z)
      // Compass lives inside group, so subtract player heading to get local rotation
      const targetLocal = worldAngle - group.rotation.y
      let diff = targetLocal - compassAngle
      while (diff > Math.PI) diff -= Math.PI * 2
      while (diff < -Math.PI) diff += Math.PI * 2
      compassAngle += diff * (1 - Math.exp(-11 * dt))
      compass.rotation.y = compassAngle
      const pulse = 0.85 + Math.sin(time * 6.0) * 0.15
      arrowMesh.scale.setScalar(pulse)
      ringMat.opacity = 0.56 + Math.sin(time * 4.5) * 0.18
    } else {
      compass.visible = false
    }

    // Trail rings while dashing or riding an Overclock Boost Pad
    if (dashing || overclocked) {
      trailTimer -= dt
      if (trailTimer <= 0) {
        emitTrailRing(dashing ? 0x00f0ff : 0x42ffad)
        trailTimer = dashing ? 0.075 : 0.14
      }
    } else {
      trailTimer = 0
    }

    for (const tr of trailRings) {
      if (tr.life <= 0) continue
      tr.life -= dt
      if (tr.life <= 0) {
        tr.mesh.visible = false
        continue
      }
      const u = 1 - tr.life / tr.maxLife
      tr.mesh.scale.setScalar(0.72 + u * 1.15)
      tr.mesh.material.opacity = (1 - u) * 0.72
    }
  }

  return {
    group,
    maxSlots: MAX_SLOTS,
    reset,
    update,
    setSticks,
    addStick,
    getSlotWorldPos,
    get stickCount() {
      return stickCount
    },
  }
}

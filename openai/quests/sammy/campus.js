import * as THREE from '../shared/vendor/three.module.min.js'
import {
  makePlazaPavers,
  makeGlassFacade,
  makeBrushedTitanium,
  makeBrutalistConcrete,
  makeServerRackTexture,
  makeNeonSignTexture,
} from '../shared/pbr.js'
import { addVolumetricBeam, createDustField } from '../shared/studio.js'

function makeWaterBumpTexture() {
  const size = 256
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = 'rgb(128,128,128)'
  ctx.fillRect(0, 0, size, size)

  // Overlapping soft wave crests for animated golden-hour shimmer
  for (let i = 0; i < 48; i++) {
    const x = (i * 53) % size
    const y = (i * 97) % size
    const rad = 22 + (i % 5) * 10
    const g = ctx.createRadialGradient(x, y, 2, x, y, rad)
    g.addColorStop(0, i % 2 === 0 ? 'rgba(215,215,215,0.34)' : 'rgba(55,55,55,0.3)')
    g.addColorStop(1, 'rgba(128,128,128,0)')
    ctx.fillStyle = g
    ctx.fillRect(0, 0, size, size)
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 3)
  tex.needsUpdate = true
  return tex
}

function makeBoostPadTexture() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, size, size)

  const cx = size / 2
  const cy = size / 2

  // Deep translucent circuit disc base
  const bg = ctx.createRadialGradient(cx, cy, 18, cx, cy, size * 0.48)
  bg.addColorStop(0, 'rgba(0,240,255,0.35)')
  bg.addColorStop(0.55, 'rgba(8,68,94,0.48)')
  bg.addColorStop(0.92, 'rgba(0,234,255,0.82)')
  bg.addColorStop(1, 'rgba(0,234,255,0)')
  ctx.fillStyle = bg
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.48, 0, Math.PI * 2)
  ctx.fill()

  // Concentric glowing rings + radial tick marks
  ctx.strokeStyle = '#68faff'
  ctx.lineWidth = 10
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.41, 0, Math.PI * 2)
  ctx.stroke()

  ctx.strokeStyle = '#42ffad'
  ctx.lineWidth = 6
  ctx.beginPath()
  ctx.arc(cx, cy, size * 0.27, 0, Math.PI * 2)
  ctx.stroke()

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    ctx.save()
    ctx.translate(cx, cy)
    ctx.rotate(a)
    ctx.fillStyle = '#e8ffff'
    ctx.beginPath()
    ctx.moveTo(size * 0.34, 0)
    ctx.lineTo(size * 0.29, -18)
    ctx.lineTo(size * 0.29, 18)
    ctx.closePath()
    ctx.fill()
    ctx.restore()
  }

  ctx.fillStyle = '#e8ffff'
  ctx.font = '800 54px sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('OC', cx, cy + 2)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function makeHazardStripeTexture() {
  const w = 256
  const h = 128
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#1b1d22'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = '#f2b718'
  for (let x = -h; x < w + h; x += 48) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x + 24, 0)
    ctx.lineTo(x + 24 - h * 0.65, h)
    ctx.lineTo(x - h * 0.65, h)
    ctx.closePath()
    ctx.fill()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 1)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.needsUpdate = true
  return tex
}

function buildInfinityRingSculpture(chromeMat) {
  const group = new THREE.Group()
  // Parametric 3D figure-8 / infinity curve soaring over the water basin
  const pts = []
  const segs = 120
  for (let i = 0; i <= segs; i++) {
    const t = (i / segs) * Math.PI * 2
    const denom = 1 + Math.sin(t) * Math.sin(t)
    const x = (2.85 * Math.cos(t)) / denom
    const y = 3.55 + (1.75 * Math.sin(t) * Math.cos(t)) / denom + Math.sin(t) * 0.55
    const z = Math.sin(t * 2) * 0.72
    pts.push(new THREE.Vector3(x, y, z))
  }
  const curve = new THREE.CatmullRomCurve3(pts, true)
  const tubeGeo = new THREE.TubeGeometry(curve, 128, 0.24, 18, true)
  const ribbon = new THREE.Mesh(tubeGeo, chromeMat)
  ribbon.castShadow = true
  ribbon.receiveShadow = true
  group.add(ribbon)

  // Secondary delicate orbital accent filament catching warm sunset highlights
  const pts2 = pts.map((p) => new THREE.Vector3(p.x * 1.04, p.y + 0.08, -p.z * 0.92))
  const thinCurve = new THREE.CatmullRomCurve3(pts2, true)
  const thinGeo = new THREE.TubeGeometry(thinCurve, 108, 0.048, 10, true)
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xffd088,
    metalness: 0.95,
    roughness: 0.16,
  })
  const accent = new THREE.Mesh(thinGeo, goldMat)
  accent.castShadow = true
  group.add(accent)

  return { group, ribbon, accent }
}

function buildSculpturalTree(seed, barkMat, leafGeo) {
  const tree = new THREE.Group()
  const rand = (n) => {
    const s = Math.sin(seed * 127.1 + n * 311.7) * 43758.5453
    return s - Math.floor(s)
  }

  // Tapered main trunk
  const trunkH = 3.4 + rand(1) * 0.7
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, trunkH, 10)
  const trunk = new THREE.Mesh(trunkGeo, barkMat)
  trunk.position.y = trunkH * 0.5
  trunk.rotation.z = (rand(2) - 0.5) * 0.09
  trunk.rotation.x = (rand(3) - 0.5) * 0.09
  trunk.castShadow = true
  trunk.receiveShadow = true
  tree.add(trunk)

  // Sunlit olive-green / warm chartreuse / emerald-gold canopy clusters
  const palette = [0x4c7c3d, 0x628e3a, 0x7aa03f, 0x3b6633, 0x99a944]
  const limbCount = 4
  for (let i = 0; i < limbCount; i++) {
    const ang = (i / limbCount) * Math.PI * 2 + rand(10 + i) * 0.65
    const bLen = 1.65 + rand(20 + i) * 0.65
    const branchGeo = new THREE.CylinderGeometry(0.075, 0.145, bLen, 8)
    const branch = new THREE.Mesh(branchGeo, barkMat)
    branch.position.set(
      Math.cos(ang) * 0.48,
      trunkH - 0.35 + rand(30 + i) * 0.25,
      Math.sin(ang) * 0.48,
    )
    branch.rotation.z = -Math.cos(ang) * 0.68
    branch.rotation.x = Math.sin(ang) * 0.68
    branch.castShadow = true
    tree.add(branch)

    const tipX = Math.cos(ang) * (1.2 + rand(40 + i) * 0.45)
    const tipZ = Math.sin(ang) * (1.2 + rand(40 + i) * 0.45)
    const tipY = trunkH + 0.75 + rand(50 + i) * 0.65

    // Two overlapping soft-shaded foliage puffs per limb
    for (let j = 0; j < 2; j++) {
      const col = palette[Math.floor(rand(60 + i * 3 + j) * palette.length)]
      const mat = new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.78,
        metalness: 0.02,
      })
      const puff = new THREE.Mesh(leafGeo, mat)
      const s = (j === 0 ? 1.15 : 0.85) + rand(70 + i * 3 + j) * 0.38
      puff.scale.set(s * 1.15, s * 0.78, s * 1.05)
      puff.position.set(
        tipX + (rand(80 + i * 3 + j) - 0.5) * 0.7,
        tipY + j * 0.55,
        tipZ + (rand(90 + i * 3 + j) - 0.5) * 0.7,
      )
      puff.rotation.set(rand(100 + i) * 2, rand(110 + j) * 2, 0)
      puff.castShadow = true
      puff.receiveShadow = true
      tree.add(puff)
    }
  }

  // Crown canopy puff catching golden-hour backlight
  const crownMat = new THREE.MeshStandardMaterial({
    color: 0x8ea442,
    roughness: 0.74,
    metalness: 0.02,
  })
  const crown = new THREE.Mesh(leafGeo, crownMat)
  crown.scale.set(1.75, 1.05, 1.65)
  crown.position.set(0, trunkH + 2.0, 0)
  crown.castShadow = true
  crown.receiveShadow = true
  tree.add(crown)

  return tree
}

function buildCampusWing({
  width,
  depth,
  height,
  pos,
  rotY,
  glassMat,
  concreteMat,
  metalMat,
  lobbyGlassMat,
  addRoofHvac = true,
  cutoutCenterGap = false,
}) {
  const wing = new THREE.Group()
  wing.position.set(pos[0], pos[1], pos[2])
  wing.rotation.y = rotY

  // Main upper glass curtain-wall block (stories 2 & 3)
  if (cutoutCenterGap) {
    // Split around the north loading dock opening (center 16m bay clear!)
    const sideW = (width - 17.5) / 2
    for (const s of [-1, 1]) {
      const lower = new THREE.Mesh(new THREE.BoxGeometry(sideW, 5.8, depth), glassMat)
      lower.position.set(s * (8.75 + sideW / 2), 2.9, 0)
      lower.castShadow = true
      lower.receiveShadow = true
      wing.add(lower)
    }
    const upper = new THREE.Mesh(new THREE.BoxGeometry(width, height - 6.4, depth), glassMat)
    upper.position.set(0, 6.4 + (height - 6.4) / 2, 0)
    upper.castShadow = true
    upper.receiveShadow = true
    wing.add(upper)
  } else {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), glassMat)
    body.position.y = height / 2
    body.castShadow = true
    body.receiveShadow = true
    wing.add(body)

    // Illuminated ground-floor lobby glazing facing courtyard (+Z local)
    const lobby = new THREE.Mesh(new THREE.BoxGeometry(width - 2.4, 3.8, 0.35), lobbyGlassMat)
    lobby.position.set(0, 2.0, depth / 2 + 0.08)
    wing.add(lobby)
  }

  // Structural concrete piers / fins every ~9.2m along courtyard face
  const pierCount = Math.max(3, Math.floor(width / 9.2) + 1)
  const pierGeo = new THREE.BoxGeometry(0.95, height + 0.2, 1.35)
  for (let i = 0; i < pierCount; i++) {
    const x = -width / 2 + (i / (pierCount - 1)) * width
    if (cutoutCenterGap && Math.abs(x) < 8.6) continue
    const pier = new THREE.Mesh(pierGeo, concreteMat)
    pier.position.set(x, height / 2, depth / 2 + 0.38)
    pier.castShadow = true
    pier.receiveShadow = true
    wing.add(pier)
  }

  // Sunlit overhanging horizontal brushed-aluminum eaves & floor slab bands
  for (const bandY of [4.8, 9.6, height + 0.3]) {
    const overhang = bandY > height ? 2.1 : 1.05
    const band = new THREE.Mesh(
      new THREE.BoxGeometry(width + 1.2, bandY > height ? 0.85 : 0.42, depth + overhang * 2),
      metalMat,
    )
    band.position.set(0, bandY, 0.28)
    band.castShadow = true
    band.receiveShadow = true
    wing.add(band)
  }

  // Rooftop HVAC chiller penthouses & brushed ductwork for cinematic aerial shots
  if (addRoofHvac) {
    const unitMat = new THREE.MeshStandardMaterial({
      color: 0x5c6673,
      roughness: 0.48,
      metalness: 0.62,
    })
    const unitOffsets = [-width * 0.28, 0, width * 0.26]
    unitOffsets.forEach((ux, idx) => {
      if (cutoutCenterGap && idx === 1) return // reserve center rooftop for giant billboard!
      const hvac = new THREE.Mesh(new THREE.BoxGeometry(5.6, 1.9, 3.8), unitMat)
      hvac.position.set(ux, height + 1.65, -1.2)
      hvac.castShadow = true
      hvac.receiveShadow = true
      wing.add(hvac)

      // Cooling fan shroud discs on top
      const fanGeo = new THREE.CylinderGeometry(0.95, 0.95, 0.24, 16)
      for (const fx of [-1.45, 1.45]) {
        const fan = new THREE.Mesh(fanGeo, concreteMat)
        fan.position.set(ux + fx, height + 2.7, -1.2)
        wing.add(fan)
      }
    })
  }

  return wing
}

function buildServerCart(metalMat, hazardMat, darkMat) {
  const cart = new THREE.Group()
  // Heavy rolling steel frame deck
  const base = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.22, 1.55), metalMat)
  base.position.y = 0.34
  base.castShadow = true
  base.receiveShadow = true
  cart.add(base)

  // 4 caster wheels
  const wheelGeo = new THREE.CylinderGeometry(0.16, 0.16, 0.11, 12)
  wheelGeo.rotateZ(Math.PI / 2)
  for (const wx of [-0.95, 0.95]) {
    for (const wz of [-0.6, 0.6]) {
      const w = new THREE.Mesh(wheelGeo, darkMat)
      w.position.set(wx, 0.16, wz)
      w.castShadow = true
      cart.add(w)
    }
  }

  // Push handle bars
  const postGeo = new THREE.CylinderGeometry(0.045, 0.045, 1.05, 8)
  for (const wz of [-0.62, 0.62]) {
    const post = new THREE.Mesh(postGeo, hazardMat)
    post.position.set(-1.08, 0.86, wz)
    post.castShadow = true
    cart.add(post)
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.28, 8), hazardMat)
  bar.rotation.x = Math.PI / 2
  bar.position.set(-1.08, 1.38, 0)
  bar.castShadow = true
  cart.add(bar)

  // Stacked waist-high GPU/DDR5 shipping crates & amber tie-down strap
  const crateMat = new THREE.MeshStandardMaterial({
    color: 0x263240,
    roughness: 0.42,
    metalness: 0.55,
  })
  const crate1 = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.82, 1.15), crateMat)
  crate1.position.set(0.32, 0.86, 0.05)
  crate1.castShadow = true
  crate1.receiveShadow = true
  cart.add(crate1)

  const crate2 = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.64, 0.98), metalMat)
  crate2.position.set(-0.56, 0.77, -0.05)
  crate2.castShadow = true
  crate2.receiveShadow = true
  cart.add(crate2)

  // Status LED strip on the GPU crate
  const led = new THREE.Mesh(
    new THREE.BoxGeometry(0.7, 0.06, 0.03),
    new THREE.MeshBasicMaterial({ color: 0x42ffad }),
  )
  led.position.set(0.32, 1.08, 0.64)
  cart.add(led)

  // Yellow/black cable ramp resting beside the cart
  const ramp = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.1, 0.68), hazardMat)
  ramp.position.set(0.15, 0.05, 1.12)
  ramp.receiveShadow = true
  ramp.castShadow = true
  cart.add(ramp)

  return cart
}

/**
 * Builds the Golden-Hour Silicon Valley AI Campus Courtyard ("Stargate Plaza").
 */
export function buildCampus(studio) {
  const { scene } = studio
  const root = new THREE.Group()
  root.name = 'StargatePlazaCampus'
  scene.add(root)

  const BOUNDS = 31 // Safe playable square inner radius (±31m inside 72m plaza)

  // ── Golden-Hour Lighting & Atmospheric Shadows ────────────────────────────
  const sun = studio.makeShadowKey({
    color: 0xffc88a,
    intensity: 3.15,
    pos: [38, 23, 28],
    range: 46,
  })
  sun.shadow.camera.far = 140
  sun.shadow.bias = -0.00035
  sun.shadow.normalBias = 0.035

  const hemi = new THREE.HemisphereLight(0xffe1be, 0x3b4d68, 0.88)
  scene.add(hemi)

  const coolFill = new THREE.DirectionalLight(0x9ac0ff, 0.52)
  coolFill.position.set(-28, 15, -24)
  scene.add(coolFill)

  // Practical landmark accent lights (kept lean for rock-solid 60 FPS)
  const dockLight = new THREE.PointLight(0x2ce6ff, 18, 24, 1.7)
  dockLight.position.set(0, 3.6, -32.2)
  scene.add(dockLight)

  const warnLight = new THREE.PointLight(0xff9c2a, 12, 18, 1.8)
  warnLight.position.set(0, 6.8, -30.5)
  scene.add(warnLight)

  const kioskLight = new THREE.PointLight(0x42ffad, 16, 20, 1.75)
  kioskLight.position.set(24.0, 3.0, 0)
  scene.add(kioskLight)

  // ── PBR Shared Textures & Materials ──────────────────────────────────────
  const paverTex = makePlazaPavers(14, 14)
  const glassTex = makeGlassFacade(4, 2)
  const titaniumTex = makeBrushedTitanium(2, 2, '#36e6ff')
  const concreteTex = makeBrutalistConcrete(5, 2)
  const rackTex = makeServerRackTexture(['#36e6ff', '#42ffad', '#ffaa33'])
  const waterBumpTex = makeWaterBumpTexture()
  const boostPadTex = makeBoostPadTexture()
  const hazardTex = makeHazardStripeTexture()

  const paverMat = new THREE.MeshStandardMaterial({
    map: paverTex.map,
    roughnessMap: paverTex.roughnessMap,
    bumpMap: paverTex.bumpMap,
    bumpScale: 0.045,
    roughness: 0.92,
    metalness: 0.05,
  })

  const glassMat = new THREE.MeshPhysicalMaterial({
    map: glassTex.map,
    roughnessMap: glassTex.roughnessMap,
    bumpMap: glassTex.bumpMap,
    bumpScale: 0.025,
    emissiveMap: glassTex.emissiveMap,
    emissive: new THREE.Color('#ffd392'),
    emissiveIntensity: 0.95,
    roughness: 0.14,
    metalness: 0.28,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    reflectivity: 1.0,
    envMapIntensity: 1.45,
  })

  const lobbyGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xffd7a4,
    emissive: 0xffb366,
    emissiveIntensity: 0.42,
    roughness: 0.12,
    metalness: 0.15,
    transparent: true,
    opacity: 0.85,
  })

  const titaniumMat = new THREE.MeshStandardMaterial({
    map: titaniumTex.map,
    roughnessMap: titaniumTex.roughnessMap,
    bumpMap: titaniumTex.bumpMap,
    bumpScale: 0.018,
    metalness: 0.86,
    roughness: 0.3,
  })

  const concreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex.map,
    roughnessMap: concreteTex.roughnessMap,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.03,
    color: 0xbcb6ac,
    roughness: 0.88,
    metalness: 0.06,
  })

  const planterConcreteMat = new THREE.MeshStandardMaterial({
    map: concreteTex.map,
    roughnessMap: concreteTex.roughnessMap,
    bumpMap: concreteTex.bumpMap,
    bumpScale: 0.02,
    color: 0xd8d1c4,
    roughness: 0.82,
    metalness: 0.04,
  })

  const chromeMat = new THREE.MeshStandardMaterial({
    color: 0xe6edf5,
    metalness: 0.98,
    roughness: 0.08,
    envMapIntensity: 1.6,
  })

  const darkMetalMat = new THREE.MeshStandardMaterial({
    color: 0x1b212b,
    metalness: 0.72,
    roughness: 0.42,
  })

  const hazardMat = new THREE.MeshStandardMaterial({
    map: hazardTex,
    roughness: 0.65,
    metalness: 0.12,
  })

  const rackMat = new THREE.MeshStandardMaterial({
    map: rackTex.map,
    roughnessMap: rackTex.roughnessMap,
    bumpMap: rackTex.bumpMap,
    bumpScale: 0.03,
    emissiveMap: rackTex.emissiveMap,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.55,
    metalness: 0.68,
    roughness: 0.36,
  })

  // ── 72m × 72m Plaza Floor + Outer Horizon Grounds ────────────────────────
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(72, 72), paverMat)
  floor.rotation.x = -Math.PI / 2
  floor.receiveShadow = true
  root.add(floor)

  // Extended distant ground skirt & golden hills silhouette so aerial shots feel vast
  const outerGround = new THREE.Mesh(
    new THREE.CircleGeometry(185, 48),
    new THREE.MeshStandardMaterial({ color: 0x7b7260, roughness: 0.98, metalness: 0 }),
  )
  outerGround.rotation.x = -Math.PI / 2
  outerGround.position.y = -0.14
  root.add(outerGround)

  const hillMat = new THREE.MeshStandardMaterial({
    color: 0x9b825d,
    roughness: 0.96,
    metalness: 0,
  })
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2
    const hill = new THREE.Mesh(new THREE.SphereGeometry(32 + (i % 3) * 10, 16, 10), hillMat)
    hill.scale.set(1.8, 0.34 + (i % 2) * 0.12, 1.35)
    hill.position.set(Math.cos(ang) * 128, -4.5, Math.sin(ang) * 128)
    root.add(hill)
  }

  // Architectural inlaid brushed-steel lane accents & drainage grates
  const laneAccentMat = new THREE.MeshStandardMaterial({
    color: 0x4b535e,
    metalness: 0.8,
    roughness: 0.36,
  })
  const grateRing = new THREE.Mesh(new THREE.RingGeometry(15.65, 16.35, 64), laneAccentMat)
  grateRing.rotation.x = -Math.PI / 2
  grateRing.position.y = 0.012
  grateRing.receiveShadow = true
  root.add(grateRing)

  const outerTrackRing = new THREE.Mesh(new THREE.RingGeometry(24.75, 25.15, 72), laneAccentMat)
  outerTrackRing.rotation.x = -Math.PI / 2
  outerTrackRing.position.y = 0.01
  outerTrackRing.receiveShadow = true
  root.add(outerTrackRing)

  for (const offset of [-30.6, 30.6]) {
    const drainX = new THREE.Mesh(new THREE.PlaneGeometry(62, 0.42), laneAccentMat)
    drainX.rotation.x = -Math.PI / 2
    drainX.position.set(0, 0.014, offset)
    drainX.receiveShadow = true
    root.add(drainX)

    const drainZ = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 62), laneAccentMat)
    drainZ.rotation.x = -Math.PI / 2
    drainZ.position.set(offset, 0.014, 0)
    drainZ.receiveShadow = true
    root.add(drainZ)
  }

  // North loading dock concrete apron & walkable yellow/black cable ramps
  const apron = new THREE.Mesh(new THREE.PlaneGeometry(24, 9.5), concreteMat)
  apron.rotation.x = -Math.PI / 2
  apron.position.set(0, 0.018, -29.8)
  apron.receiveShadow = true
  root.add(apron)

  for (const rx of [-5.8, 5.8]) {
    const flatRamp = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.06, 8.2), hazardMat)
    flatRamp.position.set(rx, 0.03, -25.2)
    flatRamp.receiveShadow = true
    root.add(flatRamp)
  }

  // ── Outer Concrete Perimeter Curbs & Warm Architectural Bollard Lights ───
  const curbH = 0.42
  const curbMat = planterConcreteMat
  const northCurbL = new THREE.Mesh(new THREE.BoxGeometry(27, curbH, 0.72), curbMat)
  northCurbL.position.set(-22.5, curbH / 2, -34.6)
  northCurbL.receiveShadow = true
  northCurbL.castShadow = true
  root.add(northCurbL)
  const northCurbR = northCurbL.clone()
  northCurbR.position.x = 22.5
  root.add(northCurbR)

  for (const s of [-1, 1]) {
    const ewCurb = new THREE.Mesh(new THREE.BoxGeometry(0.72, curbH, 70), curbMat)
    ewCurb.position.set(s * 34.6, curbH / 2, 0)
    ewCurb.receiveShadow = true
    ewCurb.castShadow = true
    root.add(ewCurb)
  }
  const southCurb = new THREE.Mesh(new THREE.BoxGeometry(70, curbH, 0.72), curbMat)
  southCurb.position.set(0, curbH / 2, 34.6)
  southCurb.receiveShadow = true
  southCurb.castShadow = true
  root.add(southCurb)

  const bollardBodyGeo = new THREE.CylinderGeometry(0.11, 0.13, 0.96, 10)
  const bollardGlowGeo = new THREE.CylinderGeometry(0.095, 0.095, 0.22, 10)
  const bollardGlowMat = new THREE.MeshStandardMaterial({
    color: 0xffe6b8,
    emissive: 0xffb85c,
    emissiveIntensity: 2.2,
    roughness: 0.2,
  })
  const bollardCapGeo = new THREE.CylinderGeometry(0.125, 0.125, 0.08, 10)
  const addBollard = (x, z) => {
    const b = new THREE.Mesh(bollardBodyGeo, darkMetalMat)
    b.position.set(x, 0.48, z)
    b.castShadow = true
    root.add(b)
    const g = new THREE.Mesh(bollardGlowGeo, bollardGlowMat)
    g.position.set(x, 0.85, z)
    root.add(g)
    const c = new THREE.Mesh(bollardCapGeo, darkMetalMat)
    c.position.set(x, 1.0, z)
    root.add(c)
  }
  for (let p = -28; p <= 28; p += 14) {
    if (Math.abs(p) > 8) addBollard(p, -33.1)
    addBollard(p, 33.1)
    addBollard(-33.1, p)
    if (Math.abs(p) > 6) addBollard(33.1, p)
  }

  // ── Surrounding 3-Story Glass & Brushed-Aluminum Tech Campus Buildings ───
  // North Hero Wing (with Loading Dock center cutout)
  root.add(
    buildCampusWing({
      width: 78,
      depth: 12,
      height: 15.2,
      pos: [0, 0, -41.5],
      rotY: 0,
      glassMat,
      concreteMat,
      metalMat: titaniumMat,
      lobbyGlassMat,
      cutoutCenterGap: true,
    }),
  )
  // West Wing
  root.add(
    buildCampusWing({
      width: 74,
      depth: 12,
      height: 14.6,
      pos: [-42.2, 0, 0],
      rotY: Math.PI / 2,
      glassMat,
      concreteMat,
      metalMat: titaniumMat,
      lobbyGlassMat,
    }),
  )
  // East Wing
  root.add(
    buildCampusWing({
      width: 74,
      depth: 12,
      height: 14.6,
      pos: [42.2, 0, 0],
      rotY: -Math.PI / 2,
      glassMat,
      concreteMat,
      metalMat: titaniumMat,
      lobbyGlassMat,
    }),
  )
  // South Terraced Glass Pavilion (slightly lower so chase camera catches golden sky!)
  root.add(
    buildCampusWing({
      width: 78,
      depth: 10,
      height: 9.2,
      pos: [0, 0, 42.2],
      rotY: Math.PI,
      glassMat,
      concreteMat,
      metalMat: titaniumMat,
      lobbyGlassMat,
      addRoofHvac: false,
    }),
  )

  // ── Hero Data-Center Loading Dock (North wall, z = -34) ──────────────────
  const dock = new THREE.Group()
  dock.position.set(0, 0, -35.5)
  root.add(dock)

  // Recessed interior bay chamber
  const bayBack = new THREE.Mesh(
    new THREE.BoxGeometry(17.4, 6.6, 0.5),
    new THREE.MeshStandardMaterial({ color: 0x0a1017, roughness: 0.9 }),
  )
  bayBack.position.set(0, 3.3, -5.8)
  dock.add(bayBack)

  const bayFloor = new THREE.Mesh(new THREE.BoxGeometry(17.4, 0.25, 6.6), concreteMat)
  bayFloor.position.set(0, 0.125, -2.5)
  bayFloor.receiveShadow = true
  dock.add(bayFloor)

  const bayCeil = new THREE.Mesh(new THREE.BoxGeometry(17.8, 0.45, 7.2), darkMetalMat)
  bayCeil.position.set(0, 6.55, -2.4)
  dock.add(bayCeil)

  for (const sx of [-8.6, 0, 8.6]) {
    const mull = new THREE.Mesh(new THREE.BoxGeometry(sx === 0 ? 0.9 : 1.1, 6.8, 6.4), titaniumMat)
    mull.position.set(sx, 3.4, -2.4)
    mull.castShadow = true
    dock.add(mull)
  }

  // Rolled-up ribbed titanium bay doors sitting above both open bays
  for (const bx of [-4.25, 4.25]) {
    const coil = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.46, 7.4, 14), titaniumMat)
    coil.rotation.z = Math.PI / 2
    coil.position.set(bx, 5.85, 0.35)
    dock.add(coil)

    // Rows of glowing GPU server racks visible inside the open bay!
    for (let r = 0; r < 3; r++) {
      const rack = new THREE.Mesh(new THREE.BoxGeometry(1.75, 4.1, 1.35), rackMat)
      rack.position.set(bx - 2.0 + r * 2.0, 2.25, -3.55)
      dock.add(rack)
    }

    // Yellow safety dock bollards protecting corners
    for (const dx of [-3.65, 3.65]) {
      const sb = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.1, 12), hazardMat)
      sb.position.set(bx + dx, 0.55, 1.15)
      sb.castShadow = true
      dock.add(sb)
    }
  }

  // Flashing amber warning strip: "OOM: 0 BYTES FREE"
  const warnTex = makeNeonSignTexture(
    'OOM: 0 BYTES FREE',
    'CRITICAL MEMORY EXHAUSTION • GPU CLUSTER HALTED',
    '#ff9d2e',
    '#ff3b3b',
  )
  const warnMat = new THREE.MeshStandardMaterial({
    map: warnTex,
    emissiveMap: warnTex,
    emissive: new THREE.Color('#ffaa3a'),
    emissiveIntensity: 1.55,
    roughness: 0.25,
    metalness: 0.15,
  })
  const warnFrame = new THREE.Mesh(new THREE.BoxGeometry(15.2, 2.35, 0.55), darkMetalMat)
  warnFrame.position.set(0, 7.9, 0.85)
  dock.add(warnFrame)
  const warnSign = new THREE.Mesh(new THREE.PlaneGeometry(14.5, 2.0), warnMat)
  warnSign.position.set(0, 7.9, 1.16)
  dock.add(warnSign)

  // Flashing amber corner warning beacons
  const beaconMat = new THREE.MeshBasicMaterial({ color: 0xffaa22 })
  for (const bx of [-7.85, 7.85]) {
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), beaconMat)
    beacon.position.set(bx, 7.9, 1.15)
    dock.add(beacon)
  }

  // Giant Angled Rooftop Billboard: "URGENT: NEED 10 TRILLION GB DDR5"
  const billTex = makeNeonSignTexture(
    'URGENT: NEED 10 TRILLION GB DDR5',
    'STARGATE CLUSTER OUT OF MEMORY • BRING STICKS TO LOADING DOCK',
    '#ffaa3a',
    '#42ffad',
  )
  const billMat = new THREE.MeshStandardMaterial({
    map: billTex,
    emissiveMap: billTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.18,
    roughness: 0.26,
    metalness: 0.12,
  })
  const billboard = new THREE.Group()
  billboard.position.set(0, 19.8, -36.5)
  billboard.rotation.x = 0.08 // angled gently down toward plaza!
  root.add(billboard)

  const billBack = new THREE.Mesh(new THREE.BoxGeometry(27.6, 8.8, 0.8), darkMetalMat)
  billBack.castShadow = true
  billboard.add(billBack)
  const billFace = new THREE.Mesh(new THREE.PlaneGeometry(26.6, 8.0), billMat)
  billFace.position.z = 0.43
  billboard.add(billFace)

  // Brushed steel support trusses connecting billboard to rooftop
  for (const tx of [-9.5, 0, 9.5]) {
    const strut = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.2, 0.55), titaniumMat)
    strut.position.set(tx, -5.1, -0.6)
    billboard.add(strut)
  }

  // ── Obstacles & Boost Pads Registry ──────────────────────────────────────
  const obstacles = []
  const boostPads = []

  // ── Central Reflective Water Basin & Infinity-Ring Sculpture ───────────
  const basinOuter = new THREE.Mesh(new THREE.CylinderGeometry(4.32, 4.46, 0.54, 48), planterConcreteMat)
  basinOuter.position.y = 0.27
  basinOuter.castShadow = true
  basinOuter.receiveShadow = true
  root.add(basinOuter)

  const basinInnerFloor = new THREE.Mesh(
    new THREE.CylinderGeometry(3.86, 3.86, 0.56, 48),
    new THREE.MeshStandardMaterial({ color: 0x162834, roughness: 0.65, metalness: 0.12 }),
  )
  basinInnerFloor.position.y = 0.18
  root.add(basinInnerFloor)

  const waterMat = new THREE.MeshPhysicalMaterial({
    color: 0x2a667c,
    roughness: 0.04,
    metalness: 0.16,
    clearcoat: 1.0,
    clearcoatRoughness: 0.03,
    bumpMap: waterBumpTex,
    bumpScale: 0.035,
    envMapIntensity: 1.9,
    transparent: true,
    opacity: 0.88,
  })
  const waterDisc = new THREE.Mesh(new THREE.CircleGeometry(3.88, 48), waterMat)
  waterDisc.rotation.x = -Math.PI / 2
  waterDisc.position.y = 0.48
  waterDisc.receiveShadow = true
  root.add(waterDisc)

  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 1.38, 0.96, 32), darkMetalMat)
  plinth.position.y = 0.48
  plinth.castShadow = true
  plinth.receiveShadow = true
  root.add(plinth)

  const infinity = buildInfinityRingSculpture(chromeMat)
  root.add(infinity.group)

  obstacles.push({ x: 0, z: 0, r: 4.55, label: 'fountain' })

  // ── 4 Raised Concrete Planters, Benches & Sculptural Trees ───────────────
  const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2c20, roughness: 0.98 })
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x8f5d32, roughness: 0.68, metalness: 0.05 })
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x4c3a2c, roughness: 0.94 })
  const leafGeo = new THREE.IcosahedronGeometry(1.0, 1)

  const planterPositions = [
    [-14, -12],
    [14, -12],
    [-14, 12],
    [14, 12],
  ]
  planterPositions.forEach(([px, pz], idx) => {
    const pg = new THREE.Group()
    pg.position.set(px, 0, pz)
    root.add(pg)

    const wall = new THREE.Mesh(new THREE.CylinderGeometry(2.34, 2.42, 0.66, 28), planterConcreteMat)
    wall.position.y = 0.33
    wall.castShadow = true
    wall.receiveShadow = true
    pg.add(wall)

    const coping = new THREE.Mesh(new THREE.CylinderGeometry(2.46, 2.42, 0.14, 28), concreteMat)
    coping.position.y = 0.68
    coping.castShadow = true
    coping.receiveShadow = true
    pg.add(coping)

    const soil = new THREE.Mesh(new THREE.CylinderGeometry(2.08, 2.08, 0.72, 24), soilMat)
    soil.position.y = 0.38
    soil.receiveShadow = true
    pg.add(soil)

    // Warm slatted timber bench segments curving on opposite sides
    for (const ang of [0.4, Math.PI + 0.4]) {
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.1, 0.46), woodMat)
      bench.position.set(Math.cos(ang) * 2.48, 0.56, Math.sin(ang) * 2.48)
      bench.rotation.y = -ang + Math.PI / 2
      bench.castShadow = true
      bench.receiveShadow = true
      pg.add(bench)
    }

    const tree = buildSculpturalTree(idx + 1, barkMat, leafGeo)
    tree.position.y = 0.66
    tree.rotation.y = idx * 1.4
    pg.add(tree)

    obstacles.push({ x: px, z: pz, r: 2.6, label: 'planter' })
  })

  // ── 4 Glowing Cyan Overclock Speed Boost Pads ────────────────────────────
  const padGeo = new THREE.CylinderGeometry(2.05, 2.15, 0.08, 32)
  const padFaceGeo = new THREE.CircleGeometry(2.0, 32)
  const padFaceMat = new THREE.MeshBasicMaterial({
    map: boostPadTex,
    transparent: true,
    opacity: 0.95,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  })
  const padRingGeo = new THREE.TorusGeometry(2.02, 0.06, 8, 36)
  padRingGeo.rotateX(Math.PI / 2)
  const padRingMat = new THREE.MeshBasicMaterial({
    color: 0x00f0ff,
  })

  const padCoords = [
    [-16, 0],
    [16, 0],
    [0, -16],
    [0, 16],
  ]
  const padVisuals = []
  padCoords.forEach(([x, z]) => {
    const g = new THREE.Group()
    g.position.set(x, 0.04, z)
    root.add(g)

    const base = new THREE.Mesh(padGeo, darkMetalMat)
    base.receiveShadow = true
    g.add(base)

    const face = new THREE.Mesh(padFaceGeo, padFaceMat)
    face.rotation.x = -Math.PI / 2
    face.position.y = 0.052
    g.add(face)

    const ring = new THREE.Mesh(padRingGeo, padRingMat)
    ring.position.y = 0.065
    g.add(ring)

    const pulseRing = new THREE.Mesh(padRingGeo, padRingMat.clone())
    pulseRing.material.transparent = true
    pulseRing.position.y = 0.14
    g.add(pulseRing)

    padVisuals.push({ face, pulseRing, phase: Math.random() * Math.PI * 2 })
    boostPads.push({ x, z, r: 2.1 })
  })

  // ── 3 Rolled-Out Server Transport Carts & Cable Ramps ────────────────────
  const cartSpecs = [
    { x: -9.5, z: -22.5, rot: 0.42 },
    { x: 19.5, z: -21.5, rot: -0.58 },
    { x: -21.5, z: 19.5, rot: 1.05 },
  ]
  cartSpecs.forEach(({ x, z, rot }) => {
    const cart = buildServerCart(titaniumMat, hazardMat, darkMetalMat)
    cart.position.set(x, 0, z)
    cart.rotation.y = rot
    root.add(cart)
    obstacles.push({ x, z, r: 1.6, label: 'cart' })
  })

  // ── Bright Glowing Glass Pop-Up Hardware Kiosk ("MICRO-RAM POP-UP") ─────
  const kiosk = new THREE.Group()
  kiosk.position.set(27.0, 0, 0)
  kiosk.rotation.y = -Math.PI / 2 // open front faces -X toward plaza center!
  root.add(kiosk)

  const kDeck = new THREE.Mesh(new THREE.BoxGeometry(6.2, 0.22, 4.0), darkMetalMat)
  kDeck.position.y = 0.11
  kDeck.receiveShadow = true
  kiosk.add(kDeck)

  const kBackGlass = new THREE.Mesh(new THREE.BoxGeometry(5.8, 3.3, 0.18), titaniumMat)
  kBackGlass.position.set(0, 1.85, -1.75)
  kBackGlass.castShadow = true
  kiosk.add(kBackGlass)

  const kGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xb8fff0,
    emissive: 0x2cffb4,
    emissiveIntensity: 0.28,
    roughness: 0.08,
    metalness: 0.05,
    transparent: true,
    opacity: 0.56,
  })
  for (const sx of [-2.82, 2.82]) {
    const sideGlass = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.3, 3.4), kGlassMat)
    sideGlass.position.set(sx, 1.85, -0.05)
    kiosk.add(sideGlass)
    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.6, 0.24), titaniumMat)
    pillar.position.set(sx, 1.9, 1.68)
    pillar.castShadow = true
    kiosk.add(pillar)
  }

  // Interior glowing counter & display plinths
  const kInteriorLight = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.12, 2.8),
    new THREE.MeshBasicMaterial({ color: 0xd8fff2 }),
  )
  kInteriorLight.position.set(0, 3.46, -0.1)
  kiosk.add(kInteriorLight)

  const kRoof = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.42, 4.8), titaniumMat)
  kRoof.position.set(0, 3.72, 0.15)
  kRoof.castShadow = true
  kiosk.add(kRoof)

  // Neon fascia sign: "MICRO-RAM POP-UP"
  const kioskTex = makeNeonSignTexture(
    'MICRO-RAM POP-UP',
    'OPEN 24/7 • LIMIT 1 DDR5 STICK PER COURIER',
    '#42ffad',
    '#00eaff',
  )
  const kioskSignMat = new THREE.MeshStandardMaterial({
    map: kioskTex,
    emissiveMap: kioskTex,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 1.45,
    roughness: 0.22,
  })
  const kSign = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 1.85), kioskSignMat)
  kSign.position.set(0, 4.78, 2.25)
  kiosk.add(kSign)
  const kSignBack = new THREE.Mesh(new THREE.BoxGeometry(6.5, 2.1, 0.35), darkMetalMat)
  kSignBack.position.set(0, 4.78, 2.02)
  kiosk.add(kSignBack)

  // Miniature emerald glowing display pedestals inside kiosk
  for (const dx of [-1.8, 1.8]) {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.1, 0.9), darkMetalMat)
    ped.position.set(dx, 0.72, -0.9)
    kiosk.add(ped)
    const glowBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.65, 0.28, 0.12),
      new THREE.MeshBasicMaterial({ color: 0x42ffad }),
    )
    glowBox.position.set(dx, 1.42, -0.9)
    kiosk.add(glowBox)
  }

  obstacles.push({ x: 27.0, z: 0, r: 3.1, label: 'kiosk' })

  // ── Subtle Golden-Hour Volumetric Sun Shafts & Floating Pollen Dust ──────
  addVolumetricBeam(root, {
    color: 0xffcf88,
    topRadius: 2.2,
    bottomRadius: 11.5,
    height: 36,
    opacity: 0.055,
    pos: [18, 22, 10],
    rot: [0.35, 0, 0.58],
  })
  addVolumetricBeam(root, {
    color: 0x36e6ff,
    topRadius: 1.6,
    bottomRadius: 6.5,
    height: 11,
    opacity: 0.075,
    pos: [0, 6.2, -33.2],
    rot: [-0.92, 0, 0],
  })

  const dust = createDustField(root, {
    count: 320,
    bounds: [66, 15, 66],
    origin: [0, 6.5, 0],
    color: 0xffe0a8,
    size: 0.24,
    opacity: 0.52,
  })

  // ── Smooth Collision Resolver (Player & NPCs share this) ─────────────────
  function resolveCollisions(x, z, entityRadius = 0.65) {
    let rx = x
    let rz = z
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < obstacles.length; i++) {
        const obs = obstacles[i]
        const dx = rx - obs.x
        const dz = rz - obs.z
        const minDist = obs.r + entityRadius
        const dSq = dx * dx + dz * dz
        if (dSq < minDist * minDist) {
          const d = Math.sqrt(dSq) || 0.0001
          const push = minDist - d
          rx += (dx / d) * push
          rz += (dz / d) * push
        }
      }
      if (rx > BOUNDS) rx = BOUNDS
      if (rx < -BOUNDS) rx = -BOUNDS
      if (rz > BOUNDS) rz = BOUNDS
      if (rz < -BOUNDS) rz = -BOUNDS
    }
    return { x: rx, z: rz }
  }

  function update(dt, time) {
    // Subtle shimmering ripples across reflective shallow water pool
    waterBumpTex.offset.x = (time * 0.045) % 1
    waterBumpTex.offset.y = (time * 0.032) % 1

    // Very gentle living shimmer on the infinity sculpture
    infinity.group.rotation.y = Math.sin(time * 0.25) * 0.06

    // Amber OOM warning pulse & beacon strobe
    const pulse = 0.5 + 0.5 * Math.sin(time * 7.5)
    warnMat.emissiveIntensity = 1.05 + pulse * 1.15
    warnLight.intensity = 7 + pulse * 10
    beaconMat.color.setHex(pulse > 0.55 ? 0xffbb33 : 0x5c2400)

    // Scroll & pulse Overclock speed boost pads
    for (const pv of padVisuals) {
      pv.face.rotation.z = time * 1.1 + pv.phase
      const w = (time * 1.35 + pv.phase * 0.25) % 1
      pv.pulseRing.scale.setScalar(0.65 + w * 0.62)
      pv.pulseRing.position.y = 0.08 + w * 0.52
      pv.pulseRing.material.opacity = (1 - w) * 0.68
    }

    dust.update(dt, time)
  }

  return {
    root,
    obstacles,
    boostPads,
    bounds: BOUNDS,
    spawnPoint: { x: 22.8, z: 0 },
    dockSpawnCenter: { x: 0, z: -29.2 },
    resolveCollisions,
    update,
  }
}

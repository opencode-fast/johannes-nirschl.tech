import * as THREE from '../shared/vendor/three.module.min.js'
import { makeRamStick } from './ram.js'
import { makeGlowSprite } from '../shared/pbr.js'

// 12 vibrant hoodie colors for young PC-builder / LAN-party couriers
const HOODIE_COLORS = [
  '#ff5e5b', // coral
  '#2d8cff', // electric blue
  '#7ae54a', // lime
  '#9b5de5', // violet
  '#ffd93d', // yellow
  '#00e5ff', // cyan
  '#ff47c2', // magenta
  '#17c3b2', // teal
  '#ff8c24', // orange
  '#6ef0b4', // mint
  '#5c6eff', // indigo
  '#f1f4f8', // white
]

const BACKPACK_COLORS = ['#222a38', '#334155', '#3b2d26', '#1e3a4c', '#2d243b', '#403421']
const PANTS_PALETTES = [
  { hex: '#253147', style: 'denim' }, // indigo denim
  { hex: '#262b34', style: 'denim' }, // charcoal denim
  { hex: '#4b4032', style: 'chino' }, // warm khaki chino
]
const SNEAKER_PALETTES = [
  { upper: '#1e2430', accent: '#00e5ff' },
  { upper: '#f0f3f8', accent: '#ff5e5b' },
  { upper: '#2d3340', accent: '#ffd93d' },
  { upper: '#b8322a', accent: '#f1f4f8' },
]
const SKIN_TONES = ['#f2c8a2', '#dca57c', '#b97c52', '#f5d4b6', '#8e5d3e', '#e8b893']
const HAIR_COLORS = ['#241c17', '#5c3c24', '#8c6239', '#18181f', '#6b2f24', '#d4a45a']
const EYE_COLORS = ['#3b5998', '#4a6b4e', '#523824', '#2c3e50', '#63472b', '#4e6e58']

const RUNNER_RADIUS = 0.62

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return { canvas, ctx: canvas.getContext('2d') }
}

function finalizeTex(canvas, { srgb = false, repeatX = 1, repeatY = 1, wrap = true } = {}) {
  const tex = new THREE.CanvasTexture(canvas)
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
  }
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

function shiftHex(hex, amt) {
  const c = new THREE.Color(hex)
  c.offsetHSL(0, 0, amt)
  return `#${c.getHexString()}`
}

function createRunnerAssets() {
  const hoodieMatCache = new Map()
  const pantsMatCache = new Map()
  const sneakerMatCache = new Map()
  const packMatCache = new Map()
  const skinMatCache = new Map()
  const hairMatCache = new Map()

  // Shared cotton knit bump & roughness maps (reused across all 12 hoodie colors)
  const cottonBumpCanvas = makeCanvas(128, 128)
  const cottonRoughCanvas = makeCanvas(128, 128)
  {
    const b = cottonBumpCanvas.ctx
    const r = cottonRoughCanvas.ctx
    b.fillStyle = 'rgb(128,128,128)'
    b.fillRect(0, 0, 128, 128)
    r.fillStyle = 'rgb(208,208,208)'
    r.fillRect(0, 0, 128, 128)
    for (let y = 0; y < 128; y += 2) {
      for (let x = 0; x < 128; x += 2) {
        const v = ((x + y) % 4 === 0 ? 148 : 108) + ((x * 17 + y * 31) % 16) - 8
        b.fillStyle = `rgb(${v},${v},${v})`
        b.fillRect(x, y, 2, 2)
        const rv = 196 + ((x * 13 + y * 7) % 28)
        r.fillStyle = `rgb(${rv},${rv},${rv})`
        r.fillRect(x, y, 2, 2)
      }
    }
  }
  const cottonBumpMap = finalizeTex(cottonBumpCanvas.canvas, { repeatX: 5, repeatY: 5 })
  const cottonRoughMap = finalizeTex(cottonRoughCanvas.canvas, { repeatX: 5, repeatY: 5 })

  // Shared denim/chino twill bump map
  const twillBumpCanvas = makeCanvas(128, 128)
  {
    const b = twillBumpCanvas.ctx
    b.fillStyle = 'rgb(128,128,128)'
    b.fillRect(0, 0, 128, 128)
    b.strokeStyle = 'rgba(255,255,255,0.18)'
    b.lineWidth = 1.5
    for (let i = -128; i < 256; i += 4) {
      b.beginPath()
      b.moveTo(i, 0)
      b.lineTo(i + 128, 128)
      b.stroke()
    }
  }
  const twillBumpMap = finalizeTex(twillBumpCanvas.canvas, { repeatX: 4, repeatY: 4 })

  // Shared hair strand bump map
  const hairBumpCanvas = makeCanvas(128, 128)
  {
    const b = hairBumpCanvas.ctx
    b.fillStyle = 'rgb(120,120,120)'
    b.fillRect(0, 0, 128, 128)
    for (let x = 0; x < 128; x += 2) {
      const shade = 95 + ((x * 29) % 60)
      b.fillStyle = `rgb(${shade},${shade},${shade})`
      b.fillRect(x, 0, 1.5, 128)
    }
  }
  const hairBumpMap = finalizeTex(hairBumpCanvas.canvas, { repeatX: 3, repeatY: 2 })

  function getHoodieMat(hex) {
    if (hoodieMatCache.has(hex)) return hoodieMatCache.get(hex)
    const { canvas, ctx } = makeCanvas(256, 256)
    ctx.fillStyle = hex
    ctx.fillRect(0, 0, 256, 256)

    // Subtle heather knit texture + fabric folds
    const darker = shiftHex(hex, -0.07)
    const lighter = shiftHex(hex, 0.06)
    for (let y = 0; y < 256; y += 3) {
      ctx.fillStyle = y % 6 === 0 ? darker : lighter
      ctx.globalAlpha = 0.08
      ctx.fillRect(0, y, 256, 1)
    }
    ctx.globalAlpha = 0.16
    ctx.strokeStyle = darker
    ctx.lineWidth = 3
    // Front kangaroo pocket & center seam hints
    ctx.strokeRect(56, 152, 144, 68)
    ctx.beginPath()
    ctx.moveTo(128, 20)
    ctx.lineTo(128, 152)
    ctx.stroke()
    ctx.globalAlpha = 1

    const map = finalizeTex(canvas, { srgb: true, repeatX: 1, repeatY: 1 })
    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: cottonBumpMap,
      bumpScale: 0.008,
      roughnessMap: cottonRoughMap,
      roughness: 0.84,
      metalness: 0.03,
    })
    hoodieMatCache.set(hex, mat)
    return mat
  }

  function getPantsMat(palette) {
    const key = `${palette.hex}_${palette.style}`
    if (pantsMatCache.has(key)) return pantsMatCache.get(key)
    const { canvas, ctx } = makeCanvas(128, 128)
    ctx.fillStyle = palette.hex
    ctx.fillRect(0, 0, 128, 128)

    const darker = shiftHex(palette.hex, -0.06)
    const lighter = shiftHex(palette.hex, 0.05)
    ctx.strokeStyle = darker
    ctx.lineWidth = 1.5
    ctx.globalAlpha = palette.style === 'denim' ? 0.25 : 0.12
    for (let i = -128; i < 256; i += 5) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i + 128, 128)
      ctx.stroke()
    }
    // Subtle vertical seam
    ctx.globalAlpha = 0.35
    ctx.strokeStyle = lighter
    ctx.beginPath()
    ctx.moveTo(64, 0)
    ctx.lineTo(64, 128)
    ctx.stroke()
    ctx.globalAlpha = 1

    const map = finalizeTex(canvas, { srgb: true, repeatX: 2, repeatY: 2 })
    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: twillBumpMap,
      bumpScale: 0.007,
      roughness: palette.style === 'denim' ? 0.85 : 0.78,
      metalness: 0.02,
    })
    pantsMatCache.set(key, mat)
    return mat
  }

  function getSneakerMat(palette) {
    const key = `${palette.upper}_${palette.accent}`
    if (sneakerMatCache.has(key)) return sneakerMatCache.get(key)
    const { canvas, ctx } = makeCanvas(128, 128)
    ctx.fillStyle = palette.upper
    ctx.fillRect(0, 0, 128, 128)

    // Breathable mesh pattern
    ctx.fillStyle = shiftHex(palette.upper, -0.08)
    for (let y = 8; y < 96; y += 6) {
      for (let x = 6; x < 122; x += 6) {
        ctx.fillRect(x, y, 2, 2)
      }
    }
    // Side leather/accent stripe
    ctx.fillStyle = palette.accent
    ctx.beginPath()
    ctx.moveTo(16, 86)
    ctx.lineTo(74, 52)
    ctx.lineTo(86, 62)
    ctx.lineTo(28, 96)
    ctx.closePath()
    ctx.fill()

    const map = finalizeTex(canvas, { srgb: true, wrap: false })
    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: cottonBumpMap,
      bumpScale: 0.005,
      roughness: 0.52,
      metalness: 0.06,
    })
    sneakerMatCache.set(key, mat)
    return mat
  }

  function getPackMat(hex) {
    if (packMatCache.has(hex)) return packMatCache.get(hex)
    const { canvas, ctx } = makeCanvas(128, 128)
    ctx.fillStyle = hex
    ctx.fillRect(0, 0, 128, 128)
    ctx.strokeStyle = shiftHex(hex, -0.08)
    ctx.lineWidth = 1
    ctx.globalAlpha = 0.25
    for (let i = 0; i < 128; i += 4) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, 128)
      ctx.moveTo(0, i)
      ctx.lineTo(128, i)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    const map = finalizeTex(canvas, { srgb: true, repeatX: 2, repeatY: 2 })
    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: cottonBumpMap,
      bumpScale: 0.009,
      roughness: 0.72,
      metalness: 0.08,
    })
    packMatCache.set(hex, mat)
    return mat
  }

  function getSkinAndFaceMat(skinHex, eyeHex) {
    const key = `${skinHex}_${eyeHex}`
    if (skinMatCache.has(key)) return skinMatCache.get(key)

    const plainMat = new THREE.MeshStandardMaterial({
      color: skinHex,
      roughness: 0.62,
      metalness: 0.02,
    })

    // 256x256 facial UV map (SphereGeometry rotated -PI/2 puts u=0.5 at +Z front)
    const { canvas, ctx } = makeCanvas(256, 256)
    ctx.fillStyle = skinHex
    ctx.fillRect(0, 0, 256, 256)

    // Subtle cheek blush & warm mid-face shading
    const blush = ctx.createRadialGradient(98, 146, 3, 98, 146, 22)
    blush.addColorStop(0, 'rgba(215,105,95,0.22)')
    blush.addColorStop(1, 'rgba(215,105,95,0)')
    ctx.fillStyle = blush
    ctx.fillRect(72, 120, 52, 52)

    const blushR = ctx.createRadialGradient(158, 146, 3, 158, 146, 22)
    blushR.addColorStop(0, 'rgba(215,105,95,0.22)')
    blushR.addColorStop(1, 'rgba(215,105,95,0)')
    ctx.fillStyle = blushR
    ctx.fillRect(132, 120, 52, 52)

    // Under-eye & nose bridge subtle contour
    ctx.fillStyle = shiftHex(skinHex, -0.08)
    ctx.globalAlpha = 0.28
    ctx.fillRect(123, 114, 10, 28)
    ctx.globalAlpha = 1

    // Realistic eyes (sclera, colored iris, dark pupil, white catchlight)
    for (const ex of [108, 148]) {
      // Eye socket shadow
      ctx.fillStyle = shiftHex(skinHex, -0.14)
      ctx.beginPath()
      ctx.ellipse(ex, 120, 12, 7.5, 0, 0, Math.PI * 2)
      ctx.fill()

      // Sclera
      ctx.fillStyle = '#f4f6f9'
      ctx.beginPath()
      ctx.ellipse(ex, 120, 10, 5.8, 0, 0, Math.PI * 2)
      ctx.fill()

      // Iris
      ctx.fillStyle = eyeHex
      ctx.beginPath()
      ctx.arc(ex, 120, 4.6, 0, Math.PI * 2)
      ctx.fill()

      // Pupil
      ctx.fillStyle = '#0d1016'
      ctx.beginPath()
      ctx.arc(ex, 120, 2.3, 0, Math.PI * 2)
      ctx.fill()

      // Catchlight
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(ex - 1.4, 118.6, 1.1, 0, Math.PI * 2)
      ctx.fill()

      // Upper lash line
      ctx.strokeStyle = '#1b1614'
      ctx.lineWidth = 2.0
      ctx.beginPath()
      ctx.ellipse(ex, 119.5, 10.2, 5.8, 0, Math.PI * 1.1, Math.PI * 1.9)
      ctx.stroke()
    }

    // Eyebrows (expressive slight sprint/panic arch)
    ctx.strokeStyle = '#241a14'
    ctx.lineWidth = 3.2
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.moveTo(96, 107)
    ctx.quadraticCurveTo(108, 102, 119, 106)
    ctx.moveTo(137, 106)
    ctx.quadraticCurveTo(148, 102, 160, 107)
    ctx.stroke()

    // Mouth (tense open sprint/exertion expression)
    ctx.fillStyle = shiftHex(skinHex, -0.25)
    ctx.beginPath()
    ctx.ellipse(128, 164, 9.5, 4.2, 0, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#4a1e1c'
    ctx.beginPath()
    ctx.ellipse(128, 164.5, 7.2, 2.4, 0, 0, Math.PI * 2)
    ctx.fill()

    const faceMap = finalizeTex(canvas, { srgb: true, wrap: false })
    const faceMat = new THREE.MeshStandardMaterial({
      map: faceMap,
      roughness: 0.60,
      metalness: 0.02,
    })
    const res = { plainMat, faceMat }
    skinMatCache.set(key, res)
    return res
  }

  function getHairMat(hex) {
    if (hairMatCache.has(hex)) return hairMatCache.get(hex)
    const { canvas, ctx } = makeCanvas(128, 128)
    ctx.fillStyle = hex
    ctx.fillRect(0, 0, 128, 128)
    const lighter = shiftHex(hex, 0.07)
    const darker = shiftHex(hex, -0.07)
    for (let x = 0; x < 128; x += 3) {
      ctx.fillStyle = x % 6 === 0 ? lighter : darker
      ctx.globalAlpha = 0.22
      ctx.fillRect(x, 0, 1.5, 128)
    }
    ctx.globalAlpha = 1
    const map = finalizeTex(canvas, { srgb: true, repeatX: 2, repeatY: 1 })
    const mat = new THREE.MeshStandardMaterial({
      map,
      bumpMap: hairBumpMap,
      bumpScale: 0.008,
      roughness: 0.78,
      metalness: 0.04,
    })
    hairMatCache.set(hex, mat)
    return mat
  }

  // ── Shared Sculpted Anatomical Geometries ────────────────────────────────
  // Torso LatheGeometry: waist (y=0) -> ribcage -> chest -> sloped shoulders (y=0.46)
  const torsoProfile = [
    new THREE.Vector2(0.001, 0.0),
    new THREE.Vector2(0.145, 0.01),
    new THREE.Vector2(0.155, 0.09),
    new THREE.Vector2(0.168, 0.18),
    new THREE.Vector2(0.188, 0.30),
    new THREE.Vector2(0.194, 0.38),
    new THREE.Vector2(0.165, 0.43),
    new THREE.Vector2(0.088, 0.46),
    new THREE.Vector2(0.001, 0.465),
  ]
  const torsoGeo = new THREE.LatheGeometry(torsoProfile, 16)
  torsoGeo.scale(1.06, 1.0, 0.68)

  // Pelvis / hips
  const pelvisGeo = new THREE.CylinderGeometry(0.158, 0.148, 0.14, 14)
  pelvisGeo.scale(1.06, 1.0, 0.72)

  // Kangaroo pocket front panel
  const pocketGeo = new THREE.CylinderGeometry(0.162, 0.155, 0.15, 12, 1, false, -0.7, 1.4)
  pocketGeo.scale(1.05, 1.0, 0.72)

  // Hoodie bunched collar + back hood pouch
  const hoodCollarGeo = new THREE.TorusGeometry(0.105, 0.042, 8, 16)
  const hoodPouchGeo = new THREE.SphereGeometry(0.115, 10, 8)
  hoodPouchGeo.scale(1.15, 0.68, 0.75)

  // Drawstring & aglet
  const drawstringGeo = new THREE.CylinderGeometry(0.006, 0.006, 0.16, 6)

  // Head & neck
  const neckGeo = new THREE.CylinderGeometry(0.056, 0.068, 0.10, 10)
  const skullGeo = new THREE.SphereGeometry(0.132, 20, 16)
  skullGeo.scale(0.92, 1.06, 0.98)
  const noseGeo = new THREE.ConeGeometry(0.018, 0.046, 6)
  const earGeo = new THREE.SphereGeometry(0.026, 8, 6)
  earGeo.scale(0.45, 1.0, 0.75)

  // Arms: upper arm (0.23m), elbow sphere, forearm (0.22m), cuff, hand
  const upperArmGeo = new THREE.CylinderGeometry(0.052, 0.044, 0.23, 10)
  const elbowGeo = new THREE.SphereGeometry(0.045, 8, 8)
  const forearmGeo = new THREE.CylinderGeometry(0.043, 0.036, 0.21, 10)
  const cuffGeo = new THREE.CylinderGeometry(0.041, 0.039, 0.035, 10)
  const handGeo = new THREE.SphereGeometry(0.038, 10, 8)
  handGeo.scale(0.85, 1.12, 0.65)

  // Legs: thigh (0.36m), knee sphere, calf (0.34m)
  const thighGeo = new THREE.CylinderGeometry(0.072, 0.055, 0.36, 12)
  const kneeGeo = new THREE.SphereGeometry(0.054, 10, 8)
  const calfGeo = new THREE.CylinderGeometry(0.053, 0.041, 0.34, 12)

  // Sneaker parts (total height ~0.095m, sole bottom at -0.08 from ankle)
  const shoeSoleGeo = new THREE.BoxGeometry(0.102, 0.032, 0.215)
  const shoeUpperGeo = new THREE.BoxGeometry(0.094, 0.058, 0.165)
  const shoeToeGeo = new THREE.SphereGeometry(0.047, 10, 8)
  shoeToeGeo.scale(1.0, 0.62, 1.35)
  const shoeTongueGeo = new THREE.BoxGeometry(0.058, 0.042, 0.024)
  const laceGeo = new THREE.BoxGeometry(0.056, 0.008, 0.012)

  // Detailed beveled backpack
  const packShape = new THREE.Shape()
  const pw = 0.135
  const ph = 0.165
  const pr = 0.03
  packShape.moveTo(-pw + pr, -ph)
  packShape.lineTo(pw - pr, -ph)
  packShape.quadraticCurveTo(pw, -ph, pw, -ph + pr)
  packShape.lineTo(pw, ph - pr)
  packShape.quadraticCurveTo(pw, ph, pw - pr, ph)
  packShape.lineTo(-pw + pr, ph)
  packShape.quadraticCurveTo(-pw, ph, -pw, ph - pr)
  packShape.lineTo(-pw, -ph + pr)
  packShape.quadraticCurveTo(-pw, -ph, -pw + pr, -ph)
  const packBodyGeo = new THREE.ExtrudeGeometry(packShape, {
    depth: 0.11,
    bevelEnabled: true,
    bevelThickness: 0.018,
    bevelSize: 0.015,
    bevelSegments: 2,
  })
  packBodyGeo.center()
  const packPocketGeo = new THREE.BoxGeometry(0.20, 0.14, 0.045)
  const packZipGeo = new THREE.BoxGeometry(0.21, 0.012, 0.016)
  const strapGeo = new THREE.BoxGeometry(0.044, 0.34, 0.024)

  // Hair / Cap / Beanie / Headset geometries
  const capCrownGeo = new THREE.SphereGeometry(0.136, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.52)
  capCrownGeo.scale(0.95, 1.02, 1.02)
  const capBrimGeo = new THREE.CylinderGeometry(0.13, 0.135, 0.014, 14, 1, false, -0.75, 1.5)
  const hairCapGeo = new THREE.SphereGeometry(0.137, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58)
  hairCapGeo.scale(0.95, 1.06, 1.02)
  const hairCurlGeo = new THREE.SphereGeometry(0.048, 8, 6)
  const beanieCuffGeo = new THREE.TorusGeometry(0.128, 0.028, 8, 18)
  const headsetBandGeo = new THREE.TorusGeometry(0.145, 0.015, 6, 16, Math.PI)
  const headsetCupGeo = new THREE.CylinderGeometry(0.042, 0.042, 0.032, 12)

  // Shared static materials
  const soleMat = new THREE.MeshStandardMaterial({ color: 0xf4f6fa, roughness: 0.48, metalness: 0.02 })
  const laceMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.65 })
  const zipMat = new THREE.MeshStandardMaterial({ color: 0xb8c4d4, metalness: 0.85, roughness: 0.25 })
  const drawMat = new THREE.MeshStandardMaterial({ color: 0xeaf0f6, roughness: 0.7 })
  const headsetMat = new THREE.MeshStandardMaterial({ color: 0x161b24, metalness: 0.55, roughness: 0.35 })

  return {
    getHoodieMat,
    getPantsMat,
    getSneakerMat,
    getPackMat,
    getSkinAndFaceMat,
    getHairMat,
    soleMat,
    laceMat,
    zipMat,
    drawMat,
    headsetMat,
    geo: {
      torsoGeo,
      pelvisGeo,
      pocketGeo,
      hoodCollarGeo,
      hoodPouchGeo,
      drawstringGeo,
      neckGeo,
      skullGeo,
      noseGeo,
      earGeo,
      upperArmGeo,
      elbowGeo,
      forearmGeo,
      cuffGeo,
      handGeo,
      thighGeo,
      kneeGeo,
      calfGeo,
      shoeSoleGeo,
      shoeUpperGeo,
      shoeToeGeo,
      shoeTongueGeo,
      laceGeo,
      packBodyGeo,
      packPocketGeo,
      packZipGeo,
      strapGeo,
      capCrownGeo,
      capBrimGeo,
      hairCapGeo,
      hairCurlGeo,
      beanieCuffGeo,
      headsetBandGeo,
      headsetCupGeo,
    },
  }
}

function buildRunnerRig(index, assets) {
  const hoodieHex = HOODIE_COLORS[index % HOODIE_COLORS.length]
  const backpackHex = BACKPACK_COLORS[index % BACKPACK_COLORS.length]
  const pantsPalette = PANTS_PALETTES[index % PANTS_PALETTES.length]
  const sneakerPalette = SNEAKER_PALETTES[index % SNEAKER_PALETTES.length]
  const skinHex = SKIN_TONES[index % SKIN_TONES.length]
  const hairHex = HAIR_COLORS[(index * 3) % HAIR_COLORS.length]
  const eyeHex = EYE_COLORS[index % EYE_COLORS.length]

  const hoodieMat = assets.getHoodieMat(hoodieHex)
  const pantsMat = assets.getPantsMat(pantsPalette)
  const sneakerMat = assets.getSneakerMat(sneakerPalette)
  const packMat = assets.getPackMat(backpackHex)
  const { plainMat: skinMat, faceMat } = assets.getSkinAndFaceMat(skinHex, eyeHex)
  const hairMat = assets.getHairMat(hairHex)
  const g = assets.geo

  const group = new THREE.Group()
  const rig = new THREE.Group()
  // Natural height variation (~1.52m - 1.62m)
  const heightScale = 0.97 + (index % 5) * 0.015
  rig.scale.setScalar(heightScale)
  group.add(rig)

  // ── Pelvis / Hips (y = 0.78) ─────────────────────────────────────────────
  const pelvis = new THREE.Mesh(g.pelvisGeo, pantsMat)
  pelvis.position.y = 0.78
  pelvis.castShadow = true
  rig.add(pelvis)

  // ── Sculpted Torso (waist at y = 0.80, shoulders at y = 1.24) ────────────
  const torso = new THREE.Group()
  torso.position.y = 0.80
  rig.add(torso)

  const chestMesh = new THREE.Mesh(g.torsoGeo, hoodieMat)
  chestMesh.castShadow = true
  chestMesh.receiveShadow = true
  torso.add(chestMesh)

  // Front kangaroo pocket
  const pocket = new THREE.Mesh(g.pocketGeo, hoodieMat)
  pocket.position.set(0, 0.11, 0.018)
  torso.add(pocket)

  // Hoodie drawstrings
  for (const sx of [-0.032, 0.032]) {
    const cord = new THREE.Mesh(g.drawstringGeo, assets.drawMat)
    cord.position.set(sx, 0.34, 0.135)
    cord.rotation.x = -0.08
    torso.add(cord)
  }

  // Draped hoodie collar & back hood pouch
  const hoodCollar = new THREE.Mesh(g.hoodCollarGeo, hoodieMat)
  hoodCollar.rotation.x = Math.PI / 2 + 0.18
  hoodCollar.position.set(0, 0.44, -0.015)
  torso.add(hoodCollar)

  const hoodPouch = new THREE.Mesh(g.hoodPouchGeo, hoodieMat)
  hoodPouch.position.set(0, 0.39, -0.145)
  hoodPouch.rotation.x = 0.35
  torso.add(hoodPouch)

  // ── Detailed Canvas Backpack + Straps ────────────────────────────────────
  const backpack = new THREE.Group()
  backpack.position.set(0, 0.25, -0.185)
  torso.add(backpack)

  const packBody = new THREE.Mesh(g.packBodyGeo, packMat)
  packBody.castShadow = true
  backpack.add(packBody)

  const packPocket = new THREE.Mesh(g.packPocketGeo, packMat)
  packPocket.position.set(0, -0.04, -0.075)
  backpack.add(packPocket)

  const zipTop = new THREE.Mesh(g.packZipGeo, assets.zipMat)
  zipTop.position.set(0, 0.13, -0.068)
  backpack.add(zipTop)

  const zipPocket = new THREE.Mesh(g.packZipGeo, assets.zipMat)
  zipPocket.position.set(0, 0.025, -0.098)
  backpack.add(zipPocket)

  // Shoulder straps wrapping over chest
  for (const sx of [-0.105, 0.105]) {
    const strap = new THREE.Mesh(g.strapGeo, packMat)
    strap.position.set(sx, 0.25, 0.01)
    strap.rotation.x = 0.12
    torso.add(strap)
  }

  // ── Neck & Sculpted Face/Head ────────────────────────────────────────────
  const head = new THREE.Group()
  head.position.y = 0.56
  torso.add(head)

  const neck = new THREE.Mesh(g.neckGeo, skinMat)
  neck.position.y = -0.08
  head.add(neck)

  const skull = new THREE.Mesh(g.skullGeo, faceMat)
  skull.rotation.y = -Math.PI / 2 // aligns UV u=0.5 directly forward (+Z)
  skull.castShadow = true
  head.add(skull)

  // 3D Nose bridge & ears for realistic profile silhouette
  const nose = new THREE.Mesh(g.noseGeo, skinMat)
  nose.position.set(0, -0.012, 0.128)
  nose.rotation.x = Math.PI * 0.42
  head.add(nose)

  for (const sx of [-0.122, 0.122]) {
    const ear = new THREE.Mesh(g.earGeo, skinMat)
    ear.position.set(sx, -0.005, -0.01)
    head.add(ear)
  }

  // 4 varied realistic hairstyles / headwear
  const styleIdx = index % 4
  if (styleIdx === 0) {
    // Backwards baseball cap with hair tuft peeking at front
    const capMat = assets.getHoodieMat(hoodieHex)
    const crown = new THREE.Mesh(g.capCrownGeo, capMat)
    crown.position.y = 0.02
    head.add(crown)

    const brim = new THREE.Mesh(g.capBrimGeo, capMat)
    brim.position.set(0, 0.032, -0.05)
    brim.rotation.y = Math.PI
    brim.rotation.x = 0.18
    head.add(brim)

    const tuft = new THREE.Mesh(g.hairCurlGeo, hairMat)
    tuft.position.set(0.02, 0.08, 0.095)
    tuft.scale.set(1.4, 0.65, 0.7)
    head.add(tuft)
  } else if (styleIdx === 1) {
    // Swept hair + sleek gaming headset
    const hair = new THREE.Mesh(g.hairCapGeo, hairMat)
    hair.position.set(0, 0.025, -0.012)
    head.add(hair)
    for (let k = -1; k <= 1; k++) {
      const lock = new THREE.Mesh(g.hairCurlGeo, hairMat)
      lock.position.set(k * 0.045, 0.105, 0.085)
      lock.scale.set(0.95, 0.6, 1.0)
      head.add(lock)
    }

    const band = new THREE.Mesh(g.headsetBandGeo, assets.headsetMat)
    band.position.y = 0.015
    head.add(band)

    const cupAccentMat = new THREE.MeshBasicMaterial({ color: hoodieHex })
    for (const sx of [-0.138, 0.138]) {
      const cup = new THREE.Mesh(g.headsetCupGeo, assets.headsetMat)
      cup.rotation.z = Math.PI / 2
      cup.position.set(sx, 0, 0)
      head.add(cup)
      const ring = new THREE.Mesh(new THREE.RingGeometry(0.022, 0.031, 12), cupAccentMat)
      ring.rotation.y = sx > 0 ? Math.PI / 2 : -Math.PI / 2
      ring.position.set(sx + Math.sign(sx) * 0.017, 0, 0)
      head.add(ring)
    }
  } else if (styleIdx === 2) {
    // Textured curly / voluminous hair
    const baseHair = new THREE.Mesh(g.hairCapGeo, hairMat)
    baseHair.position.set(0, 0.025, -0.01)
    head.add(baseHair)
    for (let a = 0; a < 7; a++) {
      const ang = (a / 7) * Math.PI * 2
      const curl = new THREE.Mesh(g.hairCurlGeo, hairMat)
      curl.position.set(Math.cos(ang) * 0.085, 0.095 + (a % 2) * 0.02, Math.sin(ang) * 0.085 - 0.01)
      head.add(curl)
    }
  } else {
    // Ribbed knit beanie + front hair fringe
    const beanieMat = assets.getPackMat(backpackHex)
    const beanie = new THREE.Mesh(g.capCrownGeo, beanieMat)
    beanie.position.set(0, 0.028, -0.006)
    head.add(beanie)
    const cuff = new THREE.Mesh(g.beanieCuffGeo, beanieMat)
    cuff.rotation.x = Math.PI / 2 - 0.08
    cuff.position.set(0, 0.045, -0.006)
    head.add(cuff)
    for (const sx of [-0.04, 0.04]) {
      const fringe = new THREE.Mesh(g.hairCurlGeo, hairMat)
      fringe.position.set(sx, 0.055, 0.095)
      fringe.scale.set(0.9, 0.45, 0.55)
      head.add(fringe)
    }
  }

  // ── Articulated Arms (Shoulder -> UpperArm -> Elbow -> Forearm -> Hand) ──
  function makeArticulatedArm(side) {
    const shoulder = new THREE.Group()
    shoulder.position.set(side * 0.225, 0.39, 0.0)
    torso.add(shoulder)

    const upper = new THREE.Mesh(g.upperArmGeo, hoodieMat)
    upper.position.y = -0.115
    upper.castShadow = true
    shoulder.add(upper)

    const elbow = new THREE.Group()
    elbow.position.y = -0.23
    shoulder.add(elbow)

    const elbowJoint = new THREE.Mesh(g.elbowGeo, hoodieMat)
    elbow.add(elbowJoint)

    const forearm = new THREE.Mesh(g.forearmGeo, hoodieMat)
    forearm.position.y = -0.105
    forearm.castShadow = true
    elbow.add(forearm)

    const cuff = new THREE.Mesh(g.cuffGeo, hoodieMat)
    cuff.position.y = -0.21
    elbow.add(cuff)

    const hand = new THREE.Mesh(g.handGeo, skinMat)
    hand.position.y = -0.245
    elbow.add(hand)

    return { shoulder, elbow, hand }
  }

  const leftArmObj = makeArticulatedArm(-1)
  const rightArmObj = makeArticulatedArm(1)

  // Pose right arm raised forward/overhead clutching the glowing DDR5 RAM stick!
  rightArmObj.shoulder.rotation.set(-2.35, 0, 0.14)
  rightArmObj.elbow.rotation.set(-0.55, 0, 0)

  const heldRam = makeRamStick({
    scale: 0.94,
    rgbPhase: index / HOODIE_COLORS.length,
    emissiveIntensity: 2.05,
    withHalo: true,
    castShadow: true,
  })
  // Attach to right hand so it moves naturally with the arm
  heldRam.group.position.set(-0.08, -0.27, 0.04)
  heldRam.group.rotation.set(0.35, 0.15, 0.12)
  rightArmObj.elbow.add(heldRam.group)

  // ── Articulated Legs (Hip -> Thigh -> Knee -> Calf -> Sneaker) ───────────
  function makeArticulatedLeg(side) {
    const hip = new THREE.Group()
    hip.position.set(side * 0.095, 0.78, 0)
    rig.add(hip)

    const thigh = new THREE.Mesh(g.thighGeo, pantsMat)
    thigh.position.y = -0.18
    thigh.castShadow = true
    hip.add(thigh)

    const knee = new THREE.Group()
    knee.position.y = -0.36
    hip.add(knee)

    const kneeCap = new THREE.Mesh(g.kneeGeo, pantsMat)
    knee.add(kneeCap)

    const calf = new THREE.Mesh(g.calfGeo, pantsMat)
    calf.position.y = -0.17
    calf.castShadow = true
    knee.add(calf)

    // Sneaker at ankle (y = -0.34)
    const shoe = new THREE.Group()
    shoe.position.set(0, -0.36, 0.025)
    knee.add(shoe)

    const sole = new THREE.Mesh(g.shoeSoleGeo, assets.soleMat)
    sole.position.set(0, -0.044, 0.02)
    sole.castShadow = true
    shoe.add(sole)

    const upper = new THREE.Mesh(g.shoeUpperGeo, sneakerMat)
    upper.position.set(0, -0.005, 0)
    upper.castShadow = true
    shoe.add(upper)

    const toe = new THREE.Mesh(g.shoeToeGeo, sneakerMat)
    toe.position.set(0, -0.015, 0.072)
    shoe.add(toe)

    const tongue = new THREE.Mesh(g.shoeTongueGeo, sneakerMat)
    tongue.position.set(0, 0.026, 0.04)
    tongue.rotation.x = -0.45
    shoe.add(tongue)

    for (let l = 0; l < 2; l++) {
      const lace = new THREE.Mesh(g.laceGeo, assets.laceMat)
      lace.position.set(0, 0.022 - l * 0.006, 0.055 + l * 0.018)
      shoe.add(lace)
    }

    return { hip, knee }
  }

  const leftLegObj = makeArticulatedLeg(-1)
  const rightLegObj = makeArticulatedLeg(1)

  // Soft ground shadow contact marker colored with hoodie tint for crisp arcade readability
  const markerMat = new THREE.MeshBasicMaterial({
    color: hoodieHex,
    transparent: true,
    opacity: 0.34,
    depthWrite: false,
  })
  const marker = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.56, 20), markerMat)
  marker.rotation.x = -Math.PI / 2
  marker.position.y = 0.03
  group.add(marker)

  return {
    group,
    rig,
    torso,
    head,
    leftArm: leftArmObj.shoulder,
    leftElbow: leftArmObj.elbow,
    rightArm: rightArmObj.shoulder,
    rightElbow: rightArmObj.elbow,
    leftLeg: leftLegObj.hip,
    leftKnee: leftLegObj.knee,
    rightLeg: rightLegObj.hip,
    rightKnee: rightLegObj.knee,
    heldRam,
    marker,
    hoodieHex,
    heightScale,
  }
}

/**
 * Manages 12 chaotic fleeing PC-gamer NPCs with tangential obstacle avoidance,
 * boundary curl, occasional burst jukes, RGB spark trails, flying RAM arc delivery,
 * and automatic 4s respawn out of the glowing MICRO-RAM POP-UP kiosk.
 */
export function createRunners(scene, campus, burst) {
  const COUNT = 12
  const runners = []
  const flyingSticks = []
  const assets = createRunnerAssets()

  // Lightweight shared RGB spark trail emitter
  const MAX_SPARKS = 180
  const sparkPos = new Float32Array(MAX_SPARKS * 3)
  const sparkCol = new Float32Array(MAX_SPARKS * 3)
  const sparkLife = new Float32Array(MAX_SPARKS)
  for (let i = 0; i < MAX_SPARKS; i++) sparkPos[i * 3 + 1] = -9999
  const sparkGeo = new THREE.BufferGeometry()
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3))
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3))
  const sparkSprite = makeGlowSprite('#ffffff')
  const sparkMat = new THREE.PointsMaterial({
    size: 0.36,
    map: sparkSprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.85,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  })
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat)
  sparkPoints.frustumCulled = false
  scene.add(sparkPoints)
  let sparkCursor = 0
  const tmpColor = new THREE.Color()

  function emitSpark(x, y, z, hex) {
    tmpColor.set(hex)
    const i3 = sparkCursor * 3
    sparkPos[i3] = x + (Math.random() - 0.5) * 0.25
    sparkPos[i3 + 1] = y + (Math.random() - 0.5) * 0.2
    sparkPos[i3 + 2] = z + (Math.random() - 0.5) * 0.25
    sparkCol[i3] = tmpColor.r
    sparkCol[i3 + 1] = tmpColor.g
    sparkCol[i3 + 2] = tmpColor.b
    sparkLife[sparkCursor] = 0.45 + Math.random() * 0.25
    sparkCursor = (sparkCursor + 1) % MAX_SPARKS
    sparkGeo.attributes.position.needsUpdate = true
    sparkGeo.attributes.color.needsUpdate = true
  }

  for (let i = 0; i < COUNT; i++) {
    const visual = buildRunnerRig(i, assets)
    scene.add(visual.group)

    runners.push({
      id: i,
      visual,
      x: 0,
      z: 0,
      vx: 0,
      vz: 0,
      heading: 0,
      state: 'active', // 'active' | 'caught' | 'respawning'
      stateTimer: 0,
      baseSpeed: 6.2 + (i % 4) * 0.85,
      jukeCooldown: 1.5 + Math.random() * 2.5,
      jukeTimer: 0,
      jukeDir: i % 2 === 0 ? 1 : -1,
      stride: Math.random() * Math.PI * 2,
      sparkTimer: Math.random() * 0.12,
      tangentSign: i % 2 === 0 ? 1 : -1,
      orbitAngle: (i / COUNT) * Math.PI * 2,
    })
  }

  function scatterForIntro() {
    // Cluster all 12 couriers right in front of the North Data-Center Loading Dock apron
    // so during the 2.4s drone intro they burst dramatically outward into the sunlit plaza!
    for (let i = 0; i < COUNT; i++) {
      const r = runners[i]
      const col = (i % 6) - 2.5
      const row = Math.floor(i / 6)
      r.x = col * 1.9 + (Math.random() - 0.5) * 0.5
      r.z = -28.0 + row * 1.85
      const ang = Math.PI * 0.18 + (i / (COUNT - 1)) * Math.PI * 0.64 + (Math.random() - 0.5) * 0.25
      r.vx = Math.cos(ang - Math.PI / 2) * r.baseSpeed * 1.15
      r.vz = Math.sin(ang) * r.baseSpeed * 1.25
      r.heading = Math.atan2(r.vx, r.vz)
      r.state = 'active'
      r.stateTimer = 0
      r.jukeTimer = 0
      r.visual.group.visible = true
      r.visual.group.position.set(r.x, 0, r.z)
      r.visual.group.rotation.y = r.heading
      r.visual.rig.scale.setScalar(r.visual.heightScale)
      r.visual.heldRam.group.visible = true
      r.visual.marker.visible = true
    }
    clearFlying()
  }

  function scatterForPlay() {
    // Wide scenic starting ring so the player spots targets across the golden plaza immediately
    const spots = [
      [-8, -19], [8, -19], [0, -24], [-18, -6],
      [18, -8], [-22, 8], [18, 9], [-9, -3],
      [10, -4], [-11, 19], [9, 21], [0, 8],
    ]
    for (let i = 0; i < COUNT; i++) {
      const r = runners[i]
      const sp = spots[i % spots.length]
      const safe = campus.resolveCollisions(sp[0], sp[1], RUNNER_RADIUS)
      r.x = safe.x
      r.z = safe.z
      r.vx = (Math.random() - 0.5) * 3
      r.vz = (Math.random() - 0.5) * 3
      r.state = 'active'
      r.stateTimer = 0
      r.jukeTimer = 0
      r.visual.group.visible = true
      r.visual.group.position.set(r.x, 0, r.z)
      r.visual.rig.scale.setScalar(r.visual.heightScale)
      r.visual.heldRam.group.visible = true
      r.visual.marker.visible = true
    }
    clearFlying()
  }

  function clearFlying() {
    while (flyingSticks.length) {
      const f = flyingSticks.pop()
      scene.remove(f.ram.group)
    }
  }

  function spawnFromKiosk(r) {
    const sp = campus.spawnPoint || { x: 22.8, z: 0 }
    r.x = sp.x + (Math.random() - 0.5) * 1.4
    r.z = sp.z + (Math.random() - 0.5) * 2.2
    const safe = campus.resolveCollisions(r.x, r.z, RUNNER_RADIUS)
    r.x = safe.x
    r.z = safe.z
    r.vx = -7.5
    r.vz = (Math.random() - 0.5) * 5.0
    r.heading = Math.atan2(r.vx, r.vz)
    r.state = 'active'
    r.stateTimer = 0
    r.jukeTimer = 0
    r.visual.group.visible = true
    r.visual.rig.position.y = 0
    r.visual.rig.rotation.set(0, 0, 0)
    r.visual.rig.scale.setScalar(r.visual.heightScale)
    r.visual.heldRam.group.visible = true
    r.visual.marker.visible = true
    burst.spawn(new THREE.Vector3(r.x, 1.1, r.z), { count: 16, color: 0x42ffad, speed: 5.5, duration: 0.45 })
  }

  function findNearest(px, pz) {
    let best = null
    let bestDSq = Infinity
    for (let i = 0; i < COUNT; i++) {
      const r = runners[i]
      if (r.state !== 'active') continue
      const dx = r.x - px
      const dz = r.z - pz
      const dSq = dx * dx + dz * dz
      if (dSq < bestDSq) {
        bestDSq = dSq
        best = r
      }
    }
    return best
  }

  function update(dt, time, playerPos, {
    chaseEnabled = true,
    snatchRadius = 2.4,
    speedScale = 1.0,
    jukeEnabled = true,
    getTargetSlotPos = null,
    onSnatch = null,
    onDeliver = null,
  } = {}) {
    const B = campus.bounds - 1.2
    const obsList = campus.obstacles

    for (let i = 0; i < COUNT; i++) {
      const r = runners[i]

      if (r.state === 'caught') {
        r.stateTimer += dt
        // Comic surprise freeze hop & quick drop-out shrink!
        const t = r.stateTimer / 0.55
        if (t < 0.35) {
          r.visual.rig.position.y = Math.sin((t / 0.35) * Math.PI) * 0.72
          r.visual.torso.rotation.x = -0.35
          r.visual.head.rotation.x = -0.4
          r.visual.rig.scale.setScalar(r.visual.heightScale * (1.0 + Math.sin(t * Math.PI * 2) * 0.14))
        } else {
          const shrink = Math.max(0.01, 1 - (t - 0.35) / 0.65)
          r.visual.rig.scale.setScalar(r.visual.heightScale * shrink)
          r.visual.rig.position.y = -0.2 * (1 - shrink)
        }
        if (r.stateTimer >= 0.55) {
          r.visual.group.visible = false
          r.state = 'respawning'
          r.stateTimer = 4.0 // respawn after 4 seconds from MICRO-RAM POP-UP kiosk!
        }
        continue
      }

      if (r.state === 'respawning') {
        r.stateTimer -= dt
        if (r.stateTimer <= 0) {
          spawnFromKiosk(r)
        }
        continue
      }

      // ── Active Smart 2D Steering AI ──────────────────────────────────────
      let fx = 0
      let fz = 0
      let distP = Infinity

      if (chaseEnabled) {
        const dxP = r.x - playerPos.x
        const dzP = r.z - playerPos.z
        distP = Math.hypot(dxP, dzP) || 0.001

        // Snatch check!
        if (distP <= snatchRadius) {
          r.state = 'caught'
          r.stateTimer = 0
          r.visual.heldRam.group.visible = false
          r.visual.marker.visible = false
          const startPos = new THREE.Vector3(r.x, 1.95, r.z)
          burst.spawn(new THREE.Vector3(r.x, 1.45, r.z), {
            count: 34,
            color: 0xffc842,
            speed: 8.5,
            duration: 0.72,
            upward: 3.4,
          })

          const slotIndex = onSnatch?.({ runner: r, color: r.visual.hoodieHex, position: startPos })
          // Launch glowing RAM stick arc straight toward player's server backpack!
          const stick = makeRamStick({ scale: 0.92, rgbPhase: i / COUNT, emissiveIntensity: 2.35, withHalo: true })
          stick.group.position.copy(startPos)
          scene.add(stick.group)
          flyingSticks.push({
            ram: stick,
            start: startPos,
            elapsed: 0,
            duration: 0.42,
            slotIndex: typeof slotIndex === 'number' ? slotIndex : null,
          })
          continue
        }

        // Primary flee away from player when within awareness range
        if (distP < 24) {
          const fleeW = Math.min(2.6, 16 / Math.max(4, distP))
          fx += (dxP / distP) * fleeW
          fz += (dzP / distP) * fleeW
        } else {
          // Playful cruising circle around the central Infinity-Ring fountain
          r.orbitAngle += dt * 0.42 * r.tangentSign
          const tx = Math.cos(r.orbitAngle) * 19
          const tz = Math.sin(r.orbitAngle) * 19
          const toX = tx - r.x
          const toZ = tz - r.z
          const dT = Math.hypot(toX, toZ) || 1
          fx += (toX / dT) * 1.15
          fz += (toZ / dT) * 1.15
        }

        // Occasional burst juke when player gets close!
        if (jukeEnabled) {
          r.jukeCooldown -= dt
          if (r.jukeTimer > 0) {
            r.jukeTimer -= dt
            // Sideways juke perpendicular to player vector
            fx += (-dzP / distP) * r.jukeDir * 2.4
            fz += (dxP / distP) * r.jukeDir * 2.4
          } else if (distP < 7.8 && r.jukeCooldown <= 0) {
            r.jukeTimer = 0.45
            r.jukeCooldown = 2.6 + Math.random() * 2.0
            r.jukeDir = Math.random() > 0.5 ? 1 : -1
          }
        } else {
          r.jukeTimer = 0
        }
      } else {
        // Intro cinematic burst outward from the North Data-Center Loading Dock!
        fx += r.vx * 0.16
        fz += Math.max(0.8, r.vz * 0.16)
      }

      // Fellow runner separation so couriers fan out chaotically
      for (let j = 0; j < COUNT; j++) {
        if (i === j || runners[j].state !== 'active') continue
        const dx = r.x - runners[j].x
        const dz = r.z - runners[j].z
        const dSq = dx * dx + dz * dz
        if (dSq > 0.001 && dSq < 12.25) {
          const d = Math.sqrt(dSq)
          const push = (3.5 - d) / 3.5
          fx += (dx / d) * push * 1.65
          fz += (dz / d) * push * 1.65
        }
      }

      // Tangential avoidance around all campus obstacles (smooth wrap, zero snagging!)
      for (let k = 0; k < obsList.length; k++) {
        const obs = obsList[k]
        const dx = r.x - obs.x
        const dz = r.z - obs.z
        const d = Math.hypot(dx, dz) || 0.001
        const avoidDist = obs.r + 4.4
        if (d < avoidDist) {
          const nx = dx / d
          const nz = dz / d
          const strength = (avoidDist - d) / 4.4
          // Radial push away from obstacle
          fx += nx * strength * 2.8
          fz += nz * strength * 2.8
          // Tangential curl choosing the side that aligns with current velocity
          const tx = -nz
          const tz = nx
          const dot = tx * r.vx + tz * r.vz
          const s = Math.abs(dot) > 0.1 ? Math.sign(dot) : r.tangentSign
          fx += tx * s * strength * 2.1
          fz += tz * s * strength * 2.1
        }
      }

      // Smooth inward curl near plaza walls (±31m) & anti-corner trap steer
      const margin = 4.6
      if (r.x > B - margin) {
        const w = (r.x - (B - margin)) / margin
        fx -= w * 3.4
        fz += (r.z > 0 ? -1 : 1) * w * 1.65
      } else if (r.x < -B + margin) {
        const w = ((-B + margin) - r.x) / margin
        fx += w * 3.4
        fz += (r.z > 0 ? -1 : 1) * w * 1.65
      }
      if (r.z > B - margin) {
        const w = (r.z - (B - margin)) / margin
        fz -= w * 3.4
        fx += (r.x > 0 ? -1 : 1) * w * 1.65
      } else if (r.z < -B + margin) {
        const w = ((-B + margin) - r.z) / margin
        fz += w * 3.4
        fx += (r.x > 0 ? -1 : 1) * w * 1.65
      }
      // Corner bias toward plaza center if pressed into both walls
      if (Math.abs(r.x) > B - 5 && Math.abs(r.z) > B - 5) {
        const toCX = -r.x
        const toCZ = -r.z
        const dc = Math.hypot(toCX, toCZ) || 1
        fx += (toCX / dc) * 3.0
        fz += (toCZ / dc) * 3.0
      }

      // Integrate velocity smoothly
      const fLen = Math.hypot(fx, fz) || 1
      const targetSpeed = r.baseSpeed * (r.jukeTimer > 0 ? 1.32 : chaseEnabled ? 1.0 : 1.35) * (chaseEnabled ? speedScale : 1.0)
      const tvx = (fx / fLen) * targetSpeed
      const tvz = (fz / fLen) * targetSpeed
      const accel = 1 - Math.exp(-6.5 * dt)
      r.vx += (tvx - r.vx) * accel
      r.vz += (tvz - r.vz) * accel

      r.x += r.vx * dt
      r.z += r.vz * dt

      const resolved = campus.resolveCollisions(r.x, r.z, RUNNER_RADIUS)
      r.x = resolved.x
      r.z = resolved.z

      const speed = Math.hypot(r.vx, r.vz)
      if (speed > 0.25) {
        const targetHeading = Math.atan2(r.vx, r.vz)
        let dAng = targetHeading - r.heading
        while (dAng > Math.PI) dAng -= Math.PI * 2
        while (dAng < -Math.PI) dAng += Math.PI * 2
        r.heading += dAng * (1 - Math.exp(-10 * dt))
      }

      // ── Articulated Sprint Cycle & Panicked Glances ──────────────────────
      const strideRate = 4.2 + speed * 1.35
      r.stride += dt * strideRate
      const s = Math.sin(r.stride)
      const c = Math.cos(r.stride)
      const legAmp = Math.min(0.95, 0.25 + speed * 0.085)

      // Upper legs (hip flexion/extension)
      r.visual.leftLeg.rotation.x = s * legAmp
      r.visual.rightLeg.rotation.x = -s * legAmp

      // Natural knee bend during recovery swing (+x bends knee backward)
      r.visual.leftKnee.rotation.x = Math.max(0.08, (0.55 - s * 0.55) * 1.15 + Math.max(0, c) * 0.35)
      r.visual.rightKnee.rotation.x = Math.max(0.08, (0.55 + s * 0.55) * 1.15 + Math.max(0, -c) * 0.35)

      // Left arm pumps naturally opposite to left leg
      r.visual.leftArm.rotation.x = -s * legAmp * 0.9
      r.visual.leftArm.rotation.z = -0.14
      r.visual.leftElbow.rotation.x = -1.15 - Math.max(0, -s) * 0.38

      // Right arm holds glowing DDR5 RAM stick aloft/forward with sprint counter-bob
      r.visual.rightArm.rotation.x = -2.35 + s * 0.22
      r.visual.rightArm.rotation.z = 0.14
      r.visual.rightElbow.rotation.x = -0.55 + s * 0.12

      // Vertical bounce, forward sprint lean, subtle shoulder twist & juke bank
      r.visual.rig.position.y = Math.abs(c) * 0.085
      r.visual.torso.rotation.x = Math.min(0.32, speed * 0.028)
      r.visual.torso.rotation.y = s * 0.11
      r.visual.torso.rotation.z = r.jukeTimer > 0 ? -r.jukeDir * 0.24 : 0

      // Panicked head-turns glancing back at the chasing CEO when close
      let targetHeadYaw = 0
      let targetHeadPitch = -0.06
      if (chaseEnabled && distP < 12.0) {
        const glanceWave = Math.sin(time * 3.8 + i * 1.7)
        if (glanceWave > -0.15) {
          const toPlayerAngle = Math.atan2(playerPos.x - r.x, playerPos.z - r.z)
          let relYaw = toPlayerAngle - r.heading
          while (relYaw > Math.PI) relYaw -= Math.PI * 2
          while (relYaw < -Math.PI) relYaw += Math.PI * 2
          const panicBlend = Math.min(1, (12.0 - distP) / 6.0)
          targetHeadYaw = Math.max(-1.15, Math.min(1.15, relYaw)) * panicBlend
          targetHeadPitch = -0.12 * panicBlend
        }
      }
      const headDamp = 1 - Math.exp(-10 * dt)
      r.visual.head.rotation.y += (targetHeadYaw - r.visual.head.rotation.y) * headDamp
      r.visual.head.rotation.x += (targetHeadPitch - r.visual.head.rotation.x) * headDamp

      r.visual.heldRam.group.rotation.y = 0.15 + Math.sin(time * 2.8 + i) * 0.16
      r.visual.heldRam.update(time)

      r.visual.group.position.set(r.x, 0, r.z)
      r.visual.group.rotation.y = r.heading

      // Subtle RGB spark trail behind sprinting couriers
      r.sparkTimer -= dt
      if (r.sparkTimer <= 0 && speed > 2) {
        emitSpark(r.x, 1.85, r.z, r.visual.hoodieHex)
        r.sparkTimer = 0.095
      }
    }

    // ── Animate Flying Stolen RAM Sticks Arcing into Backpack ────────────────
    for (let i = flyingSticks.length - 1; i >= 0; i--) {
      const f = flyingSticks[i]
      f.elapsed += dt
      const u = Math.min(1, f.elapsed / f.duration)
      const ease = u * u * (3 - 2 * u)
      const dest = getTargetSlotPos ? getTargetSlotPos() : new THREE.Vector3(playerPos.x, 1.35, playerPos.z)
      f.ram.group.position.lerpVectors(f.start, dest, ease)
      f.ram.group.position.y += Math.sin(u * Math.PI) * 2.65
      f.ram.group.rotation.y += dt * 10
      f.ram.group.rotation.z += dt * 6
      f.ram.group.scale.setScalar(0.92 * (1 - u * 0.35))
      f.ram.update(time)
      if (u >= 1) {
        scene.remove(f.ram.group)
        flyingSticks.splice(i, 1)
        onDeliver?.(f.slotIndex)
      }
    }

    // ── Decay RGB Trail Sparks ───────────────────────────────────────────────
    let dirty = false
    for (let i = 0; i < MAX_SPARKS; i++) {
      if (sparkLife[i] <= 0) continue
      dirty = true
      sparkLife[i] -= dt
      const i3 = i * 3
      if (sparkLife[i] <= 0) {
        sparkPos[i3 + 1] = -9999
      } else {
        sparkPos[i3 + 1] += 0.45 * dt
      }
    }
    if (dirty) sparkGeo.attributes.position.needsUpdate = true
  }

  return {
    runners,
    count: COUNT,
    scatterForIntro,
    scatterForPlay,
    clearFlying,
    findNearest,
    update,
  }
}

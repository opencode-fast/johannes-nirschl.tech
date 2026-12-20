import * as THREE from '../shared/vendor/three.module.min.js'
import { makeRamPcbTexture, makeGlowSprite } from '../shared/pbr.js'

const RGB_STOPS = [
  new THREE.Color('#00f0ff'), // cyan
  new THREE.Color('#42ffad'), // emerald
  new THREE.Color('#ffbb22'), // gold
  new THREE.Color('#ff3bd4'), // magenta
]

let sharedCache = null

function ensureSharedAssets() {
  if (sharedCache) return sharedCache

  const pcbTex = makeRamPcbTexture('DDR5-9600 ULTRA')
  const glowTex = makeGlowSprite('#ffffff')

  // Front & back detailed PCB + heatspreader plates
  const faceGeo = new THREE.PlaneGeometry(0.92, 0.31)
  const faceMat = new THREE.MeshStandardMaterial({
    map: pcbTex.map,
    roughnessMap: pcbTex.roughnessMap,
    bumpMap: pcbTex.bumpMap,
    bumpScale: 0.012,
    emissiveMap: pcbTex.emissiveMap,
    emissive: new THREE.Color('#ffffff'),
    emissiveIntensity: 0.55,
    metalness: 0.42,
    roughness: 0.72,
  })

  // Dark matte internal PCB substrate
  const coreGeo = new THREE.BoxGeometry(0.94, 0.30, 0.032)
  const coreMat = new THREE.MeshStandardMaterial({
    color: 0x0e1419,
    metalness: 0.2,
    roughness: 0.75,
  })

  // Chamfered brushed anodized titanium/aluminum outer heatspreader shrouds
  const shroudShape = new THREE.Shape()
  shroudShape.moveTo(-0.46, -0.09)
  shroudShape.lineTo(0.46, -0.09)
  shroudShape.lineTo(0.47, 0.065)
  shroudShape.lineTo(0.43, 0.115)
  shroudShape.lineTo(-0.43, 0.115)
  shroudShape.lineTo(-0.47, 0.065)
  shroudShape.closePath()

  const shroudGeo = new THREE.ExtrudeGeometry(shroudShape, {
    depth: 0.014,
    bevelEnabled: true,
    bevelThickness: 0.004,
    bevelSize: 0.004,
    bevelSegments: 2,
  })
  shroudGeo.center()

  const shroudMat = new THREE.MeshStandardMaterial({
    color: 0x262e39,
    metalness: 0.86,
    roughness: 0.28,
  })

  // Brushed silver side clips & machined top heatspreader trim fins
  const capGeo = new THREE.BoxGeometry(0.036, 0.22, 0.072)
  const finGeo = new THREE.BoxGeometry(0.018, 0.022, 0.066)
  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x9aa8b8,
    metalness: 0.94,
    roughness: 0.18,
  })

  // Gold-finger contact pins along bottom with off-center DDR5 key notch
  const goldLeftGeo = new THREE.BoxGeometry(0.43, 0.052, 0.028)
  const goldRightGeo = new THREE.BoxGeometry(0.41, 0.052, 0.028)
  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xf4c44e,
    metalness: 0.96,
    roughness: 0.18,
    emissive: 0x6b4700,
    emissiveIntensity: 0.15,
  })

  // Translucent RGB light-bar prism geometry
  const barShape = new THREE.Shape()
  barShape.moveTo(-0.445, -0.024)
  barShape.lineTo(0.445, -0.024)
  barShape.lineTo(0.43, 0.024)
  barShape.lineTo(-0.43, 0.024)
  barShape.closePath()
  const barGeo = new THREE.ExtrudeGeometry(barShape, {
    depth: 0.044,
    bevelEnabled: true,
    bevelThickness: 0.008,
    bevelSize: 0.006,
    bevelSegments: 2,
  })
  barGeo.center()

  // Thin crisp white-core diffuser strip nested inside the top of the bar
  const coreBarGeo = new THREE.BoxGeometry(0.84, 0.016, 0.058)

  sharedCache = {
    pcbTex,
    glowTex,
    faceGeo,
    faceMat,
    coreGeo,
    coreMat,
    shroudGeo,
    shroudMat,
    capGeo,
    finGeo,
    trimMat,
    goldLeftGeo,
    goldRightGeo,
    goldMat,
    barGeo,
    coreBarGeo,
  }
  return sharedCache
}

function sampleRgb(phase, outColor) {
  const n = RGB_STOPS.length
  const t = ((phase % 1) + 1) % 1
  const scaled = t * n
  const idx = Math.floor(scaled) % n
  const next = (idx + 1) % n
  const frac = scaled - Math.floor(scaled)
  const smooth = frac * frac * (3 - 2 * frac)
  outColor.copy(RGB_STOPS[idx]).lerp(RGB_STOPS[next], smooth)
  return outColor
}

/**
 * Hero 3D DDR5-9600 ULTRA RAM stick (~0.95m x 0.36m at scale 1).
 * Cycles smoothly through cyan -> emerald -> gold -> magenta along its RGB light-bar.
 */
export function makeRamStick({
  scale = 1,
  rgbPhase = 0,
  emissiveIntensity = 1.9,
  withHalo = false,
  castShadow = false,
} = {}) {
  const assets = ensureSharedAssets()
  const group = new THREE.Group()
  group.name = 'DDR5RamStick'

  // Inner dark PCB slab
  const core = new THREE.Mesh(assets.coreGeo, assets.coreMat)
  core.castShadow = castShadow
  group.add(core)

  // Detailed PCB + heatspreader graphics on both sides
  const frontFace = new THREE.Mesh(assets.faceGeo, assets.faceMat)
  frontFace.position.z = 0.031
  group.add(frontFace)

  const backFace = new THREE.Mesh(assets.faceGeo, assets.faceMat)
  backFace.rotation.y = Math.PI
  backFace.position.z = -0.031
  group.add(backFace)

  // Chamfered metallic anodized aluminum heatspreader side frames (subtle framing behind label)
  const shroudF = new THREE.Mesh(assets.shroudGeo, assets.shroudMat)
  shroudF.position.set(0, 0.015, 0.018)
  shroudF.castShadow = castShadow
  group.add(shroudF)

  const shroudB = new THREE.Mesh(assets.shroudGeo, assets.shroudMat)
  shroudB.position.set(0, 0.015, -0.018)
  group.add(shroudB)

  // Brushed silver side locking end-caps
  for (const sx of [-0.465, 0.465]) {
    const cap = new THREE.Mesh(assets.capGeo, assets.trimMat)
    cap.position.set(sx, 0.02, 0)
    group.add(cap)
  }

  // Diagonal-feel machined fin ribs along upper shoulder
  for (let i = -3; i <= 3; i++) {
    const fin = new THREE.Mesh(assets.finGeo, assets.trimMat)
    fin.position.set(i * 0.115, 0.125, 0)
    group.add(fin)
  }

  // Gold-finger edge connector split by DDR5 key notch
  const goldL = new THREE.Mesh(assets.goldLeftGeo, assets.goldMat)
  goldL.position.set(-0.235, -0.156, 0)
  group.add(goldL)

  const goldR = new THREE.Mesh(assets.goldRightGeo, assets.goldMat)
  goldR.position.set(0.245, -0.156, 0)
  group.add(goldR)

  // Per-stick translucent glowing RGB light-bar
  const rgbColor = sampleRgb(rgbPhase, new THREE.Color())
  const barMat = new THREE.MeshPhysicalMaterial({
    color: rgbColor.clone(),
    emissive: rgbColor.clone(),
    emissiveIntensity,
    roughness: 0.18,
    metalness: 0.05,
    transmission: 0.15,
    transparent: true,
    opacity: 0.94,
  })
  const bar = new THREE.Mesh(assets.barGeo, barMat)
  bar.position.set(0, 0.158, 0)
  group.add(bar)

  const coreBarMat = new THREE.MeshBasicMaterial({
    color: rgbColor.clone(),
  })
  const coreBar = new THREE.Mesh(assets.coreBarGeo, coreBarMat)
  coreBar.position.set(0, 0.168, 0)
  group.add(coreBar)

  let haloSprite = null
  let haloMat = null
  if (withHalo) {
    haloMat = new THREE.SpriteMaterial({
      map: assets.glowTex,
      color: rgbColor.clone(),
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
    haloSprite = new THREE.Sprite(haloMat)
    haloSprite.position.set(0, 0.16, 0)
    haloSprite.scale.set(1.45, 0.65, 1)
    group.add(haloSprite)
  }

  group.scale.setScalar(scale)

  const tmpColor = new THREE.Color()
  const whiteTint = new THREE.Color('#ffffff')
  let baseIntensity = emissiveIntensity

  function update(time) {
    sampleRgb(rgbPhase + time * 0.28, tmpColor)
    barMat.color.copy(tmpColor)
    barMat.emissive.copy(tmpColor)
    barMat.emissiveIntensity = baseIntensity * (0.88 + 0.18 * Math.sin(time * 4.5 + rgbPhase * 6.283))
    coreBarMat.color.copy(tmpColor).lerp(whiteTint, 0.38)
    if (haloMat) {
      haloMat.color.copy(tmpColor)
      haloMat.opacity = 0.26 + 0.12 * Math.sin(time * 5.2 + rgbPhase * 6.283)
    }
  }

  function setRgbIntensity(val) {
    baseIntensity = val
  }

  return { group, update, setRgbIntensity }
}

/**
 * Releases cached shared references (textures/geometries are also disposed by studio.dispose).
 */
export function resetRamAssetCache() {
  sharedCache = null
}

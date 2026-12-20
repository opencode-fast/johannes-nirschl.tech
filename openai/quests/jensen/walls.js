import * as THREE from '../shared/vendor/three.module.min.js'
import { makeBrushedTitanium } from '../shared/pbr.js'

const WALL_W = 8.4
const WALL_H = 5.0
const WALL_DEPTH = 0.44

// Clean, non-self-intersecting silhouette cutout polygons (in meters, y=0 is floor)
const SILHOUETTES = {
  jacket_t: [
    [-0.40, 0.06],
    [-0.36, 1.10],
    [-0.38, 1.48],
    [-1.72, 1.50],
    [-1.76, 1.80],
    [-0.36, 1.86],
    [-0.18, 2.02],
    [-0.24, 2.28],
    [0.00, 2.48],
    [0.24, 2.28],
    [0.18, 2.02],
    [0.36, 1.86],
    [1.76, 1.80],
    [1.72, 1.50],
    [0.38, 1.48],
    [0.36, 1.10],
    [0.40, 0.06],
    [0.12, 0.06],
    [0.06, 0.94],
    [-0.06, 0.94],
    [-0.12, 0.06],
  ],
  chip_y: [
    [-0.42, 0.06],
    [-0.34, 1.25],
    [-0.36, 1.58],
    [-1.34, 2.52],
    [-1.08, 2.74],
    [-0.24, 1.98],
    [-0.22, 2.26],
    [0.00, 2.46],
    [0.22, 2.26],
    [0.24, 1.98],
    [1.08, 2.74],
    [1.34, 2.52],
    [0.36, 1.58],
    [0.34, 1.25],
    [0.42, 0.06],
    [0.12, 0.06],
    [0.05, 0.94],
    [-0.05, 0.94],
    [-0.12, 0.06],
  ],
  flamingo: [
    [-0.32, 0.88],
    [-0.78, 0.92],
    [-0.82, 1.32],
    [-0.38, 1.42],
    [-1.46, 1.52],
    [-1.48, 1.82],
    [-0.36, 1.84],
    [-0.18, 2.02],
    [-0.24, 2.28],
    [0.00, 2.48],
    [0.24, 2.28],
    [0.22, 1.98],
    [0.98, 2.74],
    [1.24, 2.54],
    [0.40, 1.56],
    [0.38, 0.06],
    [0.04, 0.06],
    [0.02, 0.88],
  ],
  gpu_split: [
    [-0.52, 0.06],
    [-0.38, 1.05],
    [-1.32, 1.06],
    [-1.38, 1.36],
    [-0.36, 1.66],
    [-0.18, 2.00],
    [-0.24, 2.26],
    [0.00, 2.46],
    [0.24, 2.26],
    [0.24, 1.96],
    [0.64, 2.24],
    [0.58, 2.68],
    [1.28, 2.68],
    [1.28, 2.14],
    [0.96, 2.12],
    [0.42, 1.54],
    [0.42, 1.05],
    [0.52, 0.06],
    [0.18, 0.06],
    [0.04, 0.90],
    [-0.04, 0.90],
    [-0.18, 0.06],
  ],
  throttle_squat: [
    [-0.64, 0.06],
    [-0.78, 0.72],
    [-0.66, 1.24],
    [-0.36, 1.46],
    [-0.22, 1.72],
    [0.00, 1.92],
    [0.22, 1.72],
    [0.36, 1.46],
    [0.66, 1.24],
    [0.78, 0.72],
    [0.64, 0.06],
    [0.32, 0.06],
    [0.22, 0.56],
    [-0.22, 0.56],
    [-0.32, 0.06],
  ],
}

function makeWallBannerTexture(pose, wallNum, totalWalls) {
  const w = 768
  const h = 192
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  ctx.fillStyle = '#070b12'
  ctx.fillRect(0, 0, w, h)

  ctx.strokeStyle = pose.color
  ctx.lineWidth = 6
  ctx.strokeRect(8, 8, w - 16, h - 16)

  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'

  ctx.fillStyle = pose.color
  ctx.font = '700 28px "Barlow Condensed", "Arial Narrow", sans-serif'
  ctx.fillText(`WALL ${wallNum}/${totalWalls}  ·  KEY [ ${pose.keyLabel} ]`, w * 0.5, 56)

  ctx.shadowColor = pose.color
  ctx.shadowBlur = 18
  ctx.fillStyle = '#f5fbff'
  ctx.font = '900 54px Anton, Impact, "Arial Black", sans-serif'
  ctx.fillText(pose.name.toUpperCase(), w * 0.5, 126)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}

export function createCutoutWall(scene, pose, wallNum, totalWalls) {
  const group = new THREE.Group()
  scene.add(group)

  // Outer wall rectangle (CCW)
  const shape = new THREE.Shape()
  const hw = WALL_W * 0.5
  shape.moveTo(-hw, 0)
  shape.lineTo(hw, 0)
  shape.lineTo(hw, WALL_H)
  shape.lineTo(-hw, WALL_H)
  shape.closePath()

  // Inner extruded cutout hole
  const pts = SILHOUETTES[pose.id] || SILHOUETTES.jacket_t
  const hole = new THREE.Path()
  hole.moveTo(pts[0][0], pts[0][1])
  for (let i = 1; i < pts.length; i++) {
    hole.lineTo(pts[i][0], pts[i][1])
  }
  hole.closePath()
  shape.holes.push(hole)

  const extrudeGeo = new THREE.ExtrudeGeometry(shape, {
    depth: WALL_DEPTH,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.04,
    bevelSegments: 2,
  })
  // Normalize UVs slightly for brushed titanium tiling
  const uv = extrudeGeo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, uv.getX(i) * 0.25, uv.getY(i) * 0.25)
  }

  const titanium = makeBrushedTitanium(1.5, 1.5, pose.color)
  const wallMat = new THREE.MeshStandardMaterial({
    map: titanium.map,
    roughnessMap: titanium.roughnessMap,
    bumpMap: titanium.bumpMap,
    bumpScale: 0.02,
    emissiveMap: titanium.emissiveMap,
    emissive: new THREE.Color(pose.hex),
    emissiveIntensity: 0.65,
    metalness: 0.82,
    roughness: 0.28,
    transparent: true,
    opacity: 1.0,
  })

  const wallMesh = new THREE.Mesh(extrudeGeo, wallMat)
  wallMesh.castShadow = true
  wallMesh.receiveShadow = true
  group.add(wallMesh)

  // Glowing neon rim outline around the cutout silhouette (front & back)
  const rimPoints = pts.map(([x, y]) => new THREE.Vector3(x, y, 0))
  const rimGeo = new THREE.BufferGeometry().setFromPoints(rimPoints)
  const rimMat = new THREE.LineBasicMaterial({
    color: pose.hex,
    transparent: true,
    opacity: 0.98,
  })
  const frontRim = new THREE.LineLoop(rimGeo, rimMat)
  frontRim.position.z = WALL_DEPTH + 0.055
  group.add(frontRim)

  const backRim = new THREE.LineLoop(rimGeo, rimMat)
  backRim.position.z = -0.055
  group.add(backRim)

  // Outer neon edge frame
  const outerBorderPts = [
    new THREE.Vector3(-hw, 0.02, 0),
    new THREE.Vector3(hw, 0.02, 0),
    new THREE.Vector3(hw, WALL_H - 0.02, 0),
    new THREE.Vector3(-hw, WALL_H - 0.02, 0),
  ]
  const outerBorder = new THREE.LineLoop(
    new THREE.BufferGeometry().setFromPoints(outerBorderPts),
    new THREE.LineBasicMaterial({ color: pose.hex, transparent: true, opacity: 0.72 }),
  )
  outerBorder.position.z = WALL_DEPTH + 0.055
  group.add(outerBorder)

  // Floating holographic pose banner above wall
  const bannerTex = makeWallBannerTexture(pose, wallNum, totalWalls)
  const banner = new THREE.Mesh(
    new THREE.PlaneGeometry(5.6, 1.4),
    new THREE.MeshBasicMaterial({ map: bannerTex, transparent: true }),
  )
  banner.position.set(0, WALL_H + 0.95, WALL_DEPTH * 0.5)
  group.add(banner)

  // Subtle floor shadow/laser guide line under the wall
  const laserGuide = new THREE.Mesh(
    new THREE.PlaneGeometry(WALL_W, 0.18),
    new THREE.MeshBasicMaterial({
      color: pose.hex,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  )
  laserGuide.rotation.x = -Math.PI / 2
  laserGuide.position.set(0, 0.03, WALL_DEPTH * 0.5)
  group.add(laserGuide)

  let state = 'approaching' // 'approaching' | 'passed' | 'hit'
  let fadeTimer = 0

  function markResult(passed) {
    state = passed ? 'passed' : 'hit'
    fadeTimer = 0
    if (passed) {
      rimMat.color.setHex(0x42ffad)
      wallMat.emissive.setHex(0x42ffad)
      wallMat.emissiveIntensity = 1.6
    } else {
      rimMat.color.setHex(0xff385c)
      wallMat.emissive.setHex(0xff385c)
      wallMat.emissiveIntensity = 2.0
    }
  }

  function updateFade(dt) {
    if (state === 'approaching') return
    fadeTimer += dt
    const alpha = Math.max(0, 1 - fadeTimer / 0.55)
    wallMat.opacity = alpha
    rimMat.opacity = alpha
    banner.material.opacity = alpha
    laserGuide.material.opacity = alpha * 0.68
  }

  function dispose() {
    scene.remove(group)
    extrudeGeo.dispose()
    rimGeo.dispose()
    bannerTex.dispose()
    titanium.map.dispose()
    titanium.roughnessMap.dispose()
    titanium.bumpMap.dispose()
    titanium.emissiveMap.dispose()
    wallMat.dispose()
    rimMat.dispose()
    banner.material.dispose()
    laserGuide.material.dispose()
  }

  return {
    group,
    pose,
    get state() {
      return state
    },
    markResult,
    updateFade,
    dispose,
  }
}

import * as THREE from '../shared/vendor/three.module.min.js'
import { addVolumetricBeam, createDustField } from '../shared/studio.js'
import { makeObsidianMarble, makeServerRackTexture } from '../shared/pbr.js'

function makeKeynoteScreenTexture() {
  const w = 1024
  const h = 512
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')

  // Deep obsidian backdrop
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#04090c')
  bg.addColorStop(0.5, '#071412')
  bg.addColorStop(1, '#04070a')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Subtle radial emerald glow
  const glow = ctx.createRadialGradient(w * 0.5, h * 0.45, 24, w * 0.5, h * 0.45, 460)
  glow.addColorStop(0, 'rgba(66, 255, 173, 0.28)')
  glow.addColorStop(0.55, 'rgba(54, 230, 255, 0.08)')
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // Perspective grid lines on screen
  ctx.strokeStyle = 'rgba(66, 255, 173, 0.14)'
  ctx.lineWidth = 1.5
  for (let x = 0; x <= w; x += 64) {
    ctx.beginPath()
    ctx.moveTo(x, 0)
    ctx.lineTo(x, h)
    ctx.stroke()
  }
  for (let y = 0; y <= h; y += 64) {
    ctx.beginPath()
    ctx.moveTo(0, y)
    ctx.lineTo(w, y)
    ctx.stroke()
  }

  // Rising green GPU compute / stock trajectory curve
  ctx.strokeStyle = '#42ffad'
  ctx.shadowColor = '#42ffad'
  ctx.shadowBlur = 18
  ctx.lineWidth = 4
  ctx.beginPath()
  for (let x = 40; x <= w - 40; x += 16) {
    const t = (x - 40) / (w - 80)
    const y = h * 0.82 - Math.pow(t, 2.1) * h * 0.46 + Math.sin(t * 14) * 8
    if (x === 40) ctx.moveTo(x, y)
    else ctx.lineTo(x, y)
  }
  ctx.stroke()
  ctx.shadowBlur = 0

  // Outer neon bezel
  ctx.strokeStyle = '#42ffad'
  ctx.lineWidth = 8
  ctx.strokeRect(16, 16, w - 32, h - 32)

  // Keynote Headline
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#42ffad'
  ctx.font = '700 28px "Barlow Condensed", "Arial Narrow", sans-serif'
  ctx.fillText('GTC KEYNOTE  ·  ACCELERATED COMPUTING', w * 0.5, 92)

  ctx.shadowColor = '#42ffad'
  ctx.shadowBlur = 26
  ctx.fillStyle = '#f2fff9'
  ctx.font = '900 84px Anton, Impact, "Arial Black", sans-serif'
  ctx.fillText('THE MORE YOU BUY', w * 0.5, 198)

  ctx.fillStyle = '#42ffad'
  ctx.font = '900 76px Anton, Impact, "Arial Black", sans-serif'
  ctx.fillText('THE MORE YOU SAVE', w * 0.5, 294)
  ctx.shadowBlur = 0

  ctx.fillStyle = '#ffdd57'
  ctx.font = '700 24px monospace'
  ctx.fillText('BLACKWELL ARCHITECTURE  ·  1000X AI FLOPS  ·  ZERO THERMAL THROTTLE', w * 0.5, 396)

  // Scanlines
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2)

  const tex = new THREE.CanvasTexture(canvas)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

function makeRunwayGridTexture() {
  const size = 512
  const canvas = document.createElement('canvas')
  canvas.width = size
  canvas.height = size
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, size, size)

  ctx.strokeStyle = 'rgba(66, 255, 173, 0.42)'
  ctx.lineWidth = 3
  const step = 64
  for (let p = 0; p <= size; p += step) {
    ctx.beginPath()
    ctx.moveTo(p, 0)
    ctx.lineTo(p, size)
    ctx.stroke()
    ctx.beginPath()
    ctx.moveTo(0, p)
    ctx.lineTo(size, p)
    ctx.stroke()
  }

  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  tex.wrapT = THREE.RepeatWrapping
  tex.repeat.set(3, 14)
  tex.colorSpace = THREE.SRGBColorSpace
  tex.anisotropy = 8
  tex.needsUpdate = true
  return tex
}

export function buildGtcStage(studio) {
  const { scene } = studio
  const group = new THREE.Group()
  scene.add(group)

  // Lighting
  const hemi = new THREE.HemisphereLight(0x88ffd0, 0x091018, 0.58)
  group.add(hemi)

  const keyLight = studio.makeShadowKey({
    color: 0xf4fffb,
    intensity: 2.7,
    pos: [9, 20, 16],
    range: 26,
  })
  group.add(keyLight)

  const greenRimL = new THREE.SpotLight(0x42ffad, 42, 46, Math.PI * 0.28, 0.55, 1.2)
  greenRimL.position.set(-9, 13, -4)
  greenRimL.target.position.set(0, 1.6, 5.5)
  group.add(greenRimL, greenRimL.target)

  const cyanRimR = new THREE.SpotLight(0x36e6ff, 34, 46, Math.PI * 0.28, 0.55, 1.2)
  cyanRimR.position.set(9, 13, -4)
  cyanRimR.target.position.set(0, 1.6, 5.5)
  group.add(cyanRimR, cyanRimR.target)

  const frontFill = new THREE.PointLight(0xdaf5ff, 12, 26, 1.4)
  frontFill.position.set(0, 4.2, 12)
  group.add(frontFill)

  // Reflective Obsidian Marble Stage Floor
  const marble = makeObsidianMarble(8, 16)
  const floorMat = new THREE.MeshStandardMaterial({
    map: marble.map,
    roughnessMap: marble.roughnessMap,
    bumpMap: marble.bumpMap,
    bumpScale: 0.015,
    metalness: 0.28,
    roughness: 0.16,
  })
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(56, 92), floorMat)
  floor.rotation.x = -Math.PI / 2
  floor.position.set(0, 0, -14)
  floor.receiveShadow = true
  group.add(floor)

  // Glowing NVIDIA-green runway grid overlay
  const gridTex = makeRunwayGridTexture()
  const gridMat = new THREE.MeshBasicMaterial({
    map: gridTex,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const runwayGrid = new THREE.Mesh(new THREE.PlaneGeometry(9.2, 56), gridMat)
  runwayGrid.rotation.x = -Math.PI / 2
  runwayGrid.position.set(0, 0.015, -14)
  group.add(runwayGrid)

  // Glowing Runway Edge Light Strips
  const stripMat = new THREE.MeshStandardMaterial({
    color: 0x0b2a1e,
    emissive: 0x42ffad,
    emissiveIntensity: 2.4,
    roughness: 0.2,
    metalness: 0.5,
  })
  const stripGeo = new THREE.BoxGeometry(0.14, 0.05, 56)
  for (const sx of [-4.65, 4.65]) {
    const strip = new THREE.Mesh(stripGeo, stripMat)
    strip.position.set(sx, 0.025, -14)
    group.add(strip)
  }

  // Player Stage Platform Pad at z = 6.0
  const padRing = new THREE.Mesh(
    new THREE.RingGeometry(1.55, 1.82, 48),
    new THREE.MeshBasicMaterial({
      color: 0x42ffad,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  )
  padRing.rotation.x = -Math.PI / 2
  padRing.position.set(0, 0.022, 6.0)
  group.add(padRing)

  // Giant Glowing Keynote LED Screen behind the runway
  const screenTex = makeKeynoteScreenTexture()
  const screenFrame = new THREE.Mesh(
    new THREE.BoxGeometry(31.2, 15.6, 0.8),
    new THREE.MeshStandardMaterial({ color: 0x0d1219, metalness: 0.82, roughness: 0.32 }),
  )
  screenFrame.position.set(0, 8.6, -42.5)
  group.add(screenFrame)

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 14.4),
    new THREE.MeshBasicMaterial({ map: screenTex }),
  )
  screenMesh.position.set(0, 8.6, -42.05)
  group.add(screenMesh)

  // Flanking Liquid-Cooled GPU Monolith Racks
  const rackTex = makeServerRackTexture(['#42ffad', '#36e6ff', '#ffdd57'])
  const rackMat = new THREE.MeshStandardMaterial({
    map: rackTex.map,
    roughnessMap: rackTex.roughnessMap,
    bumpMap: rackTex.bumpMap,
    bumpScale: 0.03,
    emissiveMap: rackTex.emissiveMap,
    emissive: new THREE.Color(0xffffff),
    emissiveIntensity: 1.5,
    metalness: 0.72,
    roughness: 0.32,
  })
  const rackSideMat = new THREE.MeshStandardMaterial({ color: 0x0f151f, metalness: 0.78, roughness: 0.35 })
  const rackGeo = new THREE.BoxGeometry(2.4, 7.6, 2.4)
  const monolithZ = [-32, -22, -12, -2]
  for (const mz of monolithZ) {
    for (const side of [-1, 1]) {
      const rack = new THREE.Mesh(rackGeo, [rackSideMat, rackSideMat, rackSideMat, rackSideMat, rackMat, rackSideMat])
      rack.position.set(side * 10.6, 3.8, mz)
      rack.rotation.y = side * -0.22
      rack.castShadow = true
      rack.receiveShadow = true
      group.add(rack)
    }
  }

  // Audience Silhouette Rows flanking the runway
  const audienceGroup = new THREE.Group()
  const silMat = new THREE.MeshStandardMaterial({
    color: 0x070a10,
    roughness: 0.78,
    metalness: 0.12,
  })
  const headGeo = new THREE.SphereGeometry(0.21, 10, 8)
  const torsoGeo = new THREE.CapsuleGeometry(0.26, 0.42, 4, 8)

  for (let row = 0; row < 4; row++) {
    const absX = 6.4 + row * 1.45
    const riserY = row * 0.32
    for (const side of [-1, 1]) {
      // Tiered riser bench
      const riser = new THREE.Mesh(
        new THREE.BoxGeometry(1.3, 0.32 + riserY, 34),
        new THREE.MeshStandardMaterial({ color: 0x090d14, roughness: 0.85, metalness: 0.2 }),
      )
      riser.position.set(side * absX, (0.32 + riserY) * 0.5, -10)
      audienceGroup.add(riser)

      for (let z = -25; z <= 5; z += 1.45) {
        const jitterX = Math.sin(z * 3.1 + row) * 0.14
        const jitterZ = Math.cos(z * 2.3 + row) * 0.16
        const px = side * absX + jitterX
        const pz = z + jitterZ
        const baseH = 0.32 + riserY

        const body = new THREE.Mesh(torsoGeo, silMat)
        body.position.set(px, baseH + 0.42, pz)
        audienceGroup.add(body)

        const head = new THREE.Mesh(headGeo, silMat)
        head.position.set(px, baseH + 0.92, pz)
        audienceGroup.add(head)
      }
    }
  }
  group.add(audienceGroup)

  // Overhead Stage Truss & Volumetric Light Cones
  const beamConfigs = [
    { color: 0x42ffad, pos: [-6.5, 13.5, -18], rot: [0.15, 0, -0.26], opacity: 0.13 },
    { color: 0x42ffad, pos: [6.5, 13.5, -18], rot: [0.15, 0, 0.26], opacity: 0.13 },
    { color: 0x36e6ff, pos: [-5.5, 13.0, -4], rot: [0.18, 0, -0.22], opacity: 0.11 },
    { color: 0x36e6ff, pos: [5.5, 13.0, -4], rot: [0.18, 0, 0.22], opacity: 0.11 },
    { color: 0x42ffad, pos: [0, 14.0, 5.5], rot: [0, 0, 0], bottomRadius: 2.8, opacity: 0.14 },
  ]
  for (const cfg of beamConfigs) {
    addVolumetricBeam(group, {
      color: cfg.color,
      topRadius: 0.22,
      bottomRadius: cfg.bottomRadius || 3.4,
      height: 15,
      opacity: cfg.opacity,
      pos: cfg.pos,
      rot: cfg.rot,
    })
  }

  // Luminous emerald dust motes
  const dust = createDustField(group, {
    count: 220,
    bounds: [26, 12, 46],
    origin: [0, 5.5, -14],
    color: 0x9effdb,
    size: 0.2,
    opacity: 0.52,
  })

  function update(dt, elapsed) {
    dust.update(dt, elapsed)
    // Scroll runway grid subtly toward player for kinetic speed feel
    gridTex.offset.y = -(elapsed * 1.4) % 1
    // Subtle pulse on stage ring
    padRing.material.opacity = 0.55 + Math.sin(elapsed * 4.2) * 0.18
  }

  return { group, update }
}

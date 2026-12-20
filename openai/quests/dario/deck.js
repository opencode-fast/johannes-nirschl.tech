import * as T from '../shared/vendor/three.module.min.js'
import { createStudio, createBurstSystem, createDustField, addVolumetricBeam } from '../shared/studio.js'
import { makeBrutalistConcrete, makeGlowSprite, makeServerRackTexture } from '../shared/pbr.js'
import { colors } from './game.js'

const metal = (color, roughness = 0.28) =>
  new T.MeshStandardMaterial({ color, roughness, metalness: 0.78 })
const light = (color) => new T.MeshBasicMaterial({ color, toneMapped: false })
function add(parent, object, x, y, z) {
  parent.add(object)
  object.position.set(x, y, z)
  return object
}
function mesh(parent, geometry, material, ...pos) {
  return add(parent, new T.Mesh(geometry, material), ...pos)
}

function marquee() {
  const c = document.createElement('canvas')
  c.width = 1536
  c.height = 384
  const ctx = c.getContext('2d')
  ctx.translate(244, 192)
  ctx.strokeStyle = ctx.fillStyle = '#ffeadb'
  ctx.lineWidth = 17
  ctx.lineCap = 'round'
  ctx.shadowColor = '#ff5568'
  ctx.font = 'bold 167px Georgia, serif'
  for (const blur of [65, 24, 6]) {
    ctx.shadowBlur = blur
    ctx.beginPath()
    for (let i = 0; i < 16; i++) {
      ctx.moveTo(0, 0)
      ctx.lineTo(112, 0)
      ctx.rotate(Math.PI / 8)
    }
    ctx.stroke()
    ctx.fillText('Claude Opus', 185, 50)
  }
  const map = new T.CanvasTexture(c)
  map.colorSpace = T.SRGBColorSpace
  return new T.MeshBasicMaterial({ map, transparent: true, toneMapped: false })
}

export async function makeDeck(container) {
  const studio = await createStudio(container, {
    envMode: 'command',
    fov: 49,
    fogColor: 0x170e29,
    fogDensity: 0.027,
    maxPixelRatio: 1.5,
  })
  const { scene, camera } = studio
  const burst = createBurstSystem(scene)
  const dust = createDustField(scene, { color: 0xffc7ea, size: 0.09 })
  const dark = metal(0x23233a)
  const silver = metal(0xc5c6e0)
  const porcelain = metal(0xfff8ea, 0.22)
  const glass = new T.MeshStandardMaterial({
    color: 0xa2c7ee,
    metalness: 0.65,
    roughness: 0.08,
    transparent: true,
    opacity: 0.22,
  })
  const concrete = new T.MeshStandardMaterial({ ...makeBrutalistConcrete(2, 1), bumpScale: 0.05 })
  const racks = new T.MeshStandardMaterial({
    ...makeServerRackTexture(['#ff9872', '#82ebff', '#efa7ff']),
    emissive: 0xffffff,
    emissiveIntensity: 1.6,
    bumpScale: 0.02,
  })
  const white = light(0xffefe0)
  const violet = light(0xb394ff)
  const glow = makeGlowSprite('#ffffff')
  const cube = new T.BoxGeometry()
  function box(parent, mat, x, y, z, w, h, d) {
    const obj = mesh(parent, cube, mat, x, y, z)
    obj.scale.set(w, h, d)
    return obj
  }
  function ring(parent, mat, x, y, z, radius, thickness) {
    return mesh(parent, new T.TorusGeometry(radius, thickness, 8, 64), mat, x, y, z)
  }
  function halo(parent, color, x, y, z, w, h, opacity) {
    const sprite = new T.Sprite(
      new T.SpriteMaterial({
        map: glow,
        color,
        opacity,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    )
    sprite.scale.set(w, h, 1)
    return add(parent, sprite, x, y, z)
  }

  scene.add(new T.HemisphereLight(0xffedff, 0x6e4fee, 1.4))
  add(scene, new T.DirectionalLight(0xffeeff, 2.4), 2, 8, 6)
  box(scene, concrete, 0, 5, -14, 30, 18, 1)
  box(scene, dark, 0, 4.65, -13.1, 15, 4.1, 0.65)
  const sign = marquee()
  mesh(scene, new T.PlaneGeometry(14, 3.5), sign, 0, 4.6, -12.64)
  add(scene, new T.PointLight(0xff475e, 83, 12), 0, 4.8, -11.6)
  box(scene, dark, 0, -0.5, 0, 32, 0.8, 32)
  for (let i = -4; i <= 4; i++) box(scene, silver, i * 2, -0.075, 0, 0.018, 0.03, 30)
  const lanes = colors.map((color, i) => {
    const side = i * 2 - 1
    const neon = light(color)
    const x = 3.15 * side
    const y = 2.12
    box(scene, neon, 5 * side, 2.6, -12.6, 9.8, 0.045, 0.05)
    box(scene, neon, 7.5 * side, 4.65, -12.6, 0.055, 4.15, 0.05)
    for (let j = 0; j < 6; j++) {
      const z = -11 + j * 3.6
      const rack = box(scene, racks, side * 10, 3, z, 2, 6, 2.8)
      rack.rotation.y = -side * 0.3
      box(scene, glass, side * 8.4, 3.14, z, 0.08, 6.25, 3.5)
      const rib = box(scene, concrete, side * 8.1, 4, z - 1.7, 0.58, 10, 0.72)
      rib.rotation.z = side * -0.18
      const edge = box(scene, neon, side * 7.79, 4, z - 1.32, 0.07, 10, 0.06)
      edge.rotation.z = rib.rotation.z
      halo(scene, color, side * 7.8, 3, z - 1.2, 2.2, 9, 0.48)
      box(scene, silver, 0, -0.073, z, 18, 0.025, 0.025)
    }
    addVolumetricBeam(scene, { color, height: 11, pos: [x, 9, -5], opacity: 0.19 })
    add(scene, new T.PointLight(color, 46, 10), x, 2.45, -1)
    for (const offset of [-2.4, 2.4]) {
      box(scene, dark, x + offset, 0, -2, 0.28, 0.12, 24)
      box(scene, neon, x + offset, 0.07, -2, 0.085, 0.04, 24)
    }
    for (let z = -12; z < 9; z += 1.2) {
      box(scene, neon, x + side * 2.78, 0.02, z, 0.41, 0.04, 0.09)
    }
    const pad = ring(scene, neon, x, 0.06, 3, 1.62, 0.042)
    pad.rotation.x = -Math.PI / 2
    ring(scene, silver, x, 0.05, 3, 1.79, 0.075).rotation.x = -Math.PI / 2
    const target = add(scene, new T.Group(), x, y, -6)
    mesh(target, new T.CylinderGeometry(1.09, 1.09, 0.29, 8), dark, 0, 0, 0).rotation.x = Math.PI / 2
    ring(target, neon, 0, 0, 0.16, 0.95, 0.047)
    const rim = ring(target, silver, 0, 0, 0, 1.14, 0.062)
    for (let j = 0; j < 8; j++) {
      const a = (Math.PI * j) / 4
      box(rim, neon, 1.16 * Math.sin(a), 1.16 * Math.cos(a), 0, 0.17, 0.1, 0.16).rotation.z = -a
    }
    const shape = new T.Shape()
    if (!i) {
      shape.moveTo(0, 0.68)
      shape.lineTo(0.55, 0.47)
      shape.quadraticCurveTo(0.62, -0.34, 0, -0.68)
      shape.quadraticCurveTo(-0.62, -0.34, -0.55, 0.47)
    } else {
      shape.moveTo(0, 0.72)
      for (const [a, b] of [
        [0.62, -0.05],
        [0.22, -0.05],
        [0.22, -0.59],
        [-0.22, -0.59],
        [-0.22, -0.05],
        [-0.62, -0.05],
      ])
        shape.lineTo(a, b)
    }
    mesh(
      target,
      new T.ExtrudeGeometry(shape, { depth: 0.08, bevelThickness: 0.02, bevelSize: 0.02 }),
      neon,
      0,
      0,
      0.19,
    )
    halo(target, color, 0, 0, 0.33, 4, 4, 0.34)
    const aura = halo(target, color, 0, 0, -0.3, 6, 6, 0.85)
    const beam = box(scene, neon, x, y, 0, 0.075, 0.075, 1)
    return { target, rim, aura, beam, pad }
  })

  const drone = add(scene, new T.Group(), 0, 1.4, 3)
  const trim = light(0xffffff)
  mesh(drone, new T.SphereGeometry(0.5, 24, 12), porcelain, 0, 0, 0).scale.set(1.5, 0.76, 1.36)
  box(drone, dark, 0, 0, 0.45, 0.91, 0.31, 0.39)
  box(drone, trim, 0, 0.01, 0.66, 0.67, 0.08, 0.04)
  halo(drone, 0x85ecff, 0, 0, 0.7, 1.5, 0.86, 0.65)
  const blades = []
  for (const x of [-1, 1])
    for (const z of [-0.65, 0.65]) {
      const arm = box(drone, silver, x * 0.59, 0, z / 2, 1.05, 0.14, 0.14)
      arm.rotation.y = -x * z * 0.8
      ring(drone, dark, x, 0, z, 0.425, 0.084).rotation.x = Math.PI / 2
      ring(drone, trim, x, 0.06, z, 0.448, 0.023).rotation.x = Math.PI / 2
      mesh(drone, new T.CylinderGeometry(0.1, 0.08, 0.22, 16), silver, x, 0, z)
      blades.push(box(drone, porcelain, x, 0.075, z, 0.75, 0.015, 0.084))
      halo(drone, 0x90dfff, x, -0.25, z, 0.45, 0.88, 0.8)
    }
  const pos = new T.Vector3(),
    look = new T.Vector3()
  function render(g, t, dt, intro) {
    const narrow = Math.max(0, 1 / camera.aspect - 1)
    pos.set(3 * intro, 6.6 - 3 * intro + narrow * 3, 12 - 12 * intro + narrow * 9)
    look.set(0, 2 + 1.1 * intro, -3 - 6 * intro)
    studio.setCameraImmediate(pos, look)
    studio.applyShake(dt)
    sign.opacity = 0.88 + 0.11 * Math.sin(t * 3)
    const dx = (g.lane === null ? 0 : lanes[g.lane].target.position.x) - drone.position.x
    drone.position.x += dx * (1 - Math.exp(-13 * dt))
    drone.position.y = 1.4 + 0.08 * Math.sin(t * 4)
    drone.rotation.z = -dx * 0.085
    trim.color.set(colors[g.lane] ?? '#ffffff')
    for (const blade of blades) blade.rotation.y += dt * 48
    lanes.forEach(({ target, rim, aura, beam, pad }, i) => {
      const fired = g.feedback?.lane === i
      target.visible = !fired
      target.position.z = -8.5 + 7.8 * g.progress
      target.position.y = 1.94 + Math.sin(t * 2 + i) * 0.1
      target.rotation.x = -0.21
      rim.rotation.z = t * (i ? 1 : -1)
      aura.material.opacity = g.event.urgent === i ? 0.9 + 0.1 * Math.sin(t * 6) : 0.28
      pad.material = g.lane === i ? white : violet
      beam.visible = fired && g.feedback.left > 0.59
      if (beam.visible) {
        beam.position.lerpVectors(drone.position, target.position, 0.5)
        beam.lookAt(target.position)
        beam.scale.z = drone.position.distanceTo(target.position)
      }
    })
    burst.update(dt)
    dust.update(dt, t)
    studio.render()
  }
  return {
    render,
    dispose: studio.dispose,
    fire(lane) {
      if (lane !== null)
        burst.spawn(lanes[lane].target.position, { count: 90, color: colors[lane], speed: 6 })
      studio.addCameraShake(lane === null ? 0.4 : 0.12)
    },
  }
}

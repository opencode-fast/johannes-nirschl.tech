import { makeGarage } from './garage.js'
import { directChair } from '../story/performance.js'
import { makeCabin, makeOffice } from '../story/sets.js'
import { makeServer } from './server.js'
import { district, lightCity } from './city.js'
import { makeMotherboard } from './motherboard.js'
import { makeScenery } from './scenery.js'
import { makeRoadHazards } from './road-hazards.js'
import { createDirector } from '../story/cinematic.js'
import * as T from '../vendor/three.js'
import { box, part, makeBus } from './models.js'
import { GATES, WIDTH, LENGTH } from '../game/run.js'
import { makeGateSign, updateGateSigns } from './gate-signs.js'

function market() {
  const group = new T.Group()
  let last = 17
  for (let i = 0; i < 62; i++) {
    const next = last + Math.sin(i * 3.48) * 3.2 - 0.54 + Math.cos(i * 1.1) * 1.6
    const c = next > last ? 0x34ffc0 : 0xff3559
    const x = (i - 31) * 2.5
    box(group, c, x, (last + next) / 2, -42, 1.3, Math.max(0.35, Math.abs(last - next)), 0.8, false)
    box(group, c, x, (last + next) / 2, -42, 0.12, Math.abs(last - next) + 3, 0.12, false)
    last = next
  }
  return group
}

function track() {
  const road = new T.Group()
  const surface = box(road, 0x273148, 0, -0.52, -100, WIDTH, 1, 245)
  const glow = new T.MeshBasicMaterial()
  for (const sign of [-1, 1]) {
    const x = (sign * WIDTH) / 2
    box(road, 0x070b16, x, 0.12, -100, 1, 0.4, 245)
    for (const offset of [0, 1.3])
      box(road, 0, x - sign * offset, 0.35, -100, 0.42, 0.11, 245).material = glow
  }
  const pillars = []
  for (let i = 0; i < 31; i++) {
    for (const sign of [-1, 1]) {
      const pillar = box(road, 0, sign * 15, 0.15, 0, 0.34, 1.45, 0.54)
      pillar.material = glow
      pillars.push(pillar)
    }
  }
  const coins = []
  const disc = new T.CylinderGeometry(0.8, 0.8, 0.19, 8)
  const rim = new T.TorusGeometry(0.68, 0.065, 6, 8)
  for (let i = 0; i < 22; i++) {
    const coin = new T.Group()
    part(coin, disc, 0xffad00, 0, 0, 0).rotation.x = Math.PI / 2
    for (const side of [-1, 1]) {
      part(coin, rim, 0xfff89e, 0, 0, side * 0.1, false)
      box(coin, 0xfffaad, 0, 0, side * 0.105, 0.43, 0.43, 0.04, false).rotation.z = Math.PI / 4
    }
    coins.push(coin)
    road.add(coin)
  }
  const signs = []
  const gates = [...GATES, { x: 0, s: LENGTH, color: '#ffffff' }].map(({ x, color, s, id, name }, i) => {
    const gate = new T.Group()
    const isFinish = i === GATES.length
    const size = isFinish ? WIDTH : 9
    for (const sign of [-1, 1]) {
      box(gate, 0x0d1222, (sign * size) / 2, 3.8, 0, 0.75, 7.6, 1)
      box(gate, color, (sign * size) / 2, 3.8, 0.56, 0.4, 7.6, 0.16, false)
    }
    box(gate, color, 0, 7.7, 0, size + 0.4, 0.64, 1, false)
    box(gate, color, 0, 0.065, 0, size, 0.06, 1, false)
    const gateSign = makeGateSign({ x, color, s, id, name }, isFinish)
    gate.add(gateSign.group)
    signs.push(gateSign)
    gate.position.set(x, 0, -s)
    road.add(gate)
    return gate
  })
  return {
    road,
    surface,
    update(run, time) {
      glow.color.set(run.green ? 0x3cffac : 0xff2649).multiplyScalar(run.crash ? 2.8 : 1)
      pillars.forEach((obj, i) => (obj.position.z = (run.s % 8) + 8 - Math.floor(i / 2) * 8))
      let k = 0
      for (const { taken, s, x } of run.tokens) {
        if (taken || s < run.s - 2 || s > run.s + 222 || k >= coins.length) continue
        const coin = coins[k++]
        coin.visible = true
        coin.position.set(x, 1.3 + 0.16 * Math.sin(time * 4 + s), run.s - s)
        coin.rotation.y = time * 2 + s * 0.02
      }
      while (k < coins.length) coins[k++].visible = false
      gates.forEach((gate, i) => {
        gate.position.z = run.s - (GATES[i]?.s ?? LENGTH)
        gate.visible = gate.position.z >= -200 && gate.position.z < 2
      })
      updateGateSigns(signs, time)
    },
  }
}

export async function makeScene(canvas) {
  const renderer = new T.WebGLRenderer({ canvas, alpha: true, antialias: true })
  const scene = new T.Scene()
  const camera = new T.PerspectiveCamera(52, 1, 0.1, 450)
  const chart = market(),
    { road, surface, update } = track()
  const [car, bus, { travel, chair }, city, scroll, server, cabin, { room, stand }, updateHazards] = await Promise.all([
    makeGarage(),
    makeBus(),
    makeScenery(road, scene),
    district(),
    makeMotherboard(surface),
    makeServer(),
    makeCabin(),
    makeOffice(),
    makeRoadHazards(road, surface.position.y + surface.scale.y / 2),
    lightCity(scene, renderer),
  ])
  for (const subject of [car, bus, chair])
    subject.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
  road.add(server.room)
  const { background: sky, fog: daylight } = scene
  const serverFog = new T.FogExp2(0x164264, 0.0075)
  const entranceFog = daylight.clone()
  const fill = new T.DirectionalLight(0xe5f2ff, 1.08)
  fill.position.set(-5, 5, 9)
  scene.add(city, chart, car, road, bus, fill)
  function resize() {
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.65))
    renderer.setSize(innerWidth, innerHeight, false)
    camera.aspect = innerWidth / innerHeight
    camera.updateProjectionMatrix()
  }
  resize()
  window.addEventListener('resize', resize)
  const point = new T.Vector3()
  scene.add(room)
  const pose = directChair(chair)
  const { shoot } = createDirector({
    camera,
    scene,
    bus,
    car,
    road,
    city,
    chart,
    update,
    chair,
    cabin,
    room,
    stand,
    pose,
  })
  let grade = 0
  return function render(mode, time, run, dt) {
    const riding = mode === 'drive' || mode === 'challenge' || mode === 'briefing'
    room.visible = stand.visible = chair.visible = false
    car.userData.steer(run.velocity, run.speed, run.s)
    travel(run.s, time)

    fill.intensity = mode === 'results' ? 1 : 1.55
    cabin.visible = false
    const mobile = camera.aspect < 0.9
    road.visible = car.visible = riding
    bus.visible = fill.visible = !riding
    chart.visible = !riding
    if (mode === 'intro') {
      shoot(time, run)
    } else if (mode === 'results') {
      bus.visible = false
      room.visible = chair.visible = true
      pose(time)
      chart.visible = false
      city.position.set(0, 0, 0)
      const zoom = 1 - Math.exp(-1.5 * time)
      const portrait = camera.aspect < 1.1
      const z = portrait ? 1.5 : 1.36 - zoom * 0.33
      chair.position.set(portrait ? 0 : -0.23 * camera.aspect * z, 0, 0)
      chair.rotation.y = 0.2
      camera.position.set(0, portrait ? 1.31 : 1.48, z)
      camera.rotation.set(0, 0, 0)
    } else if (!riding) {
      camera.position.set(0, 0, 16)
      camera.rotation.set(0, 0, 0)
      bus.scale.setScalar(
        mobile ? Math.min(0.83, camera.aspect * 0.94) : Math.min(0.89, camera.aspect * 0.59),
      )
      const x = mobile ? 0 : camera.aspect * 3.35
      bus.position.set(x, (mobile ? 3.3 : 0.56) + Math.sin(time * 1.5) * 0.24, 0)
      bus.rotation.set(0.035 + Math.sin(time) * 0.027, -0.96 + Math.cos(time * 0.5) * 0.07, 0.1, 'ZXY')
      chart.position.y = -1
      city.position.set(0, 1, Math.sin(time * 0.15) * 3)
      grade = 0
    } else {
      grade += ((run.green ? 0.055 : 0.19) - grade) * (1 - Math.exp(-4 * dt))
      road.rotation.x = car.rotation.x = -grade
      // Keep the distant rooftops below the descending track on the approach.
      city.position.y = -5 - 120 * grade
      update(run, time)
      const follow = mobile ? 1 : 0.8
      camera.position.set(run.x * follow, 6.1, 10.8)
      camera.rotation.set(-0.213 - grade * 0.1, 0, -run.velocity * 0.001)
      car.position.set(run.x, 0.04, 0)
      car.rotation.y = -run.velocity * 0.014
      car.rotation.z = -run.velocity * 0.004
      if (run.crash) {
        const { time: fall, speedX } = run.crash
        const side = Math.sign(speedX)
        car.position.x += speedX * fall
        car.position.z = -run.speed * 0.54 * fall
        car.position.y += Math.tan(grade) * car.position.z + 7.4 * fall - 0.5 * 9.81 * fall ** 2
        car.rotation.x -= 2.2 * fall
        car.rotation.y += side * 1.4 * fall
        car.rotation.z += side * 2.9 * fall
        camera.position.x += speedX * fall
        camera.position.y += car.position.y * 0.82
        camera.position.z += car.position.z
        const pan = 1 - Math.exp(-5 * fall)
        camera.position.x += side * 3.8 * pan
        camera.lookAt(
          T.MathUtils.lerp(camera.position.x, car.position.x, pan),
          car.position.y + T.MathUtils.lerp(3.55, 1.35, pan),
          car.position.z - 1.8 * pan,
        )
      }
      if (mode === 'briefing') {
        const sign = Math.sign(run.active.x)
        const angle = sign * (0.39 + time * 0.29)
        camera.position.set(run.x + Math.sin(angle) * 7, 2.4 + time, Math.cos(angle) * 7)
        camera.lookAt(run.x, 1.52, 0)
      }
      const next = GATES[run.gate] ?? { s: LENGTH, x: 0 }
      point.set(next.x, 8.5, run.s - next.s)
      point.applyAxisAngle(new T.Vector3(1, 0, 0), -grade)
    }
    // The landing and the ride share one continuous approach to the server.
    if (road.visible) {
      updateHazards(run.s)
      scroll(run.s, run.green, dt, riding && Boolean(run.crash))
    }
    const inside = road.visible ? server.travel(run.s, dt) : 0
    city.visible = inside < 1
    scene.background = city.visible ? sky : serverFog.color
    entranceFog.color.lerpColors(daylight.color, serverFog.color, inside)
    entranceFog.density = T.MathUtils.lerp(daylight.density, serverFog.density, inside)
    scene.fog = entranceFog
    scene.environmentIntensity = T.MathUtils.lerp(0.52, 0.3, inside)
    renderer.toneMappingExposure = T.MathUtils.lerp(1, 0.88, inside)
    renderer.render(scene, camera)
    if (riding) return point.project(camera)
  }
}

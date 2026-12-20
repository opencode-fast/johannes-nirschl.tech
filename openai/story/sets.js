import * as T from '../vendor/three.js'
import { box, part, prop } from '../world/models.js'

// Camera-local shuttle interior. The open windscreen frames the same city as the exterior shot.
export async function makeCabin() {
  const cabin = new T.Group()
  const panel = await prop('sets/car-interior-dashboard')
  panel.position.set(0.22, -0.59, -0.72)
  const instruments = new T.PointLight(0x43b9ff, 0.16, 1.1)
  instruments.position.set(0.15, -0.14, -0.53)
  cabin.add(panel, instruments)
  const steel = 0x172b43
  const rubber = 0x080c11
  box(cabin, steel, 0, 0.54, -1, 3, 0.44, 1)
  box(cabin, rubber, 0, 0.35, -1.23, 3, 0.085, 0.16)
  box(cabin, 0x8995a2, 0, 0.38, -1.14, 3, 0.02, 0.025)
  const pole = new T.CylinderGeometry(0.026, 0.026, 1.08, 14)
  for (const s of [-1, 1]) {
    box(cabin, steel, s * 1.03, -0.1, -1.37, 0.19, 1.42, 0.25).rotation.z = s * 0.16
    box(cabin, rubber, s * 0.96, -0.065, -1.24, 0.052, 1.23, 0.085).rotation.z = s * 0.16
    box(cabin, rubber, s * 1.24, -0.46, -1.24, 1.06, 0.54, 0.79)
    const rail = part(cabin, pole, 0xe68b17, s * 0.77, -0.085, -1)
    rail.material.metalness = 0.46
    for (const y of [0.302, -0.23])
      part(cabin, new T.CylinderGeometry(0.038, 0.038, 0.06, 14), rubber, s * 0.77, y, -1)
    // Paired windscreen wipers.
    box(cabin, rubber, s * 0.48, -0.093, -1.43, 0.67, 0.011, 0.014).rotation.z = 0.055
    box(cabin, rubber, s * 0.48, -0.107, -1.42, 0.35, 0.009, 0.014).rotation.z = 0.13
  }
  const bank = new T.Group()
  panel.add(bank)
  bank.position.set(-0.02, 0.37, -0.2)
  bank.rotation.y = -0.16
  bank.rotation.x = -0.18
  box(bank, 0x07121e, 0, 0, 0, 0.353, 0.128, 0.012)
  for (let i = 0; i < 24; i++) {
    const x = (i - 11.5) * 0.013
    box(bank, i < 18 ? 0x47cdeb : 0xff9b34, x, 0.034, 0.007, 0.008, 0.016, 0.002, false)
    const y = 0.004 - Math.sin(i * 0.94) * 0.009 - i * 0.0019
    box(bank, 0xff4332, x, y, 0.007, 0.009, 0.018, 0.002, false)
  }
  return cabin
}

export async function makeOffice() {
  const [suite, jacket] = await Promise.all(
    ['executive-office-interior', 'black-leather-biker-jacket'].map((name) => prop('sets/' + name)),
  )
  const room = new T.Group()
  suite.scale.setScalar(2.84)
  suite.position.set(0.29, 1.13, -3.6)
  suite.rotation.y = -0.19
  room.add(suite)
  const floor = box(room, 0x61463b, 0, -0.055, -1.7, 18, 0.1, 10)
  floor.receiveShadow = true
  box(room, 0x28272d, 0, 3.54, -1.7, 18, 0.1, 10)
  // Office glazing and the ribs of the ceiling.
  for (let i = -5; i <= 5; i++) {
    const x = i * 1.52 + 0.62
    box(room, 0x2d3034, x, 1.75, -6.8, 0.075, 3.5, 0.19)
    box(room, 0xe3e1d7, x, 3.49, -1.7, 0.044, 0.04, 10)
  }
  for (const height of [0.21, 2.88]) box(room, 0x343b42, 0, height, -6.8, 18, 0.055, 0.15)
  for (const s of [-1, 1]) {
    box(room, 0x423633, 5.3 * s, 1.75, -1.9, 0.13, 3.5, 10)
    for (let i = 0; i < 17; i++) box(room, 0x805444, 5.18 * s, 1.75, -6.75 + i * 0.17, 0.14, 3.5, 0.11)
    box(room, 0xfff0cc, 4.93 * s, 3.44, -1.7, 0.09, 0.05, 10, false)
  }
  const key = new T.PointLight(0xffe1c0, 4.6, 4.5)
  key.position.set(-1.25, 2.24, 1.14)
  room.add(key)
  // A freestanding garment valet for the board's first choice.
  const stand = new T.Group()
  jacket.scale.setScalar(0.405)
  jacket.position.set(0, 1.32, 0)
  stand.add(jacket)
  const brass = 0xba8644
  part(
    stand,
    new T.CylinderGeometry(0.013, 0.016, 1.67, 16),
    brass,
    0,
    0.835,
    -0.03,
  ).material.metalness = 0.65
  part(stand, new T.SphereGeometry(0.027, 18, 12), brass, 0, 1.724, -0.03)
  part(stand, new T.CylinderGeometry(0.16, 0.18, 0.025, 24), brass, 0, 0.015, -0.03)
  room.add(stand)
  for (const model of [suite, stand])
    model.traverse((o) => {
      if (o.isMesh) o.castShadow = o.receiveShadow = true
    })
  return { room, stand }
}

import * as T from '../vendor/three.js'

const entryDistance = 40 // Leave room for the bus to climb away from the track.
const span = 48
const sections = 8
const loader = new T.TextureLoader()
async function panel(name) {
  const map = await loader.loadAsync(new URL('../assets/' + name + '.svg', import.meta.url).href)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return new T.MeshBasicMaterial({ map })
}

// Repeat one chassis section behind the camera and out past the fog.
// Each material takes one draw call, independent of the length of the run.
function batch(parent, geometry, material) {
  const parts = []
  const transform = new T.Object3D()
  return {
    add(color, x, y, z, w, h, d, pitch = 0, yaw = 0) {
      transform.position.set(x, y, z)
      transform.rotation.set(pitch, yaw, 0)
      transform.scale.set(w, h, d)
      transform.updateMatrix()
      parts.push({ matrix: transform.matrix.clone(), color: new T.Color(color) })
    },
    build(count = 1) {
      const mesh = new T.InstancedMesh(geometry, material, parts.length * count)
      const matrix = new T.Matrix4()
      let i = 0
      for (let section = 0; section < count; section++) {
        for (const part of parts) {
          matrix.makeTranslation(0, 0, -section * span).multiply(part.matrix)
          mesh.setMatrixAt(i, matrix)
          mesh.setColorAt(i++, part.color)
        }
      }
      parent.add(mesh)
    },
  }
}

// The two intake towers frame the landing shot and stay behind when the aisle loops.
function intake(cube, plane, rack, fan) {
  const entry = new T.Group()
  const shell = batch(entry, cube, new T.MeshStandardMaterial())
  const lights = batch(entry, cube, new T.MeshBasicMaterial())
  const vents = batch(entry, plane, fan)
  const drives = batch(entry, plane, rack)
  // Block the sky at the far end of the aisle while the exterior is still in view.
  shell.add(0x101a2b, 0, 7, -320, 66, 32, 1)
  shell.add(0x26374d, 0, 20, -1, 38, 9, 6)
  shell.add(0x070d19, 0, 20, 2, 34, 7.6, 0.3)
  for (const x of [-12, -4, 4, 12]) vents.add(0xffffff, x, 20, 2.2, 7.5, 7.5, 1)
  for (const side of [-1, 1]) {
    const x = side * 27.5
    shell.add(0x1d2b40, x, 6, -1, 20, 37, 7)
    shell.add(0x070d19, x, 6, 2.5, 18.5, 35, 0.4)
    vents.add(0xffffff, x, 14.5, 2.8, 17.5, 17.5, 1)
    drives.add(0xffffff, x, -3, 2.8, 17.5, 17, 1)
    shell.add(0x344961, side * 17.3, 6, 2, 1.8, 37, 2)
    for (let i = 0; i < 4; i++)
      lights.add(0xffad43, side * 17.3, 16 + 1.6 * i, 3, 1.1, 0.85, 0.15)
    lights.add(0x7afff9, side * 17.3, 6.2, 3, 0.4, 12.4, 0.15)
    lights.add(0x7afff9, side * 9.5, 15.6, 2, 13, 0.22, 0.2)
  }
  for (const group of [shell, lights, vents, drives]) group.build()
  return entry
}

export async function makeServer() {
  const [rack, pcb, fan, glow] = await Promise.all([
    panel('server-bay'),
    panel('backplane'),
    panel('impeller'),
    panel('strip-light'),
  ])
  fan.map.center.set(0.5, 0.5)
  glow.transparent = true
  glow.depthWrite = false
  glow.opacity = 0.5
  const room = new T.Group()
  const cube = new T.BoxGeometry()
  const plane = new T.PlaneGeometry()
  const entry = intake(cube, plane, rack, fan)
  const aisle = new T.Group()
  room.add(aisle, entry)
  const metal = batch(aisle, cube, new T.MeshLambertMaterial())
  const lights = batch(aisle, cube, new T.MeshBasicMaterial())
  const boards = batch(aisle, plane, pcb)
  const drives = batch(aisle, plane, rack)
  const rotors = batch(aisle, plane, fan)
  const halos = batch(aisle, plane, glow)
  const pipe = batch(aisle, new T.CylinderGeometry(0.5, 0.5, 1, 12), new T.MeshStandardMaterial())

  // Keep the 30 m road and the two 16 m set-piece platforms clear.
  for (const side of [-1, 1]) {
    const yaw = (-side * Math.PI) / 2
    for (const z of [-16, 0, 16]) {
      metal.add(0x0b1321, side * 34, 7, z, 3, 32, 16)
      drives.add(0xffffff, side * 32.4, 14, z, 15.6, 15.8, 1, 0, yaw)
      drives.add(0xcfddef, side * 32.4, -2, z, 15.6, 15.8, 1, 0, yaw)
      metal.add(0x182338, side * 32, 7, z + 8, 1.7, 32, 0.85)
      lights.add(0x4abde3, side * 31.12, 8, z + 8, 0.1, 25, 0.14)
      metal.add(0x253448, side * 31.8, 6, z, 1.2, 0.55, 15.4)
    }
    boards.add(0xffffff, side * 16, -8, 0, 32, span, 1, -Math.PI / 2)
    boards.add(0xc4e4ff, side * 16, 22, 0, 32, span, 1, Math.PI / 2)
    for (const x of [4, 23]) {
      metal.add(0x101b2c, side * x, 21.65, 0, 1.15, 0.7, span)
      lights.add(0xc5ffff, side * x, 21.25, 0, 0.45, 0.12, span - 3)
      halos.add(0xffffff, side * x, 21.18, 0, 6, span, 1, Math.PI / 2)
    }
    // Coolant lines pass through the vents, clamped to the ceiling between them.
    for (const [x, color] of [
      [15, 0x215979],
      [17, 0xb66533],
    ]) {
      pipe.add(color, side * x, 18.5, 0, 1.4, span, 1.4, Math.PI / 2)
      for (const z of [-14, 14]) {
        pipe.add(0x46566a, side * x, 18.5, z, 1.75, 1.3, 1.75, Math.PI / 2)
        metal.add(0x233349, side * x, 20.5, z, 1, 3, 1)
      }
    }
    metal.add(0x162338, side * 19, -6.5, 0, 1.7, 3, span)
    lights.add(0x23b3cc, side * 19, -5, 0, 0.56, 0.2, span - 1)
  }

  // Recessed overhead cooling bridge.
  metal.add(0x172539, 0, 18, 0, 65, 8, 5)
  metal.add(0x070e1a, 0, 18, 2.5, 63, 7.4, 0.5)
  for (const x of [-8, 0, 8]) {
    metal.add(0x26374d, x, 18, 2.85, 7.9, 7.8, 0.6)
    rotors.add(0xffffff, x, 18, 3.2, 7.35, 7.35, 1)
  }
  for (const side of [-1, 1]) {
    metal.add(0x26374d, side * 22, 17.9, 2.8, 17, 7.6, 0.8)
    for (let i = 0; i < 6; i++) metal.add(0x08121d, side * 22, 15.4 + i, 3.25, 14, 0.56, 0.3)
    lights.add(0xc3ffff, side * 21, 14.15, 3.2, 16, 0.25, 0.25)
    halos.add(0xffffff, side * 21, 14.15, 3.6, 25, 5, 1)
    halos.add(0x4e758e, side * 10, 0.009, 0, 19, 28, 1, -Math.PI / 2)
    for (let i = 0; i < 3; i++) lights.add(0xffa22b, side * 12.8, 16 + i, 3, 0.64, 0.43, 0.28)
  }
  for (const group of [metal, lights, boards, drives, rotors, halos, pipe]) group.build(sections)
  return {
    room,
    travel(metres, dt) {
      // Share the rotor animation across all bridges, even when a gate stops the car.
      fan.map.rotation += dt * 1.8
      const distance = metres - entryDistance
      entry.position.z = distance
      entry.visible = distance < 20
      // Only recycle a full section once the camera has passed it.
      aisle.position.z = (distance < span ? distance : span + (distance % span)) - span / 2
      return T.MathUtils.smoothstep(distance, -entryDistance, 10)
    },
  }
}

import * as T from '../vendor/three.js'
import { getCarMaterials } from './car-materials.js'

const cube = new T.BoxGeometry()
const materials = new Map()
const UP = new T.Vector3(0, 1, 0)

function paint(color, lit = true) {
  const key = color + ':' + lit
  if (!materials.has(key))
    materials.set(
      key,
      lit ? new T.MeshStandardMaterial({ color, roughness: 0.5 }) : new T.MeshBasicMaterial({ color }),
    )
  return materials.get(key)
}

export function part(parent, geometry, color, x, y, z, lit = true) {
  const obj = new T.Mesh(geometry, paint(color, lit))
  obj.position.set(x, y, z)
  parent.add(obj)
  return obj
}

export function box(parent, color, x, y, z, w, h, d, lit = true) {
  const obj = part(parent, cube, color, x, y, z, lit)
  obj.scale.set(w, h, d)
  return obj
}

const loader = new T.GLTFLoader()
export async function prop(file) {
  const { scene } = await loader.loadAsync(new URL('../assets/' + file + '.glb', import.meta.url).href)
  return scene
}

function addMesh(parent, geometry, material, x = 0, y = 0, z = 0) {
  const mesh = new T.Mesh(geometry, material)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

function limb(parent, material, p1, p2, rTop, rBot) {
  const dir = new T.Vector3().subVectors(p2, p1)
  const len = dir.length()
  const mid = new T.Vector3().addVectors(p1, p2).multiplyScalar(0.5)
  const mesh = addMesh(parent, new T.CylinderGeometry(rTop, rBot, len, 18), material, mid.x, mid.y, mid.z)
  mesh.quaternion.setFromUnitVectors(UP, dir.normalize())
  return mesh
}

function buildWheel(car, m, x, z) {
  const wheel = new T.Group()
  wheel.position.set(x, 0.4, z)
  const side = Math.sign(x)

  const tire = addMesh(wheel, new T.CylinderGeometry(0.39, 0.39, 0.32, 32), m.tireTread)
  tire.rotation.z = Math.PI / 2

  for (const s of [-1, 1]) {
    const wall = addMesh(wheel, new T.TorusGeometry(0.31, 0.085, 12, 28), m.tireSidewall, s * 0.11, 0, 0)
    wall.rotation.y = Math.PI / 2
  }

  const dish = addMesh(wheel, new T.CylinderGeometry(0.24, 0.24, 0.34, 24), m.brushedAlloy)
  dish.rotation.z = Math.PI / 2

  const lip = addMesh(wheel, new T.TorusGeometry(0.23, 0.022, 10, 28), m.chrome, side * 0.17, 0, 0)
  lip.rotation.y = Math.PI / 2

  for (let i = 0; i < 5; i++) {
    const angle = (i / 5) * Math.PI * 2
    const spoke = addMesh(
      wheel,
      new T.BoxGeometry(0.03, 0.045, 0.21),
      m.chrome,
      side * 0.175,
      Math.cos(angle) * 0.11,
      Math.sin(angle) * 0.11,
    )
    spoke.rotation.x = angle
  }

  const hub = addMesh(wheel, new T.CylinderGeometry(0.075, 0.075, 0.37, 16), m.matteTrim)
  hub.rotation.z = Math.PI / 2
  const cap = addMesh(wheel, new T.CylinderGeometry(0.042, 0.042, 0.39, 14), m.chrome)
  cap.rotation.z = Math.PI / 2

  car.add(wheel)
  return wheel
}

function buildHeadlight(car, m, x, z) {
  const lamp = new T.Group()
  lamp.position.set(x, 0.67, z)

  const bowl = addMesh(lamp, new T.CylinderGeometry(0.115, 0.09, 0.08, 20), m.chrome)
  bowl.rotation.x = Math.PI / 2

  const halo = addMesh(lamp, new T.RingGeometry(0.078, 0.102, 24), m.headlightLed, 0, 0, -0.042)
  halo.rotation.y = Math.PI

  addMesh(lamp, new T.SphereGeometry(0.045, 14, 12), m.headlightLed, 0, 0, -0.025)

  const lens = addMesh(lamp, new T.SphereGeometry(0.11, 18, 12), m.headlightGlass, 0, 0, -0.025)
  lens.scale.z = 0.38

  car.add(lamp)
}

function buildBobbyCar(car, m) {
  const rounded = (w, h, d, r) => new T.RoundedBoxGeometry(w, h, d, 4, r)

  addMesh(car, rounded(1.56, 0.44, 2.34, 0.18), m.shellRed, 0, 0.52, 0)
  for (const s of [-1, 1]) {
    addMesh(car, rounded(0.16, 0.22, 1.38, 0.07), m.shellDarkRed, s * 0.78, 0.42, 0)
    addMesh(car, rounded(0.28, 0.06, 0.52, 0.025), m.rubberFootrest, s * 0.56, 0.41, -0.18)
    for (let i = -2; i <= 2; i++) {
      addMesh(car, new T.BoxGeometry(0.22, 0.02, 0.03), m.matteTrim, s * 0.56, 0.445, -0.18 + i * 0.09)
    }
  }

  const hood = addMesh(car, rounded(1.36, 0.38, 1.18, 0.16), m.shellRed, 0, 0.78, -0.58)
  hood.rotation.x = 0.14
  const bulge = addMesh(car, rounded(0.54, 0.14, 0.96, 0.06), m.shellRed, 0, 0.94, -0.56)
  bulge.rotation.x = 0.16

  for (const s of [-1, 1]) {
    for (const z of [-0.8, 0.78]) {
      const arch = addMesh(car, new T.CylinderGeometry(0.47, 0.47, 0.34, 24, 1, false, 0, Math.PI), m.shellRed, s * 0.78, 0.43, z)
      arch.rotation.z = Math.PI / 2
      arch.rotation.x = -Math.PI / 2
    }
  }

  addMesh(car, rounded(1.06, 0.14, 0.82, 0.06), m.matteTrim, 0, 0.8, 0.16)
  const backrest = addMesh(car, rounded(1.18, 0.38, 0.34, 0.14), m.shellRed, 0, 0.96, 0.72)
  backrest.rotation.x = -0.22
  const handleBar = addMesh(car, new T.TorusGeometry(0.28, 0.055, 12, 24, Math.PI), m.shellDarkRed, 0, 1.08, 0.88)
  handleBar.rotation.x = -0.28

  addMesh(car, rounded(1.26, 0.13, 0.16, 0.04), m.matteTrim, 0, 0.38, -1.17)
  addMesh(car, rounded(0.58, 0.16, 0.06, 0.02), m.matteTrim, 0, 0.65, -1.2)
  for (const yOff of [-0.04, 0, 0.04]) {
    addMesh(car, new T.BoxGeometry(0.5, 0.016, 0.07), m.chrome, 0, 0.65 + yOff, -1.205)
  }
  const frontPlate = addMesh(car, new T.PlaneGeometry(0.44, 0.165), m.licensePlate, 0, 0.48, -1.215)
  frontPlate.rotation.y = Math.PI

  const frontWheels = []
  for (const s of [-1, 1]) {
    buildHeadlight(car, m, s * 0.52, -1.19)
    frontWheels.push(buildWheel(car, m, s * 0.82, -0.8))
    buildWheel(car, m, s * 0.82, 0.78)
  }

  addMesh(car, rounded(1.32, 0.16, 0.14, 0.05), m.matteTrim, 0, 0.4, 1.16)
  addMesh(car, rounded(1.24, 0.1, 0.06, 0.025), m.tailLightLed, 0, 0.69, 1.18)
  addMesh(car, new T.BoxGeometry(1.26, 0.02, 0.04), m.chrome, 0, 0.75, 1.185)
  addMesh(car, new T.PlaneGeometry(0.46, 0.17), m.licensePlate, 0, 0.5, 1.2)

  const brakeLight = new T.PointLight(0xff2518, 0.56, 1.65)
  brakeLight.position.set(0, 0.45, 1.32)
  car.add(brakeLight)

  const col = addMesh(car, new T.CylinderGeometry(0.065, 0.085, 0.52, 16), m.matteTrim, 0, 1.18, -0.58)
  col.rotation.x = 0.42
  addMesh(car, new T.CylinderGeometry(0.072, 0.072, 0.05, 16), m.chrome, 0, 1.32, -0.61).rotation.x = 0.42

  const wheelGrp = new T.Group()
  wheelGrp.position.set(0, 1.42, -0.65)
  wheelGrp.rotation.x = -0.7
  addMesh(wheelGrp, new T.TorusGeometry(0.32, 0.045, 14, 32), m.matteTrim)
  for (const angle of [0, (Math.PI * 2) / 3, (-Math.PI * 2) / 3]) {
    const sp = addMesh(wheelGrp, new T.BoxGeometry(0.045, 0.28, 0.026), m.brushedAlloy, Math.sin(angle) * 0.14, -Math.cos(angle) * 0.14, 0)
    sp.rotation.z = angle
  }
  const horn = addMesh(wheelGrp, new T.CylinderGeometry(0.09, 0.09, 0.05, 18), m.matteTrim)
  horn.rotation.x = Math.PI / 2
  const emblem = addMesh(wheelGrp, new T.CylinderGeometry(0.048, 0.048, 0.056, 16), m.hornEmblem)
  emblem.rotation.x = Math.PI / 2
  car.add(wheelGrp)

  addMesh(car, new T.BoxGeometry(1.48, 0.02, 2.04), m.matteTrim, 0, 0.024, 0)

  return { wheelGrp, frontWheels }
}

function buildCeoRider(car, m) {
  const rounded = (w, h, d, r) => new T.RoundedBoxGeometry(w, h, d, 3, r)
  const rider = new T.Group()

  addMesh(rider, rounded(0.72, 0.26, 0.46, 0.11), m.trousers, 0, 0.96, 0.16)

  for (const s of [-1, 1]) {
    const hip = new T.Vector3(s * 0.22, 0.97, 0.12)
    const knee = new T.Vector3(s * 0.45, 0.85, -0.3)
    const ankle = new T.Vector3(s * 0.55, 0.52, -0.18)

    limb(rider, m.trousers, hip, knee, 0.135, 0.115)
    addMesh(rider, new T.SphereGeometry(0.115, 16, 12), m.trousers, knee.x, knee.y, knee.z)
    limb(rider, m.trousers, knee, ankle, 0.11, 0.088)

    const shoe = new T.Group()
    shoe.position.set(s * 0.56, 0.47, -0.22)
    shoe.rotation.y = -s * 0.14
    addMesh(shoe, rounded(0.15, 0.09, 0.28, 0.04), m.dressShoe, 0, 0.01, -0.02)
    addMesh(shoe, new T.SphereGeometry(0.075, 14, 10), m.dressShoe, 0, 0.01, -0.12).scale.set(0.95, 0.68, 1.35)
    addMesh(shoe, new T.BoxGeometry(0.14, 0.035, 0.09), m.matteTrim, 0, -0.035, 0.07)
    rider.add(shoe)
  }

  const torso = new T.Group()
  torso.position.set(0, 1.38, 0.12)
  torso.rotation.x = -0.12

  addMesh(torso, rounded(0.84, 0.78, 0.44, 0.14), m.leatherJacket, 0, 0, 0)
  addMesh(torso, new T.BoxGeometry(0.24, 0.54, 0.04), m.whiteShirt, 0, 0.09, -0.21)
  addMesh(torso, new T.BoxGeometry(0.075, 0.44, 0.05), m.emeraldTie, 0, 0.05, -0.218)
  for (const s of [-1, 1]) {
    const lapel = addMesh(torso, rounded(0.16, 0.46, 0.06, 0.02), m.leatherJacket, s * 0.16, 0.11, -0.21)
    lapel.rotation.z = s * 0.16
    addMesh(torso, new T.BoxGeometry(0.02, 0.48, 0.02), m.chrome, s * 0.11, 0.08, -0.235)
  }
  const collar = addMesh(torso, new T.TorusGeometry(0.22, 0.055, 10, 22, Math.PI * 1.3), m.leatherJacket, 0, 0.39, 0.02)
  collar.rotation.x = Math.PI / 2
  collar.rotation.z = -Math.PI * 0.15
  rider.add(torso)

  for (const s of [-1, 1]) {
    const shoulder = new T.Vector3(s * 0.41, 1.67, 0.05)
    const elbow = new T.Vector3(s * 0.47, 1.44, -0.26)
    const wrist = new T.Vector3(s * 0.28, 1.53, -0.68)
    const grip = new T.Vector3(s * 0.27, 1.54, -0.74)

    addMesh(rider, new T.SphereGeometry(0.135, 16, 12), m.leatherJacket, shoulder.x, shoulder.y, shoulder.z)
    limb(rider, m.leatherJacket, shoulder, elbow, 0.12, 0.105)
    addMesh(rider, new T.SphereGeometry(0.105, 14, 10), m.leatherJacket, elbow.x, elbow.y, elbow.z)
    limb(rider, m.leatherJacket, elbow, wrist, 0.102, 0.082)

    const hand = addMesh(rider, rounded(0.1, 0.09, 0.13, 0.035), m.skinPlain, grip.x, grip.y, grip.z)
    hand.rotation.x = -0.5
    hand.rotation.z = -s * 0.35
  }

  addMesh(rider, new T.CylinderGeometry(0.13, 0.15, 0.22, 18), m.skinPlain, 0, 1.84, 0.05)
  addMesh(rider, new T.CylinderGeometry(0.175, 0.185, 0.08, 18), m.whiteShirt, 0, 1.77, 0.05)

  const headGrp = new T.Group()
  headGrp.position.set(0, 2.28, 0.03)

  const cranium = addMesh(headGrp, new T.SphereGeometry(0.36, 32, 24), m.skinHead, 0, 0, 0)
  cranium.scale.set(0.94, 1.16, 1.02)

  const jaw = addMesh(headGrp, new T.SphereGeometry(0.24, 20, 16), m.skinPlain, 0, -0.18, -0.05)
  jaw.scale.set(0.96, 0.85, 1.02)

  const nose = addMesh(headGrp, rounded(0.065, 0.13, 0.09, 0.025), m.skinPlain, 0, -0.03, -0.35)
  nose.rotation.x = -0.18

  for (const s of [-1, 1]) {
    const ear = addMesh(headGrp, new T.SphereGeometry(0.075, 12, 10), m.skinPlain, s * 0.33, -0.02, 0.02)
    ear.scale.set(0.42, 1.15, 0.72)
  }

  const hairTop = addMesh(headGrp, new T.SphereGeometry(0.375, 28, 20, 0, Math.PI * 2, 0, Math.PI * 0.58), m.hairDark, 0, 0.05, 0.02)
  hairTop.scale.set(0.97, 1.12, 1.05)
  hairTop.rotation.x = 0.16

  const hairBack = addMesh(headGrp, new T.SphereGeometry(0.365, 24, 16, 0, Math.PI, 0, Math.PI * 0.8), m.hairDark, 0, -0.02, 0.04)
  hairBack.scale.set(0.95, 1.06, 1.02)

  for (const s of [-1, 1]) {
    const temple = addMesh(headGrp, rounded(0.06, 0.18, 0.16, 0.025), m.hairSilver, s * 0.315, 0.03, -0.03)
    temple.rotation.z = s * 0.12
  }

  addMesh(headGrp, new T.BoxGeometry(0.09, 0.016, 0.018), m.glassesFrame, 0, 0.03, -0.375)
  for (const s of [-1, 1]) {
    addMesh(headGrp, rounded(0.145, 0.095, 0.016, 0.018), m.glassesLens, s * 0.125, 0.025, -0.37)
    addMesh(headGrp, new T.BoxGeometry(0.145, 0.014, 0.018), m.glassesFrame, s * 0.125, 0.072, -0.372)
    addMesh(headGrp, new T.BoxGeometry(0.014, 0.014, 0.36), m.glassesFrame, s * 0.21, 0.045, -0.19)
  }

  rider.add(headGrp)
  car.add(rider)
  return { rider, headGrp }
}

export async function makeCar() {
  const car = new T.Group()
  const m = getCarMaterials()
  const { wheelGrp, frontWheels } = buildBobbyCar(car, m)
  const { rider, headGrp } = buildCeoRider(car, m)

  car.userData.steer = (velocity, speed, metres) => {
    rider.rotation.z = velocity * 0.004
    rider.position.y = Math.sin(metres * 2.7) * Math.min(0.011, speed * 0.0005)
    headGrp.rotation.y = velocity * 0.012
    wheelGrp.rotation.z = -velocity * 0.025
    for (const fw of frontWheels) fw.rotation.y = -velocity * 0.012
  }
  return car
}

export async function makeBus() {
  const { scene: model } = await new T.GLTFLoader().loadAsync(
    new URL('../assets/bus.glb', import.meta.url).href,
  )
  const bus = new T.Group()
  const bounds = new T.Box3().setFromObject(model)
  model.position.sub(bounds.getCenter(new T.Vector3()))
  bus.add(model)
  return bus
}

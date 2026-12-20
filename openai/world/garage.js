import * as T from '../vendor/three.js'
import { settings } from '../ui/settings.js'
import { box, part, prop, makeCar } from './models.js'

export async function makeGarage() {
  const garage = new T.Group()
  const [classic, touring] = await Promise.all([
    makeCar(),
    makeTouringCar().catch((error) => {
      console.warn('Ride-on model unavailable, using the classic car', error)
      return null
    }),
  ])
  garage.add(classic)
  if (touring) garage.add(touring)
  garage.userData.steer = (velocity, speed, metres) => {
    classic.visible = settings.classicCar || !touring
    if (touring) touring.visible = !classic.visible
    const active = classic.visible ? classic : touring
    active.userData.steer(velocity, speed, metres)
  }
  return garage
}

async function makeTouringCar() {
  const [chassis, rider, helmet] = await Promise.all(
    ['kids-ride-on-car', 'man-sitting-on-chair', 'black-motorcycle-helmet'].map((name) =>
      prop('ride/' + name),
    ),
  )
  const car = new T.Group()
  const seat = new T.Group()
  const body = new T.Group()
  body.rotation.y = Math.PI
  car.add(body)
  body.add(chassis, seat)
  chassis.scale.setScalar(1.69)
  chassis.position.y = 0.87
  seat.position.set(0, 1.39, -0.035)
  seat.scale.setScalar(1.58)
  seat.add(rider, helmet)
  const bounds = new T.Box3().setFromObject(helmet)
  helmet.scale.setScalar(0.41 / bounds.getSize(new T.Vector3()).y)
  helmet.position.set(0, 0.801, -0.308)
  helmet.traverse((o) => {
    if (!o.isMesh) return
    o.material.roughness = 0.37
    o.material.envMapIntensity = 2
  })
  // Bend the seated model at the knees into the footwell. Lift the forearms toward the steering wheel.
  rider.traverse((mesh) => {
    if (!mesh.isMesh) return
    const g = mesh.geometry,
      pos = g.attributes.position
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i),
        z = pos.getZ(i)
      const shin = T.MathUtils.smoothstep(-y, 0.27, 0.54)
      const reach =
        T.MathUtils.smoothstep(Math.abs(x), 0.22, 0.31) *
        T.MathUtils.smoothstep(z, -0.3, 0.16) *
        T.MathUtils.smoothstep(y, -0.16, -0.015)
      pos.setY(i, y + shin * 0.24 + reach * 0.16)
      pos.setZ(i, z + shin * 0.17 + reach * 0.042)
    }
    pos.needsUpdate = true
    g.computeVertexNormals()
    g.computeBoundingSphere()
  })
  for (const side of [-1, 1]) {
    const lamp = new T.Group()
    body.add(lamp)
    lamp.position.set(0.535 * side, 0.71, -1.55)
    lamp.rotation.y = -0.32 * side
    part(lamp, new T.RoundedBoxGeometry(0.32, 0.155, 0.095, 3, 0.04), 0x310911, 0, 0, 0)
    for (const dy of [-0.025, 0.025]) box(lamp, 0xff381d, 0, dy, -0.048, 0.251, 0.025, 0.009, false)
  }
  const brakeLight = new T.PointLight(0xff2518, 0.56, 1.65)
  brakeLight.position.set(0, 0.29, -1.76)
  body.add(brakeLight)
  car.userData.steer = (velocity, speed, metres) => {
    seat.rotation.z = velocity * 0.004
    seat.position.y = 1.39 + Math.sin(metres * 2.7) * Math.min(0.011, speed * 0.0005)
    helmet.rotation.y = velocity * 0.012
  }
  return car
}

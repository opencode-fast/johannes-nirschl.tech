import * as T from '../vendor/three.js'
import { ROAD_HAZARDS, ROAD_HAZARD_LENGTH } from '../game/run.js'
import { box, prop } from './models.js'

const amber = 0xffae32

async function shadowMaterial() {
  const size = 64
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const ctx = canvas.getContext('2d')
  const falloff = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  falloff.addColorStop(0, 'rgba(0,0,0,0.7)')
  falloff.addColorStop(0.65, 'rgba(0,0,0,0.4)')
  falloff.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = falloff
  ctx.fillRect(0, 0, size, size)
  const map = await new T.TextureLoader().loadAsync(canvas.toDataURL())
  return new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false })
}

export async function makeRoadHazards(road, floorY) {
  const [sweater, cardigan, shade] = await Promise.all([
    prop('road-figure-sweater'),
    prop('road-figure-cardigan'),
    shadowMaterial(),
  ])
  const outfits = { sweater, cardigan }
  const shadowGeometry = new T.PlaneGeometry(ROAD_HAZARD_LENGTH + 0.6, 2.2)
  const markers = ROAD_HAZARDS.map(({ x, outfit }, i) => {
    const group = new T.Group()
    const model = outfits[outfit].clone()
    const size = new T.Box3().setFromObject(model, true).getSize(new T.Vector3())
    const body = new T.Group()
    const facing = i % 2 === 0 ? 1 : -1
    model.rotation.set(-Math.PI / 2, (i % 3 - 1) * 0.08, 0)
    body.rotation.y = Math.PI / 2 * facing + (i % 3 - 1) * 0.11
    body.scale.setScalar(ROAD_HAZARD_LENGTH / size.y)
    body.add(model)
    const bounds = new T.Box3().setFromObject(body, true)
    const center = bounds.getCenter(new T.Vector3())
    body.position.set(-center.x, floorY - bounds.min.y, -center.z)

    const shadow = new T.Mesh(shadowGeometry, shade)
    shadow.rotation.x = -Math.PI / 2
    shadow.position.y = floorY + 0.006
    group.add(shadow, body)
    for (const side of [-1, 1]) {
      box(group, amber, side * 2.96, 0.014, 0, 0.22, 0.045, 2.56, false)
      for (const z of [2.4, 4.4, 6.4]) {
        box(group, amber, side * 0.96, 0.014, z, 0.12, 0.045, 0.76, false).rotation.y = side * 0.78
      }
    }
    group.position.x = x
    road.add(group)
    return group
  })
  return (s) => {
    markers.forEach((group, i) => {
      group.position.z = s - ROAD_HAZARDS[i].s
      group.visible = group.position.z >= -155 && group.position.z <= 12
    })
  }
}

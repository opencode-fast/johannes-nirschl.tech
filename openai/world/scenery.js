import * as T from '../vendor/three.js'
import { box } from './models.js'

const loader = new T.GLTFLoader()
async function model(name, height) {
  const { scene } = await loader.loadAsync(new URL('../assets/' + name + '.glb', import.meta.url).href)
  const bounds = new T.Box3().setFromObject(scene)
  const group = new T.Group()
  scene.position.sub(bounds.getCenter(new T.Vector3()))
  scene.position.y += (bounds.max.y - bounds.min.y) * 0.5
  group.add(scene)
  group.scale.setScalar(height / (bounds.max.y - bounds.min.y))
  return group
}

export async function makeScenery(road, scene) {
  const [chalet, spy, rack, gpu, chair] = await Promise.all([
    model('mountain-chalet', 9),
    model('spy', 2.45),
    model('data-center-server-rack', 6.5),
    model('graphics-card', 2.1),
    model('ceo', 1.9),
  ])
  scene.add(chair)
  const sets = []
  for (const [s, side, village] of [
    [85, 1],
    [165, -1, true],
    [338, 1, true],
    [460, -1],
    [675, 1],
    [820, -1, true],
    [1040, 1, true],
    [1130, -1],
  ]) {
    const group = new T.Group()
    road.add(group)
    const span = village ? 36 : 20
    box(group, 0x263346, side * 23, -0.88, 0, 16, 1.7, span)
    box(group, village ? 0xffba59 : 0x42eaff, side * 23, -0.65, span / 2, 16, 0.22, 0.07, false)
    const item = village ? chalet : rack
    for (const n of [-1, 0, 1]) {
      const clone = item.clone()
      clone.position.set(side * (village ? 23.5 : 19.2), 0, n * (village ? 11.2 : 3.1))
      clone.rotation.y = -side * (village ? 1.12 : 1.45)
      group.add(clone)
    }
    const feature = village ? spy.clone() : gpu.clone()
    group.add(feature)
    if (!village) {
      feature.position.set(side * 19, 7, 0)
      for (let j = -1; j < 2; j++)
        box(group, 0x42ffbd, side * 17.85, 6.45, j * 3.1, 0.2, 0.1, 2.4, false)
    }
    sets.push({ group, s, feature, village, side })
  }
  return {
    chair,
    travel(metres, time) {
      for (const { group, s, feature, village, side } of sets) {
        const ahead = s - metres
        group.visible = ahead >= -25 && ahead <= 160
        if (!group.visible) continue
        group.position.z = -ahead
        if (village) {
          // An unwelcome visitor and briefcase fly out of the chalet into the adjoining platform.
          const t = Math.max(0, Math.min(1, (67 - ahead) / 46))
          feature.visible = t > 0 && t < 1
          feature.position.set(side * (20 - 4.9 * t), 2.6 * (1 - t) + 16 * t * (1 - t), 1 + 6 * t)
          feature.rotation.set(0.5 * t, side * (1 - t), side * 1.35 * t)
        } else {
          feature.rotation.y = -side * (0.72 + 0.35 * Math.sin(time))
          feature.position.y = 7.1 + 0.36 * Math.sin(2 * time)
        }
      }
    },
  }
}

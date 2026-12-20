import * as T from '../vendor/three.js'

const url = (file) => new URL('../assets/city/' + file, import.meta.url).href
const textures = new T.TextureLoader()
const loader = new T.GLTFLoader()

async function tower(name) {
  const { scene } = await loader.loadAsync(url(name + '.glb'))
  const bounds = new T.Box3().setFromObject(scene)
  const size = bounds.getSize(new T.Vector3())
  scene.position.sub(bounds.getCenter(new T.Vector3()))
  scene.position.y -= size.y * 0.5
  const root = new T.Group()
  root.add(scene)
  scene.traverse((o) => {
    if (!o.isMesh) return
    o.material.side = 0
    o.material.color.multiplyScalar(0.47)
    o.material.roughness = 0.68
    o.material.envMapIntensity = 0.7
  })
  return { root, size }
}

// Keep a clear corridor for the descending bus and the orbiting camera.
export async function district() {
  const shapes = await Promise.all(
    ['glass-skyscraper-tower', 'art-deco-skyscraper', 'glass-office-building'].map(tower),
  )
  const city = new T.Group()
  let seed = 903
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (const sign of [-1, 1]) {
    for (let row = 0; row < 3; row++) {
      for (let i = 0; i < 9; i++) {
        const { root, size } = shapes[Math.floor(random() * shapes.length)]
        const building = root.clone()
        const width = 11 + random() * 11 + row * 4
        const height = 68 + random() * 51 + row * 15
        building.scale.set(width / size.x, height / size.y, width / size.z)
        const x = sign * (39 + row * 33 + random() * 14)
        const y = -18 + random() * 29 + row * 10
        building.position.set(x, y, 60 - i * 32 - random() * 10)
        building.rotation.y = Math.floor(random() * 4) * Math.PI * 0.5 + random() * 0.16
        city.add(building)
      }
    }
  }
  for (let i = -5; i <= 5; i++) {
    const { root, size } = shapes[Math.floor(random() * shapes.length)]
    const building = root.clone()
    building.scale.set(15 / size.x, 95 / size.y, 15 / size.z)
    building.position.set(i * 16, -12 - random() * 37, -128 - random() * 40)
    city.add(building)
  }
  // The tracking camera looks back along the corridor during the approach.
  for (let i = -5; i <= 5; i++) {
    const { root, size } = shapes[Math.floor(random() * shapes.length)]
    const building = root.clone()
    building.scale.set(18 / size.x, 100 / size.y, 18 / size.z)
    building.position.set(i * 19, -10 + random() * 36, 93 + random() * 30)
    city.add(building)
  }
  return city
}
export async function lightCity(scene, renderer) {
  const [sky, hdr] = await Promise.all([
    textures.loadAsync(url('dawn.jpg')),
    new T.HDRLoader().loadAsync(url('dawn.hdr')),
  ])
  sky.colorSpace = T.SRGBColorSpace
  sky.mapping = hdr.mapping = T.EquirectangularReflectionMapping
  scene.background = sky
  scene.environment = hdr
  scene.environmentIntensity = 0.68
  scene.backgroundRotation.set(0.07, 2.1, 0)
  scene.environmentRotation.copy(scene.backgroundRotation)
  scene.fog = new T.FogExp2(0xc1b2af, 0.0057)
  renderer.toneMapping = T.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.12
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFSoftShadowMap
  const sun = new T.DirectionalLight(0xffdbac, 2.45)
  sun.position.set(12, 17, -10)
  sun.castShadow = true
  sun.shadow.mapSize.set(1024, 1024)
  Object.assign(sun.shadow.camera, { left: -21, right: 21, top: 21, bottom: -21, near: 0.5, far: 65 })
  sun.shadow.normalBias = 0.019
  sun.shadow.bias = -0.0002
  scene.add(sun, new T.HemisphereLight(0xdfeeff, 0xb7afbe, 0.95))
}

import * as THREE from './vendor/three.module.min.js'
import { makeGlowSprite } from './pbr.js'

const SKY_URL = new URL('../../assets/sky.jpg', import.meta.url).href

function buildProceduralEnvScene(mode) {
  const env = new THREE.Scene()
  const isCommand = mode === 'command'
  env.background = new THREE.Color(isCommand ? 0x0c0912 : 0x070d12)

  const addPanel = (color, intensity, w, h, pos, lookAt) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(color).multiplyScalar(intensity),
      side: THREE.DoubleSide,
    })
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat)
    mesh.position.set(pos[0], pos[1], pos[2])
    mesh.lookAt(lookAt[0], lookAt[1], lookAt[2])
    env.add(mesh)
  }

  // Overhead studio softbox strip array for sharp metallic specular bands
  addPanel(0xf5fbff, 2.8, 18, 4, [0, 14, 0], [0, 0, 0])
  addPanel(0xfff1dc, 2.0, 14, 3, [0, 12, -10], [0, 0, 0])
  addPanel(0xcdeaff, 1.8, 14, 3, [0, 12, 10], [0, 0, 0])

  if (isCommand) {
    // Dario command deck: warm copper + neon magenta/cyan rim strips
    addPanel(0xff5ef2, 3.6, 18, 2.5, [-12, 4, -8], [0, 2, 0])
    addPanel(0x2ce6ff, 3.2, 18, 2.5, [12, 4, -8], [0, 2, 0])
    addPanel(0xff9c5a, 2.4, 14, 2, [0, 5, 14], [0, 2, 0])
    addPanel(0x1e1328, 0.9, 32, 32, [0, -6, 0], [0, 10, 0])
  } else {
    // Jensen GTC keynote: iconic emerald green rim strips + crisp cool fill
    addPanel(0x42ffad, 3.6, 20, 2.4, [-12, 5, -6], [0, 2, 0])
    addPanel(0x36e698, 3.4, 20, 2.4, [12, 5, -6], [0, 2, 0])
    addPanel(0x70c7ff, 2.1, 14, 2.6, [0, 6, 14], [0, 2, 0])
    addPanel(0x0b1c17, 0.9, 32, 32, [0, -6, 0], [0, 10, 0])
  }
  return env
}

function disposeObjectResources(root) {
  const geometries = new Set()
  const materials = new Set()
  const textures = new Set()
  root.traverse((obj) => {
    if (obj.geometry) geometries.add(obj.geometry)
    if (obj.material) {
      const list = Array.isArray(obj.material) ? obj.material : [obj.material]
      for (const m of list) {
        materials.add(m)
        for (const key of Object.keys(m)) {
          const val = m[key]
          if (val && val.isTexture) textures.add(val)
        }
      }
    }
  })
  for (const t of textures) t.dispose()
  for (const m of materials) m.dispose()
  for (const g of geometries) g.dispose()
}

export async function createStudio(container, options = {}) {
  const {
    envMode = 'keynote',
    fov = 50,
    near = 0.15,
    far = 360,
    exposure = 1.15,
    fogColor = envMode === 'sunset' ? 0xdca586 : envMode === 'command' ? 0x0c0814 : 0x070d14,
    fogDensity = envMode === 'sunset' ? 0.006 : 0.015,
    shadowSize = 2048,
    maxPixelRatio = 1.85,
  } = options

  const canvas = document.createElement('canvas')
  canvas.className = 'quest-canvas'
  canvas.setAttribute('aria-label', '3D side-quest viewport')
  container.appendChild(canvas)

  const renderer = new THREE.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
  })
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = exposure
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(fogColor)
  if (fogDensity > 0) scene.fog = new THREE.FogExp2(fogColor, fogDensity)

  const camera = new THREE.PerspectiveCamera(fov, 16 / 9, near, far)
  camera.position.set(0, 4, 14)

  const pmrem = new THREE.PMREMGenerator(renderer)
  pmrem.compileEquirectangularShader()
  let envRT = null
  let skyTex = null

  if (envMode === 'sunset') {
    try {
      skyTex = await new THREE.TextureLoader().loadAsync(SKY_URL)
      skyTex.mapping = THREE.EquirectangularReflectionMapping
      skyTex.colorSpace = THREE.SRGBColorSpace
      envRT = pmrem.fromEquirectangular(skyTex)
      scene.environment = envRT.texture
      scene.background = skyTex
      scene.environmentIntensity = 0.92
    } catch {
      const envScene = buildProceduralEnvScene('keynote')
      envRT = pmrem.fromScene(envScene, 0.04)
      disposeObjectResources(envScene)
      scene.environment = envRT.texture
    }
  } else {
    const envScene = buildProceduralEnvScene(envMode)
    envRT = pmrem.fromScene(envScene, 0.04)
    disposeObjectResources(envScene)
    scene.environment = envRT.texture
    scene.environmentIntensity = envMode === 'command' ? 1.05 : 1.15
  }

  // Soft key shadow config helper
  const makeShadowKey = ({ color = 0xffffff, intensity = 2.8, pos = [12, 22, 16], range = 30 } = {}) => {
    const light = new THREE.DirectionalLight(color, intensity)
    light.position.set(pos[0], pos[1], pos[2])
    light.castShadow = true
    light.shadow.mapSize.set(shadowSize, shadowSize)
    light.shadow.camera.near = 2
    light.shadow.camera.far = 110
    light.shadow.camera.left = -range
    light.shadow.camera.right = range
    light.shadow.camera.top = range
    light.shadow.camera.bottom = -range
    light.shadow.bias = -0.0004
    light.shadow.normalBias = 0.03
    scene.add(light)
    return light
  }

  const resize = () => {
    const w = Math.max(1, container.clientWidth || window.innerWidth)
    const h = Math.max(1, container.clientHeight || window.innerHeight)
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, maxPixelRatio))
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.updateProjectionMatrix()
  }
  resize()

  let resizeObserver = null
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(container)
  }
  window.addEventListener('resize', resize)

  // Camera shake state
  let shakeAmount = 0
  const camBasePos = new THREE.Vector3()
  const camBaseLook = new THREE.Vector3()
  const shakeOffset = new THREE.Vector3()

  function addCameraShake(amount) {
    shakeAmount = Math.min(1.6, shakeAmount + amount)
  }

  function dampCamera(targetPos, targetLook, dt, rate = 6) {
    const k = 1 - Math.exp(-rate * dt)
    if (camBasePos.lengthSq() === 0) {
      camBasePos.copy(targetPos)
      camBaseLook.copy(targetLook)
    } else {
      camBasePos.lerp(targetPos, k)
      camBaseLook.lerp(targetLook, k)
    }
    applyShake(dt)
  }

  function setCameraImmediate(pos, look) {
    camBasePos.copy(pos)
    camBaseLook.copy(look)
    camera.position.copy(pos)
    camera.lookAt(look)
  }

  function applyShake(dt) {
    if (shakeAmount > 0.002) {
      shakeOffset.set(
        (Math.random() - 0.5) * shakeAmount,
        (Math.random() - 0.5) * shakeAmount * 0.75,
        (Math.random() - 0.5) * shakeAmount * 0.4,
      )
      shakeAmount *= Math.exp(-9 * dt)
    } else {
      shakeAmount = 0
      shakeOffset.set(0, 0, 0)
    }
    camera.position.copy(camBasePos).add(shakeOffset)
    camera.lookAt(camBaseLook)
  }

  function renderFrame() {
    renderer.render(scene, camera)
  }

  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    window.removeEventListener('resize', resize)
    if (resizeObserver) resizeObserver.disconnect()
    disposeObjectResources(scene)
    if (skyTex) skyTex.dispose()
    if (envRT) envRT.dispose()
    pmrem.dispose()
    renderer.dispose()
    if (typeof renderer.forceContextLoss === 'function') {
      try {
        renderer.forceContextLoss()
      } catch {
        // Ignore if context already closed
      }
    }
    canvas.remove()
  }

  return {
    renderer,
    scene,
    camera,
    canvas,
    makeShadowKey,
    addCameraShake,
    dampCamera,
    setCameraImmediate,
    applyShake,
    render: renderFrame,
    resize,
    dispose,
  }
}

/**
 * Physical volumetric spotlight cone with smooth additive falloff.
 */
export function addVolumetricBeam(
  parent,
  { color = 0x42ffad, topRadius = 0.25, bottomRadius = 3.2, height = 14, opacity = 0.14, pos = [0, 8, 0], rot = [0, 0, 0] } = {},
) {
  const geo = new THREE.CylinderGeometry(topRadius, bottomRadius, height, 28, 1, true)
  geo.translate(0, -height / 2, 0)

  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    uniforms: {
      uColor: { value: new THREE.Color(color) },
      uOpacity: { value: opacity },
    },
    vertexShader: `
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        vUv = uv;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vNormalView = normalize(normalMatrix * normal);
        vViewDir = normalize(-mv.xyz);
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vNormalView;
      varying vec3 vViewDir;
      void main() {
        float fadeY = pow(vUv.y, 1.65) * smoothstep(1.0, 0.9, vUv.y);
        float edge = pow(abs(dot(normalize(vNormalView), normalize(vViewDir))), 1.45);
        float alpha = fadeY * edge * uOpacity;
        gl_FragColor = vec4(uColor, alpha);
      }
    `,
  })

  const mesh = new THREE.Mesh(geo, mat)
  mesh.position.set(pos[0], pos[1], pos[2])
  mesh.rotation.set(rot[0], rot[1], rot[2])
  parent.add(mesh)
  return mesh
}

/**
 * Floating luminous dust motes / ambient atmosphere particles.
 */
export function createDustField(
  parent,
  { count = 240, bounds = [32, 14, 38], origin = [0, 6, -4], color = 0xa8ffe0, size = 0.22, opacity = 0.55 } = {},
) {
  const positions = new Float32Array(count * 3)
  const seeds = new Float32Array(count * 3)
  for (let i = 0; i < count; i++) {
    positions[i * 3] = origin[0] + (Math.random() - 0.5) * bounds[0]
    positions[i * 3 + 1] = origin[1] + (Math.random() - 0.5) * bounds[1]
    positions[i * 3 + 2] = origin[2] + (Math.random() - 0.5) * bounds[2]
    seeds[i * 3] = Math.random() * Math.PI * 2
    seeds[i * 3 + 1] = 0.25 + Math.random() * 0.75
    seeds[i * 3 + 2] = Math.random() * Math.PI * 2
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  const sprite = makeGlowSprite('#ffffff')
  const mat = new THREE.PointsMaterial({
    color,
    size,
    map: sprite,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  })
  const points = new THREE.Points(geo, mat)
  parent.add(points)

  return {
    points,
    update(dt, time) {
      const attr = geo.attributes.position
      const arr = attr.array
      for (let i = 0; i < count; i++) {
        const idx = i * 3
        const phase = seeds[idx]
        const spd = seeds[idx + 1]
        arr[idx + 1] += Math.sin(time * 0.9 * spd + phase) * 0.22 * dt
        arr[idx] += Math.cos(time * 0.45 * spd + seeds[idx + 2]) * 0.16 * dt
        if (arr[idx + 1] > origin[1] + bounds[1] * 0.5) arr[idx + 1] = origin[1] - bounds[1] * 0.5
        if (arr[idx + 1] < origin[1] - bounds[1] * 0.5) arr[idx + 1] = origin[1] + bounds[1] * 0.5
      }
      attr.needsUpdate = true
    },
  }
}

/**
 * Reusable burst particle emitter for impacts, pickups, and emerald wall passes.
 */
export function createBurstSystem(parent, { maxParticles = 260 } = {}) {
  const positions = new Float32Array(maxParticles * 3)
  const colors = new Float32Array(maxParticles * 3)
  const vel = new Float32Array(maxParticles * 3)
  const life = new Float32Array(maxParticles)
  const maxLife = new Float32Array(maxParticles)
  let cursor = 0

  for (let i = 0; i < maxParticles; i++) positions[i * 3 + 1] = -9999

  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3))
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const sprite = makeGlowSprite('#ffffff')
  const mat = new THREE.PointsMaterial({
    size: 0.34,
    map: sprite,
    vertexColors: true,
    transparent: true,
    opacity: 0.92,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: true,
  })
  const points = new THREE.Points(geo, mat)
  points.frustumCulled = false
  parent.add(points)
  const tmpColor = new THREE.Color()

  function spawn(origin, { count = 28, color = 0x42ffad, speed = 8, spread = 1, duration = 0.75, upward = 2.5 } = {}) {
    tmpColor.set(color)
    for (let i = 0; i < count; i++) {
      const idx = cursor
      cursor = (cursor + 1) % maxParticles
      const i3 = idx * 3
      positions[i3] = origin.x + (Math.random() - 0.5) * 0.4
      positions[i3 + 1] = origin.y + (Math.random() - 0.5) * 0.4
      positions[i3 + 2] = origin.z + (Math.random() - 0.5) * 0.4
      const theta = Math.random() * Math.PI * 2
      const phi = (Math.random() - 0.35) * Math.PI * spread
      const spd = speed * (0.4 + Math.random() * 0.9)
      vel[i3] = Math.cos(theta) * Math.cos(phi) * spd
      vel[i3 + 1] = Math.sin(phi) * spd + upward * (0.4 + Math.random() * 0.8)
      vel[i3 + 2] = Math.sin(theta) * Math.cos(phi) * spd
      colors[i3] = tmpColor.r
      colors[i3 + 1] = tmpColor.g
      colors[i3 + 2] = tmpColor.b
      life[idx] = duration * (0.65 + Math.random() * 0.5)
      maxLife[idx] = life[idx]
    }
    geo.attributes.position.needsUpdate = true
    geo.attributes.color.needsUpdate = true
  }

  function update(dt) {
    let dirty = false
    for (let i = 0; i < maxParticles; i++) {
      if (life[i] <= 0) continue
      dirty = true
      life[i] -= dt
      const i3 = i * 3
      if (life[i] <= 0) {
        positions[i3 + 1] = -9999
        continue
      }
      vel[i3 + 1] -= 11 * dt
      positions[i3] += vel[i3] * dt
      positions[i3 + 1] += vel[i3 + 1] * dt
      positions[i3 + 2] += vel[i3 + 2] * dt
      const fade = Math.max(0, life[i] / maxLife[i])
      colors[i3] *= 0.985 + fade * 0.014
      colors[i3 + 1] *= 0.985 + fade * 0.014
      colors[i3 + 2] *= 0.985 + fade * 0.014
    }
    if (dirty) {
      geo.attributes.position.needsUpdate = true
      geo.attributes.color.needsUpdate = true
    }
  }

  return { points, spawn, update }
}

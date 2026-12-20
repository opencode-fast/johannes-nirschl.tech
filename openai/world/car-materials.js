import * as T from '../vendor/three.js'

const texCache = new Map()
const matCache = new Map()

function makeCanvasTexture(key, width, height, drawFn, opts = {}) {
  if (texCache.has(key)) return texCache.get(key)
  if (typeof document === 'undefined') {
    texCache.set(key, null)
    return null
  }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    texCache.set(key, null)
    return null
  }
  drawFn(ctx, width, height)
  const tex = new T.TextureLoader().load(canvas.toDataURL('image/png'))
  tex.wrapS = opts.wrapS ?? T.RepeatWrapping
  tex.wrapT = opts.wrapT ?? T.RepeatWrapping
  if (opts.repeat) tex.repeat.set(opts.repeat[0], opts.repeat[1])
  if (opts.srgb) tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  texCache.set(key, tex)
  return tex
}

function hash2d(x, y) {
  const n = Math.sin(x * 127.1 + y * 311.7) * 43758.5453123
  return n - Math.floor(n)
}

function getMicroGrainBump() {
  return makeCanvasTexture(
    'car-micro-grain',
    128,
    128,
    (ctx, w, h) => {
      const img = ctx.createImageData(w, h)
      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          const v = Math.floor(118 + hash2d(x, y) * 20)
          const i = (y * w + x) * 4
          img.data[i] = img.data[i + 1] = img.data[i + 2] = v
          img.data[i + 3] = 255
        }
      }
      ctx.putImageData(img, 0, 0)
    },
    { repeat: [6, 6] },
  )
}

function getTireTreadMaps() {
  const bump = makeCanvasTexture(
    'tire-tread-bump',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#505050'
      ctx.fillRect(0, 0, w, h)
      // Circumferential grooves
      ctx.fillStyle = '#202020'
      for (const gx of [46, 96, 152, 202]) ctx.fillRect(gx, 0, 12, h)
      // Chevron tread blocks
      ctx.fillStyle = '#dcdcdc'
      for (let y = 0; y < h; y += 32) {
        ctx.beginPath()
        ctx.moveTo(8, y + 4)
        ctx.lineTo(120, y + 18)
        ctx.lineTo(120, y + 28)
        ctx.lineTo(8, y + 14)
        ctx.closePath()
        ctx.fill()

        ctx.beginPath()
        ctx.moveTo(248, y + 4)
        ctx.lineTo(136, y + 18)
        ctx.lineTo(136, y + 28)
        ctx.lineTo(248, y + 14)
        ctx.closePath()
        ctx.fill()
      }
    },
    { repeat: [1, 4] },
  )

  const albedo = makeCanvasTexture(
    'tire-tread-albedo',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#1c1f26'
      ctx.fillRect(0, 0, w, h)
      ctx.fillStyle = '#111318'
      for (const gx of [46, 96, 152, 202]) ctx.fillRect(gx, 0, 12, h)
      ctx.fillStyle = '#272b34'
      for (let y = 0; y < h; y += 32) {
        ctx.fillRect(10, y + 6, 32, 16)
        ctx.fillRect(108, y + 10, 40, 16)
        ctx.fillRect(214, y + 6, 32, 16)
      }
    },
    { repeat: [1, 4], srgb: true },
  )

  return { bump, albedo }
}

function getLeatherMaps() {
  const bump = makeCanvasTexture(
    'leather-pebble-bump',
    256,
    256,
    (ctx, w, h) => {
      ctx.fillStyle = '#787878'
      ctx.fillRect(0, 0, w, h)
      for (let i = 0; i < 1800; i++) {
        const x = hash2d(i, 1.3) * w
        const y = hash2d(i, 7.9) * h
        const r = 1.6 + hash2d(i, 3.7) * 2.4
        const shade = Math.floor(110 + hash2d(i, 9.1) * 75)
        ctx.fillStyle = `rgb(${shade},${shade},${shade})`
        ctx.beginPath()
        ctx.arc(x, y, r, 0, Math.PI * 2)
        ctx.fill()
      }
    },
    { repeat: [3, 3] },
  )
  return { bump }
}

function getLicensePlateMap() {
  return makeCanvasTexture(
    'nvda-ceo-plate',
    256,
    96,
    (ctx, w, h) => {
      ctx.fillStyle = '#f2f4f7'
      ctx.fillRect(0, 0, w, h)
      // Outer metallic border
      ctx.strokeStyle = '#1d222b'
      ctx.lineWidth = 6
      ctx.strokeRect(3, 3, w - 6, h - 6)
      // Left accent strip
      ctx.fillStyle = '#1264d4'
      ctx.fillRect(6, 6, 28, h - 12)
      ctx.fillStyle = '#ffffff'
      ctx.font = 'bold 13px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText('AI', 20, 54)
      // Plate text
      ctx.fillStyle = '#11151d'
      ctx.font = 'bold 34px monospace'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText('NVDA-CEO', 142, h / 2 + 2)
    },
    { repeat: [1, 1], srgb: true },
  )
}

function getFaceMap() {
  // SphereGeometry UV: u=0.5 is +Z, u=0.75 is -Z (forward), u=0.0/1.0 is -X, u=0.25 is +X
  // Wait: in Three.js SphereGeometry, phiStart=0: x = -r*cos(phi)*sin(theta), z = r*sin(phi)*sin(theta).
  // At u=0.75 (phi=1.5*PI): x=0, z=-r (forward!). At u=0.25 (phi=0.5*PI): x=0, z=+r (rear).
  return makeCanvasTexture(
    'ceo-face-skin',
    512,
    256,
    (ctx, w, h) => {
      // Base natural warm skin tone
      const grad = ctx.createLinearGradient(0, 0, 0, h)
      grad.addColorStop(0, '#e5b89b')
      grad.addColorStop(0.55, '#e8bc9f')
      grad.addColorStop(1, '#d39e80')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, w, h)

      const cx = w * 0.75 // -Z forward center
      const eyeY = h * 0.48
      const eyeDx = 24

      // Subtle cheek warmth
      for (const s of [-1, 1]) {
        const rg = ctx.createRadialGradient(cx + s * 36, h * 0.58, 2, cx + s * 36, h * 0.58, 24)
        rg.addColorStop(0, 'rgba(218, 130, 110, 0.28)')
        rg.addColorStop(1, 'rgba(218, 130, 110, 0)')
        ctx.fillStyle = rg
        ctx.fillRect(cx + s * 36 - 26, h * 0.58 - 26, 52, 52)
      }

      // Eyebrows
      ctx.strokeStyle = '#262220'
      ctx.lineWidth = 4.5
      ctx.lineCap = 'round'
      for (const s of [-1, 1]) {
        ctx.beginPath()
        ctx.moveTo(cx + s * (eyeDx - 12), eyeY - 14)
        ctx.quadraticCurveTo(cx + s * eyeDx, eyeY - 18, cx + s * (eyeDx + 13), eyeY - 13)
        ctx.stroke()
      }

      // Eyes (sclera, iris, pupil, specular dot)
      for (const s of [-1, 1]) {
        const ex = cx + s * eyeDx
        ctx.fillStyle = '#f6f6f6'
        ctx.beginPath()
        ctx.ellipse(ex, eyeY, 9.5, 5.5, 0, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#2c221b'
        ctx.beginPath()
        ctx.arc(ex, eyeY, 4.5, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#0c0c0e'
        ctx.beginPath()
        ctx.arc(ex, eyeY, 2.2, 0, Math.PI * 2)
        ctx.fill()

        ctx.fillStyle = '#ffffff'
        ctx.beginPath()
        ctx.arc(ex - 1.5, eyeY - 1.5, 1.1, 0, Math.PI * 2)
        ctx.fill()
      }

      // Nose bridge shadow
      ctx.strokeStyle = 'rgba(165, 112, 85, 0.45)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(cx, eyeY + 2)
      ctx.lineTo(cx, h * 0.58)
      ctx.stroke()

      // Confident mouth / smile line
      ctx.strokeStyle = '#9e5d4b'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(cx - 14, h * 0.67)
      ctx.quadraticCurveTo(cx, h * 0.7, cx + 14, h * 0.67)
      ctx.stroke()
    },
    { repeat: [1, 1], srgb: true },
  )
}

export function getCarMaterials() {
  if (matCache.has('bundle')) return matCache.get('bundle')

  const grain = getMicroGrainBump()
  const { bump: treadBump, albedo: treadMap } = getTireTreadMaps()
  const { bump: leatherBump } = getLeatherMaps()
  const plateMap = getLicensePlateMap()
  const faceMap = getFaceMap()

  const opt = (obj) => {
    const out = {}
    for (const [k, v] of Object.entries(obj)) {
      if (v !== null && v !== undefined) out[k] = v
    }
    return out
  }

  const bundle = {
    shellRed: new T.MeshStandardMaterial(
      opt({
        color: 0xd91414,
        roughness: 0.14,
        metalness: 0.06,
        envMapIntensity: 1.45,
        bumpMap: grain,
        bumpScale: 0.003,
      }),
    ),
    shellDarkRed: new T.MeshStandardMaterial(
      opt({
        color: 0xa30e0e,
        roughness: 0.22,
        metalness: 0.06,
        envMapIntensity: 1.2,
      }),
    ),
    matteTrim: new T.MeshStandardMaterial({
      color: 0x161922,
      roughness: 0.68,
      metalness: 0.08,
    }),
    rubberFootrest: new T.MeshStandardMaterial({
      color: 0x13151b,
      roughness: 0.85,
      metalness: 0.02,
      ...(grain ? { bumpMap: grain, bumpScale: 0.01 } : {}),
    }),
    tireTread: new T.MeshStandardMaterial(
      opt({
        color: treadMap ? 0xffffff : 0x191c22,
        map: treadMap,
        bumpMap: treadBump,
        bumpScale: 0.025,
        roughness: 0.78,
        metalness: 0.04,
      }),
    ),
    tireSidewall: new T.MeshStandardMaterial({
      color: 0x181a20,
      roughness: 0.72,
      metalness: 0.05,
    }),
    chrome: new T.MeshStandardMaterial({
      color: 0xdce2ec,
      roughness: 0.16,
      metalness: 0.92,
      envMapIntensity: 1.6,
    }),
    brushedAlloy: new T.MeshStandardMaterial({
      color: 0xc5ccd6,
      roughness: 0.28,
      metalness: 0.84,
      envMapIntensity: 1.3,
    }),
    headlightGlass: new T.MeshStandardMaterial({
      color: 0xeef6ff,
      roughness: 0.06,
      metalness: 0.15,
      transparent: true,
      opacity: 0.36,
    }),
    headlightLed: new T.MeshStandardMaterial({
      color: 0xfff4d6,
      emissive: 0xffe9b3,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
    tailLightLed: new T.MeshStandardMaterial({
      color: 0xff2218,
      emissive: 0xff1e14,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
    licensePlate: new T.MeshStandardMaterial(
      opt({
        color: plateMap ? 0xffffff : 0xf0f2f5,
        map: plateMap,
        roughness: 0.35,
        metalness: 0.15,
      }),
    ),
    hornEmblem: new T.MeshStandardMaterial({
      color: 0x76b900,
      emissive: 0x3b5e00,
      emissiveIntensity: 0.4,
      roughness: 0.25,
      metalness: 0.3,
    }),
    leatherJacket: new T.MeshStandardMaterial(
      opt({
        color: 0x17181d,
        roughness: 0.46,
        metalness: 0.08,
        bumpMap: leatherBump,
        bumpScale: 0.012,
        envMapIntensity: 1.1,
      }),
    ),
    whiteShirt: new T.MeshStandardMaterial({
      color: 0xf4f5f8,
      roughness: 0.62,
      metalness: 0.02,
    }),
    emeraldTie: new T.MeshStandardMaterial({
      color: 0x0fa44a,
      roughness: 0.34,
      metalness: 0.12,
    }),
    trousers: new T.MeshStandardMaterial({
      color: 0x181d28,
      roughness: 0.72,
      metalness: 0.04,
    }),
    dressShoe: new T.MeshStandardMaterial({
      color: 0x111216,
      roughness: 0.22,
      metalness: 0.12,
      envMapIntensity: 1.25,
    }),
    skinHead: new T.MeshStandardMaterial(
      opt({
        color: faceMap ? 0xffffff : 0xe5b79a,
        map: faceMap,
        roughness: 0.52,
        metalness: 0.02,
      }),
    ),
    skinPlain: new T.MeshStandardMaterial({
      color: 0xe5b79a,
      roughness: 0.54,
      metalness: 0.02,
    }),
    hairDark: new T.MeshStandardMaterial({
      color: 0x1c1d22,
      roughness: 0.64,
      metalness: 0.05,
    }),
    hairSilver: new T.MeshStandardMaterial({
      color: 0x9aa2af,
      roughness: 0.52,
      metalness: 0.18,
    }),
    glassesFrame: new T.MeshStandardMaterial({
      color: 0x8e97a4,
      roughness: 0.2,
      metalness: 0.88,
    }),
    glassesLens: new T.MeshStandardMaterial({
      color: 0x182636,
      roughness: 0.06,
      metalness: 0.25,
      transparent: true,
      opacity: 0.3,
    }),
  }

  matCache.set('bundle', bundle)
  return bundle
}

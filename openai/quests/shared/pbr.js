import * as THREE from './vendor/three.module.min.js'

const TWO_PI = Math.PI * 2

function mulberry32(seed) {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')
  return { canvas, ctx }
}

function finalizeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = false, wrap = true, anisotropy = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas)
  if (wrap) {
    tex.wrapS = THREE.RepeatWrapping
    tex.wrapT = THREE.RepeatWrapping
    tex.repeat.set(repeatX, repeatY)
  } else {
    tex.wrapS = THREE.ClampToEdgeWrapping
    tex.wrapT = THREE.ClampToEdgeWrapping
  }
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace
  tex.anisotropy = anisotropy
  tex.needsUpdate = true
  return tex
}

function paintGrain(ctx, w, h, rand, count, alpha = 0.08) {
  for (let i = 0; i < count; i++) {
    const x = rand() * w
    const y = rand() * h
    const v = rand() > 0.5 ? 255 : 0
    const s = 1 + rand() * 2.5
    ctx.fillStyle = `rgba(${v},${v},${v},${rand() * alpha})`
    ctx.fillRect(x, y, s, s)
  }
}

export function disposeTextures(set) {
  if (!set) return
  if (set instanceof THREE.Texture) {
    set.dispose()
    return
  }
  if (Array.isArray(set)) {
    for (const item of set) disposeTextures(item)
    return
  }
  if (typeof set === 'object') {
    for (const value of Object.values(set)) {
      if (value instanceof THREE.Texture) value.dispose()
    }
  }
}

/**
 * Glossy veined dark obsidian/granite keynote floor with architectural tile seams
 * and roughness variation (0.08 - 0.34) for crisp reflections.
 */
export function makeObsidianMarble(repeatX = 4, repeatY = 8) {
  const size = 512
  const rand = mulberry32(4207)
  const albedo = makeCanvas(size, size)
  const rough = makeCanvas(size, size)
  const bump = makeCanvas(size, size)

  const a = albedo.ctx
  const r = rough.ctx
  const b = bump.ctx

  a.fillStyle = '#0e131b'
  a.fillRect(0, 0, size, size)
  r.fillStyle = 'rgb(34,34,34)' // ~0.13 glossy base
  r.fillRect(0, 0, size, size)
  b.fillStyle = 'rgb(148,148,148)'
  b.fillRect(0, 0, size, size)

  // Subtle tile-to-tile tonal variance (2x2 slabs)
  const tile = size / 2
  for (let ty = 0; ty < 2; ty++) {
    for (let tx = 0; tx < 2; tx++) {
      const shade = 12 + Math.floor(rand() * 11)
      const cool = shade + 6 + Math.floor(rand() * 6)
      a.fillStyle = `rgb(${shade},${shade + 3},${cool})`
      a.fillRect(tx * tile, ty * tile, tile, tile)

      const rv = 24 + Math.floor(rand() * 28) // 0.09 - 0.20
      r.fillStyle = `rgb(${rv},${rv},${rv})`
      r.fillRect(tx * tile, ty * tile, tile, tile)

      // Faint mineral clouding inside each slab
      for (let c = 0; c < 6; c++) {
        const cx = tx * tile + rand() * tile
        const cy = ty * tile + rand() * tile
        const rad = 35 + rand() * 80
        const g = a.createRadialGradient(cx, cy, 4, cx, cy, rad)
        g.addColorStop(0, `rgba(48,68,78,${0.08 + rand() * 0.07})`)
        g.addColorStop(1, 'rgba(14,19,27,0)')
        a.fillStyle = g
        a.fillRect(tx * tile, ty * tile, tile, tile)
      }
    }
  }

  // Diagonal mineral veins (emerald-silver & pale slate)
  for (let v = 0; v < 26; v++) {
    let x = rand() * size
    let y = rand() * size
    const angle = -0.55 + (rand() - 0.5) * 0.9
    const steps = 18 + Math.floor(rand() * 28)
    const bright = rand() > 0.72
    a.beginPath()
    r.beginPath()
    b.beginPath()
    a.moveTo(x, y)
    r.moveTo(x, y)
    b.moveTo(x, y)
    for (let s = 0; s < steps; s++) {
      x += Math.cos(angle + (rand() - 0.5) * 0.9) * (6 + rand() * 14)
      y += Math.sin(angle + (rand() - 0.5) * 0.9) * (6 + rand() * 14)
      a.lineTo(x, y)
      r.lineTo(x, y)
      b.lineTo(x, y)
    }
    a.strokeStyle = bright
      ? `rgba(110,165,155,${0.12 + rand() * 0.14})`
      : `rgba(52,66,82,${0.18 + rand() * 0.18})`
    a.lineWidth = bright ? 0.9 + rand() * 1.6 : 0.7 + rand() * 2.2
    a.stroke()

    r.strokeStyle = `rgba(82,82,82,${0.32 + rand() * 0.25})`
    r.lineWidth = 1.6
    r.stroke()

    b.strokeStyle = 'rgba(112,112,112,0.28)'
    b.lineWidth = 1.3
    b.stroke()
  }

  paintGrain(a, size, size, rand, 4500, 0.04)
  paintGrain(r, size, size, rand, 3000, 0.06)

  // Precision dark grout seams
  a.strokeStyle = '#05070a'
  a.lineWidth = 5
  r.strokeStyle = 'rgb(168,168,168)'
  r.lineWidth = 6
  b.strokeStyle = 'rgb(28,28,28)'
  b.lineWidth = 6
  for (const pos of [0, tile, size]) {
    a.beginPath()
    a.moveTo(pos, 0)
    a.lineTo(pos, size)
    a.moveTo(0, pos)
    a.lineTo(size, pos)
    a.stroke()

    r.beginPath()
    r.moveTo(pos, 0)
    r.lineTo(pos, size)
    r.moveTo(0, pos)
    r.lineTo(size, pos)
    r.stroke()

    b.beginPath()
    b.moveTo(pos, 0)
    b.lineTo(pos, size)
    b.moveTo(0, pos)
    b.lineTo(size, pos)
    b.stroke()
  }

  // Hairline metallic bevel glint next to tile edge
  a.strokeStyle = 'rgba(95,140,145,0.20)'
  a.lineWidth = 1.5
  for (const pos of [4, tile + 4]) {
    a.beginPath()
    a.moveTo(pos, 0)
    a.lineTo(pos, size)
    a.moveTo(0, pos)
    a.lineTo(size, pos)
    a.stroke()
  }

  return {
    map: finalizeTexture(albedo.canvas, { repeatX, repeatY, srgb: true }),
    roughnessMap: finalizeTexture(rough.canvas, { repeatX, repeatY }),
    bumpMap: finalizeTexture(bump.canvas, { repeatX, repeatY }),
  }
}

/**
 * Directional brushed titanium plates with chamfered seams, bolts, and optional accent glow strip.
 */
export function makeBrushedTitanium(repeatX = 2, repeatY = 2, accentHex = '#42ffad') {
  const size = 512
  const rand = mulberry32(9917)
  const albedo = makeCanvas(size, size)
  const rough = makeCanvas(size, size)
  const bump = makeCanvas(size, size)
  const emis = makeCanvas(size, size)

  const a = albedo.ctx
  const r = rough.ctx
  const b = bump.ctx
  const e = emis.ctx

  const baseGrad = a.createLinearGradient(0, 0, size, size)
  baseGrad.addColorStop(0, '#5a636e')
  baseGrad.addColorStop(0.5, '#727c88')
  baseGrad.addColorStop(1, '#4c545e')
  a.fillStyle = baseGrad
  a.fillRect(0, 0, size, size)

  r.fillStyle = 'rgb(76,76,76)' // ~0.30 brushed sheen
  r.fillRect(0, 0, size, size)
  b.fillStyle = 'rgb(142,142,142)'
  b.fillRect(0, 0, size, size)
  e.fillStyle = '#000000'
  e.fillRect(0, 0, size, size)

  // Horizontal directional micro-brush lines
  for (let i = 0; i < 2400; i++) {
    const y = rand() * size
    const x = rand() * size
    const len = 30 + rand() * 140
    const light = rand() > 0.5 ? 255 : 0
    a.fillStyle = `rgba(${light},${light},${light},${0.02 + rand() * 0.045})`
    a.fillRect(x, y, len, 1)
    const rv = 55 + Math.floor(rand() * 55)
    r.fillStyle = `rgba(${rv},${rv},${rv},0.22)`
    r.fillRect(x, y, len, 1)
    const bv = 115 + Math.floor(rand() * 65)
    b.fillStyle = `rgba(${bv},${bv},${bv},0.28)`
    b.fillRect(x, y, len, 1)
  }

  // Chamfered 2x2 aerospace armor seams
  const step = 256
  for (const pos of [0, step]) {
    a.strokeStyle = 'rgba(14,18,24,0.85)'
    a.lineWidth = 4
    a.beginPath()
    a.moveTo(pos, 0)
    a.lineTo(pos, size)
    a.moveTo(0, pos)
    a.lineTo(size, pos)
    a.stroke()

    a.strokeStyle = 'rgba(210,224,238,0.22)'
    a.lineWidth = 1.5
    a.beginPath()
    a.moveTo(pos + 3, 0)
    a.lineTo(pos + 3, size)
    a.moveTo(0, pos + 3)
    a.lineTo(size, pos + 3)
    a.stroke()

    b.strokeStyle = 'rgb(30,30,30)'
    b.lineWidth = 6
    b.beginPath()
    b.moveTo(pos, 0)
    b.lineTo(pos, size)
    b.moveTo(0, pos)
    b.lineTo(size, pos)
    b.stroke()

    r.strokeStyle = 'rgb(185,185,185)'
    r.lineWidth = 6
    r.beginPath()
    r.moveTo(pos, 0)
    r.lineTo(pos, size)
    r.moveTo(0, pos)
    r.lineTo(size, pos)
    r.stroke()
  }

  // Subtle recessed circuit trace accents
  if (accentHex) {
    a.strokeStyle = accentHex
    a.globalAlpha = 0.25
    a.lineWidth = 2
    e.strokeStyle = accentHex
    e.lineWidth = 2
    const traceY = [18, 238, 274, 494]
    for (const ty of traceY) {
      a.beginPath()
      a.moveTo(22, ty)
      a.lineTo(234, ty)
      a.moveTo(278, ty)
      a.lineTo(490, ty)
      a.stroke()

      e.beginPath()
      e.moveTo(22, ty)
      e.lineTo(234, ty)
      e.moveTo(278, ty)
      e.lineTo(490, ty)
      e.stroke()
    }
    a.globalAlpha = 1
  }

  // Flush hex bolts near panel corners
  const corners = [
    [16, 16], [240, 16], [16, 240], [240, 240],
    [272, 16], [496, 16], [272, 240], [496, 240],
    [16, 272], [240, 272], [16, 496], [240, 496],
    [272, 272], [496, 272], [272, 496], [496, 496],
  ]
  for (const [bx, by] of corners) {
    a.fillStyle = '#252b34'
    a.beginPath()
    a.arc(bx, by, 5, 0, TWO_PI)
    a.fill()
    a.fillStyle = '#8b97a6'
    a.beginPath()
    a.arc(bx, by, 3.2, 0, TWO_PI)
    a.fill()

    b.fillStyle = 'rgb(220,220,220)'
    b.beginPath()
    b.arc(bx, by, 4, 0, TWO_PI)
    b.fill()
  }

  return {
    map: finalizeTexture(albedo.canvas, { repeatX, repeatY, srgb: true }),
    roughnessMap: finalizeTexture(rough.canvas, { repeatX, repeatY }),
    bumpMap: finalizeTexture(bump.canvas, { repeatX, repeatY }),
    emissiveMap: finalizeTexture(emis.canvas, { repeatX, repeatY, srgb: true }),
  }
}

/**
 * High-density liquid-cooled GPU server rack face with perforated vents, drive bays, fiber ports & LEDs.
 */
export function makeServerRackTexture(ledPalette = ['#42ffad', '#36d1ff', '#ffaa33']) {
  const w = 512
  const h = 1024
  const rand = mulberry32(31337)
  const albedo = makeCanvas(w, h)
  const rough = makeCanvas(w, h)
  const bump = makeCanvas(w, h)
  const emis = makeCanvas(w, h)

  const a = albedo.ctx
  const r = rough.ctx
  const b = bump.ctx
  const e = emis.ctx

  a.fillStyle = '#0c1017'
  a.fillRect(0, 0, w, h)
  r.fillStyle = 'rgb(112,112,112)'
  r.fillRect(0, 0, w, h)
  b.fillStyle = 'rgb(110,110,110)'
  b.fillRect(0, 0, w, h)
  e.fillStyle = '#000000'
  e.fillRect(0, 0, w, h)

  // Side vertical rack rails
  for (const rx of [0, w - 34]) {
    a.fillStyle = '#1b222e'
    a.fillRect(rx, 0, 34, h)
    r.fillStyle = 'rgb(74,74,74)'
    r.fillRect(rx, 0, 34, h)
    b.fillStyle = 'rgb(185,185,185)'
    b.fillRect(rx, 0, 34, h)
    for (let ry = 14; ry < h; ry += 22) {
      a.fillStyle = '#06080c'
      a.fillRect(rx + 12, ry, 10, 6)
      b.fillStyle = 'rgb(30,30,30)'
      b.fillRect(rx + 12, ry, 10, 6)
    }
  }

  // 16 2U/4U blade server chassis modules
  const rows = 16
  const rowH = (h - 32) / rows
  for (let i = 0; i < rows; i++) {
    const y = 16 + i * rowH
    const innerH = rowH - 7
    const isSwitch = i === 3 || i === 10
    const isCool = i === 7 || i === 14

    a.fillStyle = isCool ? '#161f29' : isSwitch ? '#141a24' : '#10151e'
    a.fillRect(38, y, w - 76, innerH)
    a.strokeStyle = '#283242'
    a.lineWidth = 2
    a.strokeRect(38, y, w - 76, innerH)

    r.fillStyle = isCool ? 'rgb(64,64,64)' : 'rgb(96,96,96)'
    r.fillRect(38, y, w - 76, innerH)
    b.fillStyle = 'rgb(156,156,156)'
    b.fillRect(38, y, w - 76, innerH)

    // Left copper/anodized handle ear
    a.fillStyle = isCool ? '#42ffad' : '#6f7c8e'
    a.fillRect(42, y + 6, 8, innerH - 12)
    a.fillRect(w - 50, y + 6, 8, innerH - 12)

    if (isCool) {
      // Liquid cooling manifold glow bar
      const col = ledPalette[0]
      a.fillStyle = col
      a.fillRect(62, y + innerH / 2 - 4, w - 124, 8)
      e.fillStyle = col
      e.fillRect(62, y + innerH / 2 - 4, w - 124, 8)
    } else if (isSwitch) {
      // Fiber optic QSFP ports + bright activity LEDs
      for (let px = 64; px < w - 90; px += 22) {
        a.fillStyle = '#05080d'
        a.fillRect(px, y + 10, 16, 18)
        b.fillStyle = 'rgb(20,20,20)'
        b.fillRect(px, y + 10, 16, 18)
        if (rand() > 0.2) {
          const c = ledPalette[Math.floor(rand() * ledPalette.length)]
          a.fillStyle = c
          a.fillRect(px + 2, y + 32, 5, 4)
          e.fillStyle = c
          e.fillRect(px + 2, y + 32, 5, 4)
        }
      }
    } else {
      // Hex/slot perforated vent grill
      for (let vx = 62; vx < w - 130; vx += 10) {
        for (let vy = y + 8; vy < y + innerH - 10; vy += 9) {
          a.fillStyle = '#030508'
          a.fillRect(vx, vy, 6, 5)
          b.fillStyle = 'rgb(22,22,22)'
          b.fillRect(vx, vy, 6, 5)
        }
      }
      // Subtle internal glow bleeding through vent
      if (rand() > 0.35) {
        const gCol = ledPalette[i % ledPalette.length]
        e.fillStyle = gCol
        e.globalAlpha = 0.25
        e.fillRect(64, y + 12, w - 196, innerH - 24)
        e.globalAlpha = 1
      }
      // Drive latch handles + status LEDs
      for (let d = 0; d < 4; d++) {
        const lx = w - 118 + d * 16
        const c = rand() > 0.85 ? ledPalette[2] || ledPalette[0] : ledPalette[d % Math.min(2, ledPalette.length)]
        a.fillStyle = '#202938'
        a.fillRect(lx, y + 9, 10, innerH - 18)
        if (rand() > 0.15) {
          a.fillStyle = c
          a.fillRect(lx + 2, y + 13, 6, 4)
          e.fillStyle = c
          e.fillRect(lx + 2, y + 13, 6, 4)
        }
      }
    }
  }

  return {
    map: finalizeTexture(albedo.canvas, { repeatX: 1, repeatY: 1, srgb: true, wrap: false }),
    roughnessMap: finalizeTexture(rough.canvas, { repeatX: 1, repeatY: 1, wrap: false }),
    bumpMap: finalizeTexture(bump.canvas, { repeatX: 1, repeatY: 1, wrap: false }),
    emissiveMap: finalizeTexture(emis.canvas, { repeatX: 1, repeatY: 1, srgb: true, wrap: false }),
  }
}

/**
 * Warm architectural Silicon Valley concrete & stone plaza pavers with mortar grooves & subtle sheen patches.
 */
export function makePlazaPavers(repeatX = 12, repeatY = 12) {
  const size = 512
  const rand = mulberry32(10103)
  const albedo = makeCanvas(size, size)
  const rough = makeCanvas(size, size)
  const bump = makeCanvas(size, size)

  const a = albedo.ctx
  const r = rough.ctx
  const b = bump.ctx

  a.fillStyle = '#7e786e'
  a.fillRect(0, 0, size, size)
  r.fillStyle = 'rgb(206,206,206)'
  r.fillRect(0, 0, size, size)
  b.fillStyle = 'rgb(52,52,52)'
  b.fillRect(0, 0, size, size)

  const cols = 4
  const rows = 4
  const pw = size / cols
  const ph = size / rows

  for (let row = 0; row < rows; row++) {
    const offset = row % 2 === 0 ? 0 : pw * 0.5
    for (let col = -1; col <= cols; col++) {
      const x = col * pw + offset + 3
      const y = row * ph + 3
      const w = pw - 6
      const h = ph - 6

      const base = 158 + Math.floor(rand() * 28)
      const warm = base + 8 + Math.floor(rand() * 6)
      const cool = base - 10 + Math.floor(rand() * 8)
      a.fillStyle = `rgb(${warm},${base + 2},${cool})`
      a.fillRect(x, y, w, h)

      // Subtle beveled top-lit rim
      a.strokeStyle = 'rgba(255,248,232,0.22)'
      a.lineWidth = 2
      a.strokeRect(x + 1, y + 1, w - 2, h - 2)

      const rv = 135 + Math.floor(rand() * 58) // 0.53 - 0.76 stone variation
      r.fillStyle = `rgb(${rv},${rv},${rv})`
      r.fillRect(x, y, w, h)

      const bv = 148 + Math.floor(rand() * 26)
      b.fillStyle = `rgb(${bv},${bv},${bv})`
      b.fillRect(x, y, w, h)
    }
  }

  // Sun-bleached aggregate noise & faint polished foot-traffic patches
  paintGrain(a, size, size, rand, 7500, 0.065)
  paintGrain(b, size, size, rand, 6500, 0.09)
  for (let i = 0; i < 9; i++) {
    const cx = rand() * size
    const cy = rand() * size
    const rad = 30 + rand() * 80
    const g = r.createRadialGradient(cx, cy, 4, cx, cy, rad)
    g.addColorStop(0, 'rgba(72,72,72,0.45)')
    g.addColorStop(1, 'rgba(150,150,150,0)')
    r.fillStyle = g
    r.fillRect(0, 0, size, size)
  }

  return {
    map: finalizeTexture(albedo.canvas, { repeatX, repeatY, srgb: true }),
    roughnessMap: finalizeTexture(rough.canvas, { repeatX, repeatY }),
    bumpMap: finalizeTexture(bump.canvas, { repeatX, repeatY }),
  }
}

/**
 * Architectural curtain-wall glass facade with brushed mullions and dark warm-lit interior offices.
 */
export function makeGlassFacade(repeatX = 3, repeatY = 2) {
  const size = 512
  const rand = mulberry32(7731)
  const albedo = makeCanvas(size, size)
  const rough = makeCanvas(size, size)
  const bump = makeCanvas(size, size)
  const emis = makeCanvas(size, size)

  const a = albedo.ctx
  const r = rough.ctx
  const b = bump.ctx
  const e = emis.ctx

  // Base ultra-reflective tinted blue-slate glass
  a.fillStyle = '#1b2b3a'
  a.fillRect(0, 0, size, size)
  r.fillStyle = 'rgb(20,20,20)' // ~0.08 glossy curtain-wall glass
  r.fillRect(0, 0, size, size)
  b.fillStyle = 'rgb(120,120,120)'
  b.fillRect(0, 0, size, size)
  e.fillStyle = '#000000'
  e.fillRect(0, 0, size, size)

  const cols = 4
  const rows = 3
  const cw = size / cols
  const rh = size / rows

  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const x = col * cw + 6
      const y = row * rh + 12
      const w = cw - 12
      const h = rh - 24

      const g = a.createLinearGradient(x, y, x + w, y + h)
      const tint = rand()
      if (tint > 0.72) {
        // Warm golden interior office glow
        g.addColorStop(0, '#3a4a58')
        g.addColorStop(0.55, '#6b5741')
        g.addColorStop(1, '#263442')
        e.fillStyle = 'rgba(255,196,120,0.34)'
        e.fillRect(x, y + h * 0.25, w, h * 0.55)
      } else {
        g.addColorStop(0, '#22384c')
        g.addColorStop(0.5, '#172736')
        g.addColorStop(1, '#101d29')
      }
      a.fillStyle = g
      a.fillRect(x, y, w, h)

      // Subtle interior floor slab band / blinds silhouette
      a.fillStyle = 'rgba(10,16,24,0.38)'
      a.fillRect(x, y, w, h * 0.14)
      if (rand() > 0.4) {
        a.fillStyle = 'rgba(220,235,248,0.08)'
        a.fillRect(x + 8, y + h * 0.28, w * (0.4 + rand() * 0.45), 6)
      }
    }

    // Horizontal aluminum spandrel band
    const sy = row * rh
    a.fillStyle = '#313a45'
    a.fillRect(0, sy, size, 12)
    a.fillStyle = '#8b97a4'
    a.fillRect(0, sy + 12, size, 2)
    r.fillStyle = 'rgb(92,92,92)'
    r.fillRect(0, sy, size, 14)
    b.fillStyle = 'rgb(215,215,215)'
    b.fillRect(0, sy, size, 14)
  }

  // Vertical mullions
  for (let col = 0; col <= cols; col++) {
    const mx = col * cw - 5
    a.fillStyle = '#3e4854'
    a.fillRect(mx, 0, 10, size)
    r.fillStyle = 'rgb(88,88,88)'
    r.fillRect(mx, 0, 10, size)
    b.fillStyle = 'rgb(225,225,225)'
    b.fillRect(mx, 0, 10, size)
  }

  return {
    map: finalizeTexture(albedo.canvas, { repeatX, repeatY, srgb: true }),
    roughnessMap: finalizeTexture(rough.canvas, { repeatX, repeatY }),
    bumpMap: finalizeTexture(bump.canvas, { repeatX, repeatY }),
    emissiveMap: finalizeTexture(emis.canvas, { repeatX, repeatY, srgb: true }),
  }
}

/**
 * Detailed DDR5-9600 PCB & brushed anodized heatspreader texture for Sammy's RAM raid.
 */
export function makeRamPcbTexture(label = 'DDR5-9600 ULTRA') {
  const w = 1024
  const h = 384
  const rand = mulberry32(5501)
  const albedo = makeCanvas(w, h)
  const rough = makeCanvas(w, h)
  const bump = makeCanvas(w, h)
  const emis = makeCanvas(w, h)

  const a = albedo.ctx
  const r = rough.ctx
  const b = bump.ctx
  const e = emis.ctx

  // Obsidian matte solder-mask PCB base
  a.fillStyle = '#0f161b'
  a.fillRect(0, 0, w, h)
  r.fillStyle = 'rgb(140,140,140)'
  r.fillRect(0, 0, w, h)
  b.fillStyle = 'rgb(112,112,112)'
  b.fillRect(0, 0, w, h)
  e.fillStyle = '#000000'
  e.fillRect(0, 0, w, h)

  // Copper/emerald differential signal traces
  a.strokeStyle = 'rgba(42,158,118,0.45)'
  a.lineWidth = 2
  for (let i = 0; i < 42; i++) {
    const sx = 30 + i * 23
    a.beginPath()
    a.moveTo(sx, h - 58)
    a.lineTo(sx, h - 102 - (i % 5) * 8)
    a.lineTo(sx + (i % 2 ? 12 : -12), h - 140)
    a.stroke()
  }

  // Upper RGB diffuser strip accent
  const rgbGrad = a.createLinearGradient(0, 0, w, 0)
  rgbGrad.addColorStop(0, '#00f0ff')
  rgbGrad.addColorStop(0.33, '#42ffad')
  rgbGrad.addColorStop(0.66, '#ffaa00')
  rgbGrad.addColorStop(1, '#ff3bd4')
  a.fillStyle = rgbGrad
  a.fillRect(16, 12, w - 32, 34)
  e.fillStyle = rgbGrad
  e.fillRect(16, 12, w - 32, 34)
  r.fillStyle = 'rgb(42,42,42)'
  r.fillRect(16, 12, w - 32, 34)

  // Brushed aluminum heatspreader shroud
  const hs = a.createLinearGradient(0, 48, 0, h - 110)
  hs.addColorStop(0, '#2e3540')
  hs.addColorStop(0.45, '#191f28')
  hs.addColorStop(1, '#262d38')
  a.fillStyle = hs
  a.fillRect(18, 52, w - 36, h - 170)
  r.fillStyle = 'rgb(70,70,70)'
  r.fillRect(18, 52, w - 36, h - 170)
  b.fillStyle = 'rgb(198,198,198)'
  b.fillRect(18, 52, w - 36, h - 170)

  // Machined diagonal heatspreader fins
  a.strokeStyle = 'rgba(255,255,255,0.08)'
  a.lineWidth = 4
  for (let fx = 40; fx < w - 40; fx += 34) {
    a.beginPath()
    a.moveTo(fx, 58)
    a.lineTo(fx - 26, h - 122)
    a.stroke()
  }

  // Glossy black DRAM chip outlines exposed along lower PCB
  for (let i = 0; i < 8; i++) {
    const cx = 44 + i * 120
    if (i === 4) continue // center notch gap vibe
    a.fillStyle = '#07090d'
    a.fillRect(cx, h - 118, 92, 54)
    a.strokeStyle = '#33404e'
    a.lineWidth = 2
    a.strokeRect(cx, h - 118, 92, 54)
    r.fillStyle = 'rgb(52,52,52)'
    r.fillRect(cx, h - 118, 92, 54)
    b.fillStyle = 'rgb(175,175,175)'
    b.fillRect(cx, h - 118, 92, 54)
  }

  // Gold finger edge connector along bottom
  for (let gx = 18; gx < w - 18; gx += 12) {
    if (gx > w * 0.49 && gx < w * 0.53) continue // DDR5 key notch
    const gg = a.createLinearGradient(0, h - 54, 0, h)
    gg.addColorStop(0, '#c89b2b')
    gg.addColorStop(0.5, '#ffdf6b')
    gg.addColorStop(1, '#a97b18')
    a.fillStyle = gg
    a.fillRect(gx, h - 54, 8, 50)
    r.fillStyle = 'rgb(34,34,34)'
    r.fillRect(gx, h - 54, 8, 50)
  }

  // Printed white/cyan heatspreader spec label
  a.fillStyle = '#eef4ff'
  a.font = '700 52px sans-serif'
  a.textAlign = 'center'
  a.textBaseline = 'middle'
  a.fillText(label, w / 2, 146)

  a.fillStyle = '#42ffad'
  a.font = '700 22px monospace'
  a.fillText('128 GB  •  CL36  •  EXPO/XMP  •  1.45V', w / 2, 198)

  // Tiny SMDs/grain
  paintGrain(a, w, h, rand, 1200, 0.03)

  return {
    map: finalizeTexture(albedo.canvas, { wrap: false, srgb: true }),
    roughnessMap: finalizeTexture(rough.canvas, { wrap: false }),
    bumpMap: finalizeTexture(bump.canvas, { wrap: false }),
    emissiveMap: finalizeTexture(emis.canvas, { wrap: false, srgb: true }),
  }
}

/**
 * Fine pebbled full-grain black leather texture for Jensen's signature keynote jacket.
 */
export function makeLeatherTexture(repeatX = 2, repeatY = 2) {
  const size = 256
  const rand = mulberry32(8881)
  const albedo = makeCanvas(size, size)
  const rough = makeCanvas(size, size)
  const bump = makeCanvas(size, size)

  const a = albedo.ctx
  const r = rough.ctx
  const b = bump.ctx

  a.fillStyle = '#141518'
  a.fillRect(0, 0, size, size)
  r.fillStyle = 'rgb(88,88,88)'
  r.fillRect(0, 0, size, size)
  b.fillStyle = 'rgb(100,100,100)'
  b.fillRect(0, 0, size, size)

  // Dense organic leather pebble cells
  for (let i = 0; i < 1600; i++) {
    const x = rand() * size
    const y = rand() * size
    const rad = 2 + rand() * 3.8
    const shade = 16 + Math.floor(rand() * 20)
    a.fillStyle = `rgba(${shade},${shade},${shade + 3},0.72)`
    a.beginPath()
    a.arc(x, y, rad, 0, TWO_PI)
    a.fill()

    const bv = 140 + Math.floor(rand() * 90)
    b.fillStyle = `rgba(${bv},${bv},${bv},0.85)`
    b.beginPath()
    b.arc(x, y, rad * 0.85, 0, TWO_PI)
    b.fill()

    const rv = 58 + Math.floor(rand() * 58) // 0.22 - 0.45 pebbled sheen
    r.fillStyle = `rgba(${rv},${rv},${rv},0.75)`
    r.beginPath()
    r.arc(x, y, rad, 0, TWO_PI)
    r.fill()
  }

  // Subtle creases
  for (let c = 0; c < 14; c++) {
    const x0 = rand() * size
    const y0 = rand() * size
    a.strokeStyle = 'rgba(0,0,0,0.28)'
    a.lineWidth = 1 + rand() * 1.5
    b.strokeStyle = 'rgba(40,40,40,0.45)'
    b.lineWidth = 1.5
    a.beginPath()
    a.moveTo(x0, y0)
    a.quadraticCurveTo(x0 + (rand() - 0.5) * 60, y0 + 25, x0 + (rand() - 0.5) * 90, y0 + 60)
    a.stroke()
    b.beginPath()
    b.moveTo(x0, y0)
    b.quadraticCurveTo(x0 + (rand() - 0.5) * 60, y0 + 25, x0 + (rand() - 0.5) * 90, y0 + 60)
    b.stroke()
  }

  return {
    map: finalizeTexture(albedo.canvas, { repeatX, repeatY, srgb: true }),
    roughnessMap: finalizeTexture(rough.canvas, { repeatX, repeatY }),
    bumpMap: finalizeTexture(bump.canvas, { repeatX, repeatY }),
  }
}

/**
 * Board-formed architectural dark concrete with formwork seams & tie-rod dimples.
 */
export function makeBrutalistConcrete(repeatX = 4, repeatY = 2) {
  const size = 512
  const rand = mulberry32(2026)
  const albedo = makeCanvas(size, size)
  const rough = makeCanvas(size, size)
  const bump = makeCanvas(size, size)

  const a = albedo.ctx
  const r = rough.ctx
  const b = bump.ctx

  a.fillStyle = '#333438'
  a.fillRect(0, 0, size, size)
  r.fillStyle = 'rgb(212,212,212)'
  r.fillRect(0, 0, size, size)
  b.fillStyle = 'rgb(132,132,132)'
  b.fillRect(0, 0, size, size)

  // Horizontal board grain bands
  const bands = 8
  const bh = size / bands
  for (let i = 0; i < bands; i++) {
    const y = i * bh
    const tone = 44 + Math.floor(rand() * 20)
    const warm = tone + 5 + Math.floor(rand() * 6)
    a.fillStyle = `rgb(${warm},${tone + 2},${tone})`
    a.fillRect(0, y, size, bh - 2)

    a.fillStyle = 'rgba(12,12,14,0.62)'
    a.fillRect(0, y + bh - 2, size, 2)

    b.fillStyle = `rgb(${120 + Math.floor(rand() * 32)},${120 + Math.floor(rand() * 32)},${120 + Math.floor(rand() * 32)})`
    b.fillRect(0, y, size, bh - 2)
    b.fillStyle = 'rgb(42,42,42)'
    b.fillRect(0, y + bh - 2, size, 2)
  }

  // Vertical formwork seam
  a.fillStyle = 'rgba(10,10,12,0.55)'
  a.fillRect(254, 0, 3, size)
  b.fillStyle = 'rgb(36,36,36)'
  b.fillRect(254, 0, 4, size)

  // Subtle aggregate & weathering patches
  paintGrain(a, size, size, rand, 11000, 0.085)
  paintGrain(b, size, size, rand, 9000, 0.11)
  paintGrain(r, size, size, rand, 7000, 0.08)

  // Vertical subtle rainwater streaks
  for (let s = 0; s < 16; s++) {
    const sx = rand() * size
    const sw = 8 + rand() * 24
    const g = a.createLinearGradient(0, 0, 0, size * (0.4 + rand() * 0.5))
    g.addColorStop(0, 'rgba(15,15,18,0.28)')
    g.addColorStop(1, 'rgba(15,15,18,0)')
    a.fillStyle = g
    a.fillRect(sx, 0, sw, size)
  }

  // Recessed tie-rod cone holes
  const ties = [
    [64, 128], [192, 128], [320, 128], [448, 128],
    [64, 384], [192, 384], [320, 384], [448, 384],
  ]
  for (const [tx, ty] of ties) {
    a.fillStyle = '#18181b'
    a.beginPath()
    a.arc(tx, ty, 7, 0, TWO_PI)
    a.fill()
    a.strokeStyle = 'rgba(160,150,140,0.18)'
    a.lineWidth = 1.5
    a.stroke()

    b.fillStyle = 'rgb(20,20,20)'
    b.beginPath()
    b.arc(tx, ty, 7, 0, TWO_PI)
    b.fill()
  }

  return {
    map: finalizeTexture(albedo.canvas, { repeatX, repeatY, srgb: true }),
    roughnessMap: finalizeTexture(rough.canvas, { repeatX, repeatY }),
    bumpMap: finalizeTexture(bump.canvas, { repeatX, repeatY }),
  }
}

/**
 * Razor-sharp glowing neon holographic sign texture with subtle scanlines and frame bezel.
 */
export function makeNeonSignTexture(title, subtitle = '', primaryColor = '#ff5ef2', secondaryColor = '#ffaa44') {
  const w = 1024
  const h = 384
  const { canvas, ctx } = makeCanvas(w, h)

  // Deep obsidian backing plate
  const bg = ctx.createLinearGradient(0, 0, 0, h)
  bg.addColorStop(0, '#09070f')
  bg.addColorStop(0.5, '#120d1d')
  bg.addColorStop(1, '#08060c')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)

  // Ambient bloom halo behind text
  const glow = ctx.createRadialGradient(w / 2, h * 0.45, 20, w / 2, h * 0.45, 440)
  glow.addColorStop(0, primaryColor + '44')
  glow.addColorStop(0.6, secondaryColor + '1c')
  glow.addColorStop(1, 'rgba(0,0,0,0)')
  ctx.fillStyle = glow
  ctx.fillRect(0, 0, w, h)

  // Double neon tube border
  ctx.strokeStyle = primaryColor
  ctx.shadowColor = primaryColor
  ctx.shadowBlur = 24
  ctx.lineWidth = 10
  ctx.strokeRect(20, 20, w - 40, h - 40)

  ctx.strokeStyle = '#ffffff'
  ctx.shadowBlur = 8
  ctx.lineWidth = 2.5
  ctx.strokeRect(20, 20, w - 40, h - 40)

  // Main title (bright neon tube + crisp white core)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const titleY = subtitle ? h * 0.43 : h * 0.51
  let fontSize = 112
  ctx.font = `900 ${fontSize}px Anton, Impact, "Arial Black", sans-serif`
  while (ctx.measureText(title).width > w - 110 && fontSize > 42) {
    fontSize -= 6
    ctx.font = `900 ${fontSize}px Anton, Impact, "Arial Black", sans-serif`
  }

  ctx.shadowColor = primaryColor
  ctx.shadowBlur = 34
  ctx.fillStyle = primaryColor
  ctx.fillText(title, w / 2, titleY)
  ctx.shadowBlur = 12
  ctx.fillStyle = '#fff5ff'
  ctx.fillText(title, w / 2, titleY)

  if (subtitle) {
    ctx.shadowColor = secondaryColor
    ctx.shadowBlur = 18
    ctx.fillStyle = secondaryColor
    let subSize = 36
    ctx.font = `700 ${subSize}px "Barlow Condensed", "Arial Narrow", sans-serif`
    while (ctx.measureText(subtitle).width > w - 120 && subSize > 20) {
      subSize -= 2
      ctx.font = `700 ${subSize}px "Barlow Condensed", "Arial Narrow", sans-serif`
    }
    ctx.fillText(subtitle, w / 2, h * 0.76)
  }

  // Fine holographic scanlines
  ctx.shadowBlur = 0
  ctx.fillStyle = 'rgba(0,0,0,0.16)'
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2)

  return finalizeTexture(canvas, { wrap: false, srgb: true })
}

/**
 * Soft radial sprite texture for volumetric dust motes, sparks, and halos.
 */
export function makeGlowSprite(innerColor = '#ffffff') {
  const size = 128
  const { canvas, ctx } = makeCanvas(size, size)
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2)
  g.addColorStop(0, innerColor)
  g.addColorStop(0.28, 'rgba(255,255,255,0.68)')
  g.addColorStop(0.62, 'rgba(255,255,255,0.16)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, size, size)
  return finalizeTexture(canvas, { wrap: false, srgb: true })
}

import * as T from '../vendor/three.js'

// The signs are drawn once. The bundled Three.js build exports TextureLoader.
const loader = new T.TextureLoader()
function signTexture(canvas) {
  const texture = loader.load(canvas.toDataURL())
  texture.colorSpace = T.SRGBColorSpace
  return texture
}

function makeCanvas(w, h) {
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  return [canvas, canvas.getContext('2d')]
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.roundRect(x, y, w, h, r)
}

function drawScanlines(ctx, w, h, alpha = 0.08) {
  ctx.save()
  ctx.fillStyle = `rgba(255, 255, 255, ${alpha})`
  for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2)
  ctx.restore()
}

function drawJensenPortrait(ctx, cx, cy, r) {
  ctx.save()
  ctx.translate(cx, cy)

  // Glowing emerald halo
  const glow = ctx.createRadialGradient(0, 0, r * 0.2, 0, 0, r)
  glow.addColorStop(0, 'rgba(16, 255, 136, 0.35)')
  glow.addColorStop(1, 'rgba(16, 255, 136, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()

  // Leather jacket shoulders & standing collar
  ctx.fillStyle = '#111622'
  ctx.strokeStyle = '#10ff88'
  ctx.lineWidth = r * 0.055
  ctx.beginPath()
  ctx.moveTo(-r * 0.72, r * 0.85)
  ctx.quadraticCurveTo(-r * 0.68, r * 0.32, -r * 0.24, r * 0.24)
  ctx.lineTo(0, r * 0.44)
  ctx.lineTo(r * 0.24, r * 0.24)
  ctx.quadraticCurveTo(r * 0.68, r * 0.32, r * 0.72, r * 0.85)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Diagonal moto zipper & lapel highlights
  ctx.strokeStyle = '#7bffbe'
  ctx.lineWidth = r * 0.04
  ctx.beginPath()
  ctx.moveTo(-r * 0.14, r * 0.36)
  ctx.lineTo(r * 0.12, r * 0.82)
  ctx.stroke()

  // Mini GPU chip badge on lapel
  ctx.fillStyle = '#10ff88'
  ctx.fillRect(r * 0.22, r * 0.46, r * 0.22, r * 0.16)
  ctx.fillStyle = '#071418'
  ctx.fillRect(r * 0.26, r * 0.5, r * 0.14, r * 0.08)

  // Stylized head & silver swept hair
  ctx.fillStyle = '#f0c4a0'
  ctx.beginPath()
  ctx.ellipse(0, -r * 0.12, r * 0.28, r * 0.34, 0, 0, Math.PI * 2)
  ctx.fill()

  ctx.fillStyle = '#cfd8e8'
  ctx.beginPath()
  ctx.moveTo(-r * 0.3, -r * 0.14)
  ctx.quadraticCurveTo(-r * 0.34, -r * 0.52, 0, -r * 0.54)
  ctx.quadraticCurveTo(r * 0.36, -r * 0.5, r * 0.3, -r * 0.14)
  ctx.quadraticCurveTo(r * 0.14, -r * 0.34, -r * 0.05, -r * 0.3)
  ctx.quadraticCurveTo(-r * 0.2, -r * 0.32, -r * 0.3, -r * 0.14)
  ctx.fill()

  // Minimalist glasses
  ctx.strokeStyle = '#1a253a'
  ctx.lineWidth = r * 0.045
  ctx.strokeRect(-r * 0.22, -r * 0.18, r * 0.18, r * 0.11)
  ctx.strokeRect(r * 0.04, -r * 0.18, r * 0.18, r * 0.11)
  ctx.beginPath()
  ctx.moveTo(-r * 0.04, -r * 0.13)
  ctx.lineTo(r * 0.04, -r * 0.13)
  ctx.stroke()

  ctx.restore()
}

function drawSamPortrait(ctx, cx, cy, r) {
  ctx.save()
  ctx.translate(cx, cy)

  // Warm golden-amber backdrop ring
  const glow = ctx.createRadialGradient(0, 0, r * 0.15, 0, 0, r)
  glow.addColorStop(0, 'rgba(255, 172, 58, 0.38)')
  glow.addColorStop(1, 'rgba(255, 172, 58, 0)')
  ctx.fillStyle = glow
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()

  // Stylized dark crewneck tee
  ctx.fillStyle = '#1c2438'
  ctx.strokeStyle = '#ffac3a'
  ctx.lineWidth = r * 0.05
  ctx.beginPath()
  ctx.moveTo(-r * 0.68, r * 0.85)
  ctx.quadraticCurveTo(-r * 0.62, r * 0.34, -r * 0.2, r * 0.28)
  ctx.quadraticCurveTo(0, r * 0.42, r * 0.2, r * 0.28)
  ctx.quadraticCurveTo(r * 0.62, r * 0.34, r * 0.68, r * 0.85)
  ctx.closePath()
  ctx.fill()
  ctx.stroke()

  // Neck
  ctx.fillStyle = '#ebb996'
  ctx.fillRect(-r * 0.11, r * 0.12, r * 0.22, r * 0.22)

  // Stylized caricature face (clean illustrated vector style)
  ctx.fillStyle = '#f6cba9'
  ctx.beginPath()
  ctx.ellipse(0, -r * 0.1, r * 0.3, r * 0.35, 0, 0, Math.PI * 2)
  ctx.fill()

  // Friendly stylized short wavy hair
  ctx.fillStyle = '#4b3324'
  ctx.beginPath()
  ctx.moveTo(-r * 0.32, -r * 0.1)
  ctx.bezierCurveTo(-r * 0.36, -r * 0.48, -r * 0.12, -r * 0.62, r * 0.08, -r * 0.56)
  ctx.bezierCurveTo(r * 0.28, -r * 0.58, r * 0.38, -r * 0.35, r * 0.31, -r * 0.1)
  ctx.quadraticCurveTo(r * 0.22, -r * 0.3, 0.05 * r, -r * 0.28)
  ctx.quadraticCurveTo(-r * 0.15, -r * 0.35, -r * 0.32, -r * 0.1)
  ctx.fill()

  // Crisp cartoon eyes + subtle grin
  ctx.fillStyle = '#182033'
  ctx.beginPath()
  ctx.arc(-r * 0.11, -r * 0.11, r * 0.042, 0, Math.PI * 2)
  ctx.arc(r * 0.11, -r * 0.11, r * 0.042, 0, Math.PI * 2)
  ctx.fill()

  ctx.strokeStyle = '#9b5842'
  ctx.lineWidth = r * 0.04
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.arc(0, -r * 0.01, r * 0.11, 0.2, Math.PI - 0.2)
  ctx.stroke()

  ctx.restore()
}

function drawClaudeStarburst(ctx, cx, cy, r) {
  ctx.save()
  ctx.translate(cx, cy)

  const rays = 12
  ctx.shadowColor = '#fc76ff'
  ctx.shadowBlur = r * 0.35

  const grad = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 0.88)
  grad.addColorStop(0, '#fff4b8')
  grad.addColorStop(0.4, '#ff7a3d')
  grad.addColorStop(1, '#fc76ff')

  ctx.fillStyle = grad
  for (let i = 0; i < rays; i++) {
    ctx.save()
    ctx.rotate((i * Math.PI * 2) / rays + 0.12)
    const len = i % 2 === 0 ? r * 0.86 : r * 0.62
    const w = i % 2 === 0 ? r * 0.13 : r * 0.09
    roundRect(ctx, -w / 2, -len, w, len * 0.88, w / 2)
    ctx.fill()
    ctx.restore()
  }

  ctx.beginPath()
  ctx.arc(0, 0, r * 0.2, 0, Math.PI * 2)
  ctx.fillStyle = '#fff9e6'
  ctx.fill()

  ctx.restore()
}

function drawCheckeredBadge(ctx, cx, cy, r) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2)
  ctx.clip()

  const cells = 6
  const size = (r * 1.7) / cells
  for (let y = 0; y < cells; y++) {
    for (let x = 0; x < cells; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? '#ffffff' : '#111622'
      ctx.fillRect(-r * 0.85 + x * size, -r * 0.85 + y * size, size + 0.5, size + 0.5)
    }
  }
  ctx.restore()
}

function createBillboardTexture(gate, isFinish) {
  const w = isFinish ? 1280 : 1024
  const h = 360
  const [canvas, ctx] = makeCanvas(w, h)

  const palette = isFinish
    ? { bg1: '#0a1020', bg2: '#18243f', neon: '#ffffff', sub: '#deff40', title: 'CLOSING BELL · NVDA FINISH', tag: 'CROSS THE LINE TO SCORE' }
    : gate.id === 'pose'
      ? { bg1: '#061918', bg2: '#0d2b28', neon: '#10ff88', sub: '#41ddff', title: 'JENSEN · FIREWALL', tag: 'KEYNOTE POSE CHALLENGE' }
      : gate.id === 'ram'
        ? { bg1: '#1a1207', bg2: '#2e1d0b', neon: '#ffac3a', sub: '#ffe08a', title: 'SAMMY · RAM RAID', tag: 'CATCH THE RAM COURIERS' }
        : { bg1: '#1c0826', bg2: '#310d3d', neon: '#fc76ff', sub: '#ff7a3d', title: 'CLAUDE OPUS · LAUNCH VOTE', tag: 'SHIP FAST OR HOLD SAFETY' }

  const bg = ctx.createLinearGradient(0, 0, w, h)
  bg.addColorStop(0, palette.bg1)
  bg.addColorStop(1, palette.bg2)
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, w, h)
  drawScanlines(ctx, w, h, 0.06)

  if (isFinish) {
    const sq = 28
    for (let x = 0; x < w; x += sq) {
      const idx = Math.floor(x / sq)
      ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#111622'
      ctx.fillRect(x, 0, sq, sq)
      ctx.fillStyle = idx % 2 === 1 ? '#ffffff' : '#111622'
      ctx.fillRect(x, h - sq, sq, sq)
    }
  }

  // Outer neon border
  ctx.save()
  ctx.strokeStyle = palette.neon
  ctx.shadowColor = palette.neon
  ctx.shadowBlur = 22
  ctx.lineWidth = 10
  roundRect(ctx, 16, isFinish ? 36 : 16, w - 32, isFinish ? h - 72 : h - 32, 22)
  ctx.stroke()
  ctx.restore()

  // Left icon / portrait
  const iconX = isFinish ? 175 : 180
  const iconY = h / 2
  if (isFinish) drawCheckeredBadge(ctx, iconX, iconY, 108)
  else if (gate.id === 'pose') drawJensenPortrait(ctx, iconX, iconY, 124)
  else if (gate.id === 'ram') drawSamPortrait(ctx, iconX, iconY, 124)
  else drawClaudeStarburst(ctx, iconX, iconY, 118)

  // Title & subtitle
  const textX = isFinish ? 330 : 340
  ctx.save()
  ctx.textBaseline = 'middle'
  ctx.fillStyle = palette.sub
  ctx.font = '800 30px sans-serif'
  ctx.fillText(palette.tag, textX, h * 0.31)

  ctx.shadowColor = palette.neon
  ctx.shadowBlur = 18
  ctx.fillStyle = '#ffffff'
  ctx.font = `900 ${isFinish ? 64 : 58}px sans-serif`
  ctx.fillText(palette.title, textX, h * 0.58)
  ctx.restore()

  return signTexture(canvas)
}

function createEmblemTexture(gate, isFinish) {
  const size = 512
  const [canvas, ctx] = makeCanvas(size, size)

  ctx.fillStyle = '#090e1d'
  ctx.beginPath()
  ctx.arc(256, 256, 248, 0, Math.PI * 2)
  ctx.fill()

  if (isFinish) drawCheckeredBadge(ctx, 256, 256, 210)
  else if (gate.id === 'pose') drawJensenPortrait(ctx, 256, 256, 215)
  else if (gate.id === 'ram') drawSamPortrait(ctx, 256, 256, 215)
  else drawClaudeStarburst(ctx, 256, 256, 210)

  return signTexture(canvas)
}

export function makeGateSign(gate, isFinish = false) {
  const group = new T.Group()
  const isAudit = !isFinish && gate?.id === 'audit'
  const accentHex = isFinish
    ? 0xffffff
    : gate?.id === 'pose'
      ? 0x10ff88
      : gate?.id === 'ram'
        ? 0xffac3a
        : 0xfc76ff

  const boardW = isFinish ? 16 : 8.4
  const boardH = isFinish ? 3.4 : 2.9
  const boardY = 9.6

  // Support struts anchoring billboard to gate top beam (y = 8.0)
  const strutMat = new T.MeshBasicMaterial({ color: 0x141b30 })
  for (const sx of [-boardW * 0.34, boardW * 0.34]) {
    const strut = new T.Mesh(new T.BoxGeometry(0.24, 1.8, 0.24), strutMat)
    strut.position.set(sx, 8.6, 0.2)
    group.add(strut)
  }

  // Holographic billboard container
  const boardGroup = new T.Group()
  boardGroup.position.set(0, boardY, 0.35)
  group.add(boardGroup)

  const back = new T.Mesh(
    new T.BoxGeometry(boardW + 0.26, boardH + 0.26, 0.22),
    new T.MeshBasicMaterial({ color: 0x090e1d }),
  )
  boardGroup.add(back)

  const boardTex = createBillboardTexture(gate, isFinish)
  const boardMat = new T.MeshStandardMaterial({
    map: boardTex,
    emissiveMap: boardTex,
    emissive: new T.Color(0xffffff),
    emissiveIntensity: isAudit ? 1.4 : 1.05,
    roughness: 0.35,
    metalness: 0.1,
  })
  const face = new T.Mesh(new T.PlaneGeometry(boardW, boardH), boardMat)
  face.position.z = 0.13
  boardGroup.add(face)

  // Glowing corner beacons
  const beaconMat = new T.MeshBasicMaterial({ color: accentHex })
  const beacons = []
  for (const bx of [-boardW / 2 - 0.1, boardW / 2 + 0.1]) {
    for (const by of [-boardH / 2 - 0.1, boardH / 2 + 0.1]) {
      const b = new T.Mesh(new T.BoxGeometry(0.24, 0.24, 0.32), beaconMat)
      b.position.set(bx, by, 0.05)
      boardGroup.add(b)
      beacons.push(b)
    }
  }

  // Floating circular/hex emblem above the billboard
  const emblemGroup = new T.Group()
  const emblemY = boardY + boardH / 2 + 1.55
  emblemGroup.position.set(0, emblemY, 0.48)
  group.add(emblemGroup)

  const ringMat = new T.MeshBasicMaterial({ color: accentHex })
  const ring = new T.Mesh(new T.TorusGeometry(1.18, 0.11, 8, isAudit ? 6 : 28), ringMat)
  emblemGroup.add(ring)

  const emblemTex = createEmblemTexture(gate, isFinish)
  const emblemMat = new T.MeshStandardMaterial({
    map: emblemTex,
    emissiveMap: emblemTex,
    emissive: new T.Color(0xffffff),
    emissiveIntensity: isAudit ? 1.5 : 1.1,
    roughness: 0.3,
  })
  const disc = new T.Mesh(new T.CircleGeometry(1.1, 28), emblemMat)
  disc.position.z = 0.04
  emblemGroup.add(disc)

  return {
    group,
    boardGroup,
    boardMat,
    emblemGroup,
    emblemMat,
    ringMat,
    beaconMat,
    beacons,
    boardY,
    emblemY,
    isAudit,
    phase: (gate?.s ?? 0) * 0.015,
  }
}

export function updateGateSigns(signs, time) {
  for (const sign of signs) {
    const hover = Math.sin(time * 2.4 + sign.phase) * 0.14
    sign.emblemGroup.position.y = sign.emblemY + hover
    sign.boardGroup.position.y = sign.boardY + hover * 0.35

    if (sign.isAudit) {
      // Flashing neon pulse for Dario's Claude Opus sign
      const pulse = 0.5 + 0.5 * Math.sin(time * 7.5)
      const flicker = Math.sin(time * 29) > 0.72 ? 0.45 : 0
      const intensity = 0.85 + pulse * 1.15 + flicker
      sign.boardMat.emissiveIntensity = intensity
      sign.emblemMat.emissiveIntensity = intensity * 1.15
      sign.ringMat.color.setHex(pulse > 0.45 ? 0xfc76ff : 0xff7a3d)
      sign.beaconMat.color.setHex(pulse > 0.45 ? 0xff7a3d : 0xfc76ff)
      sign.emblemGroup.scale.setScalar(1 + pulse * 0.07)
    } else {
      const glow = 0.95 + 0.2 * Math.sin(time * 3 + sign.phase)
      sign.boardMat.emissiveIntensity = glow
      sign.emblemMat.emissiveIntensity = glow
    }
  }
}

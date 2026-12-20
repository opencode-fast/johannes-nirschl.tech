import * as T from '../vendor/three.js'
import { WIDTH } from '../game/run.js'

// Board artwork uses metres, with x = 0 on the centreline. Both maps share
// one set of paths so the light stays registered with the copper underneath.
const tileLength = 32
const resolution = 48

function layer(color) {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * resolution
  canvas.height = tileLength * resolution
  const ctx = canvas.getContext('2d')
  ctx.scale(resolution, resolution)
  ctx.fillStyle = color
  ctx.fillRect(0, 0, WIDTH, tileLength)
  ctx.translate(WIDTH / 2, 0)
  ctx.lineJoin = 'round'
  return ctx
}

function chip(ctx, x, y, size) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(size, size)
  ctx.fillStyle = '#04101a'
  ctx.fillRect(-0.56, -0.56, 1.12, 1.12)
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 12; i++) {
      const pin = i * 0.075 - 0.435
      ctx.fillStyle = '#b59a69'
      ctx.fillRect(pin, 0.48, 0.045, 0.16)
      ctx.fillStyle = '#ebd6a5'
      ctx.fillRect(pin, 0.54, 0.045, 0.035)
    }
    ctx.rotate(Math.PI / 2)
  }
  ctx.fillStyle = '#354850'
  ctx.fillRect(-0.5, -0.5, 1, 1)
  ctx.fillStyle = '#0c1626'
  ctx.fillRect(-0.48, -0.46, 0.96, 0.94)
  ctx.strokeStyle = '#476172'
  ctx.lineWidth = 0.012
  ctx.strokeRect(-0.38, -0.36, 0.76, 0.72)
  ctx.fillStyle = '#7b959e'
  ctx.fillRect(-0.31, -0.29, 0.07, 0.07)
  for (let i = 0; i < 3; i++) ctx.fillRect(-0.2, 0.065 * i, 0.4 - i * 0.07, 0.023)
  ctx.restore()
}

function drawBoard() {
  const board = layer('#0c3034')
  const glow = layer('#000000')
  const live = new Path2D()
  function trace(path, powered = false) {
    const line = new Path2D(path)
    board.lineWidth = 0.14
    board.strokeStyle = '#062128'
    board.stroke(line)
    board.lineWidth = 0.075
    board.strokeStyle = powered ? '#3dafa7' : '#327073'
    board.stroke(line)
    if (powered) live.addPath(line, board.getTransform())
  }
  function via(x, y, powered = false) {
    board.beginPath()
    board.arc(x, y, 0.16, 0, 2 * Math.PI)
    board.fillStyle = '#05121e'
    board.fill()
    board.lineWidth = 0.065
    board.strokeStyle = '#cca368'
    board.stroke()
    if (powered) {
      const ring = new Path2D()
      ring.arc(x, y, 0.16, 0, 2 * Math.PI)
      live.addPath(ring, board.getTransform())
    }
  }

  for (const side of [-1, 1]) {
    board.save()
    board.scale(side, 1)
    for (let row = 0; row < 2; row++) {
      board.save()
      board.translate(0, row * 16)
      // Route the inner bundles around pairs of plated through-holes.
      for (let i = 0; i < 6; i++) {
        const x = 1.65 + 0.29 * i
        const y = 2.8 - 0.13 * i + row * 0.5
        trace(`M${x} -0.1 V${y} l1 1 v4.4 l-1.6 1.6 v3.4 l.6 .6 V16.1`, i === (side < 0 ? 1 : 4))
      }
      trace('M0.48 -0.1V5.8l1.18 1.18v1.12', true)
      via(1.66, 8.1, true)
      trace('M0.48 16.1 V10.1 l.73 -.73', true)
      via(1.21, 9.37, true)
      trace('M3.9 -0.1 V1.6', true)
      via(3.9, 1.6, true)
      trace('M3.9 16.1V13l-.72-.72v-1.45l.72-.72', true)
      via(3.9, 10.11, true)

      // Inlaid lane guides, with connector pads where each strip ends.
      for (const y of [0, 8]) {
        board.fillStyle = '#061923'
        board.fillRect(4.44, y, 0.46, 8)
        board.fillStyle = '#a0d4da'
        board.fillRect(4.59, y + 0.8, 0.16, 5)
        for (let i = 0; i < 5; i++) board.fillRect(4.5, y + 6.1 + i * 0.3, 0.34, 0.11)
      }

      // Wider buses fan out into the processors on the shoulders.
      for (let i = 0; i < 5; i++) {
        const x = 5.35 + i * 0.32
        trace(`M${x} -0.1 v2.1 l1.9 1.9 V5.4`, i === 1)
        trace(`M${x} 16.1 v-3 l1.9 -1.9 V8.6`, i === 1)
        trace(`M9.6 ${6.2 + i * 0.4} h1.2 l1.8 1.8 h1.2`, i === 2)
        via(13.8, 8 + i * 0.4, i === 2)
      }
      chip(board, 7.9, 7, 3.2)
      // Banks of small surface-mount components flank the processor pins.
      for (let i = 0; i < 6; i++) {
        const y = 5.65 + i * 0.5
        board.fillStyle = '#bfa677'
        board.fillRect(5.1, y, 0.6, 0.23)
        board.fillStyle = '#09141c'
        board.fillRect(5.22, y - 0.03, 0.36, 0.29)
      }
      for (let i = 0; i < 4; i++) {
        const x = 10.4 + i * 0.36
        trace(`M${x} -0.1 v2.2 l1.4 1.4 v2`, i === 0)
        via(x + 1.4, 5.5, i === 0)
        trace(`M${x} 16.1 v-1.9 l-1.5 -1.5 v-1.6`, i === 0)
        via(x - 1.5, 11.1, i === 0)
      }
      chip(board, 12.8, 12.3, 1.8)
      board.restore()
    }
    board.restore()
  }

  // Bake a soft halo once, keeping the glowing lines independent of shadows.
  glow.resetTransform()
  glow.shadowColor = '#00ffe5'
  glow.strokeStyle = '#55fff5'
  for (const radius of [22, 10, 4]) {
    glow.shadowBlur = radius
    glow.lineWidth = 0.09 * resolution
    glow.stroke(live)
  }
  return [board.canvas, glow.canvas]
}

// Only modulate the emissive ink. The board keeps its physical shading,
// fog and contact shadows, with no extra mesh or per-frame texture upload.
function addSignals(material) {
  const phase = { value: 0 }
  material.onBeforeCompile = (shader) => {
    shader.uniforms.signalPhase = phase
    shader.fragmentShader =
      'uniform float signalPhase;\n' +
      shader.fragmentShader.replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
       float lane = step(0.5, vEmissiveMapUv.x) * 0.24
                  + step(0.155, abs(vEmissiveMapUv.x - 0.5)) * 0.48;
       float pulse = abs(fract(vEmissiveMapUv.y - signalPhase + lane) - 0.5);
       totalEmissiveRadiance *= 0.85 + 3.8 * (1.0 - smoothstep(0.0, 0.12, pulse));`,
      )
  }
  return phase
}

export async function makeMotherboard(surface) {
  const loader = new T.TextureLoader()
  const [map, emissiveMap] = await Promise.all(
    drawBoard().map(async (canvas) => {
      const texture = await loader.loadAsync(canvas.toDataURL())
      texture.wrapT = T.RepeatWrapping
      texture.repeat.y = surface.scale.z / tileLength
      texture.anisotropy = 4
      texture.colorSpace = T.SRGBColorSpace
      return texture
    }),
  )
  surface.material = new T.MeshStandardMaterial({
    map,
    emissiveMap,
    emissive: 0xffffff,
    emissiveIntensity: 0.94,
    roughness: 0.53,
    metalness: 0.35,
    envMapIntensity: 0.6,
    bumpMap: map,
    bumpScale: 0.045,
  })
  surface.receiveShadow = true
  const phase = addSignals(surface.material)
  let signal = 0
  return (s, green, dt, crash) => {
    // Let current run 12 m/s ahead of the rider at either stock speed.
    signal = (signal + 12 * dt) % tileLength
    map.offset.y = emissiveMap.offset.y = (s % tileLength) / tileLength
    phase.value = map.offset.y + signal / tileLength
    surface.material.color.set(crash ? 0xff6a69 : green ? 0x9dffcf : 0xbadaff)
    surface.material.emissive.set(crash ? 0xff222f : green ? 0x8dffbe : 0x91f6ff)
    surface.material.emissiveIntensity = crash ? 4 : 0.94
  }
}

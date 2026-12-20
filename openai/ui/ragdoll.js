// Minimal, high-contrast animated figure briefing shown once before driving starts.
// Auto-advances with zero mouse clicks (Space / Enter / tap skips immediately).

const CSS_ID = 'ragdoll-tutorial-css'

function ensureStyles() {
  if (document.getElementById(CSS_ID)) return
  const style = document.createElement('style')
  style.id = CSS_ID
  style.textContent = `
    .ragdoll-overlay {
      position: fixed;
      inset: 0;
      z-index: 880;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 24px;
      padding: 24px;
      background: rgba(7, 10, 18, 0.94);
      backdrop-filter: blur(14px);
      color: #f4f7fb;
      font-family: 'Barlow', system-ui, sans-serif;
    }
    .ragdoll-head {
      text-align: center;
    }
    .ragdoll-head h2 {
      margin: 0;
      font-family: 'Anton', Impact, sans-serif;
      font-weight: 400;
      font-size: clamp(28px, 4vw, 44px);
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: #f8fbff;
    }
    .ragdoll-grid {
      display: grid;
      grid-template-columns: repeat(4, minmax(150px, 216px));
      gap: 16px;
      width: min(920px, 94vw);
    }
    @media (max-width: 780px) {
      .ragdoll-grid {
        grid-template-columns: repeat(2, 1fr);
        max-width: 440px;
      }
    }
    .ragdoll-card {
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 18px 14px 16px;
      border-radius: 18px;
      background: rgba(15, 21, 34, 0.92);
      border: 1px solid rgba(255, 255, 255, 0.12);
      box-shadow: 0 12px 32px rgba(0, 0, 0, 0.42);
    }
    .ragdoll-card canvas {
      position: static;
      inset: auto;
      width: 100%;
      height: auto;
      aspect-ratio: 188 / 196;
      display: block;
      pointer-events: none;
    }
    .ragdoll-card strong {
      margin-top: 10px;
      font-family: 'Condensed', sans-serif;
      font-weight: 800;
      font-size: 17px;
      letter-spacing: 0.1em;
      text-transform: uppercase;
      color: var(--rg-color, #42ffad);
    }
    .ragdoll-card span {
      margin-top: 3px;
      font-size: 13px;
      font-weight: 500;
      color: rgba(230, 238, 248, 0.72);
      text-align: center;
    }
    .ragdoll-footer {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 10px;
      width: min(360px, 84vw);
    }
    .ragdoll-bar {
      width: 100%;
      height: 5px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      overflow: hidden;
    }
    .ragdoll-fill {
      height: 100%;
      width: 100%;
      transform-origin: left center;
      border-radius: 999px;
      background: #42ffad;
    }
    .ragdoll-status {
      font-family: 'Condensed', sans-serif;
      font-weight: 700;
      font-size: 13px;
      letter-spacing: 0.14em;
      text-transform: uppercase;
      color: rgba(230, 238, 248, 0.65);
    }
  `
  document.head.appendChild(style)
}

const lerp = (a, b, t) => a + (b - a) * t
const ease = (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2)

function seg(ctx, p1, p2, width, color) {
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(p1[0], p1[1])
  ctx.lineTo(p2[0], p2[1])
  ctx.stroke()
}

function dot(ctx, p, r, color) {
  ctx.fillStyle = color
  ctx.beginPath()
  ctx.arc(p[0], p[1], r, 0, Math.PI * 2)
  ctx.fill()
}

function shadow(ctx, x, y, rx = 24, alpha = 0.28) {
  ctx.fillStyle = `rgba(0,0,0,${alpha})`
  ctx.beginPath()
  ctx.ellipse(x, y, rx, 4.5, 0, 0, Math.PI * 2)
  ctx.fill()
}

function groundLine(ctx, w, y) {
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.beginPath()
  ctx.moveTo(22, y)
  ctx.lineTo(w - 22, y)
  ctx.stroke()
}

function badge(ctx, text, cx, y, color) {
  ctx.save()
  ctx.font = '800 11px "Condensed", system-ui, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  const tw = ctx.measureText(text).width
  const pw = tw + 16
  ctx.fillStyle = 'rgba(7, 10, 18, 0.9)'
  ctx.strokeStyle = color
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.roundRect(cx - pw / 2, y - 10, pw, 20, 10)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fillText(text, cx, y + 0.5)
  ctx.restore()
}

// Draws a super clean pictogram figure using explicit (x, y) joint coordinates — zero spaghetti arms!
function figure(ctx, j, color = '#eef4ff', handColor = '#deff40') {
  const w = 11
  const limb = 9
  // Legs first
  seg(ctx, j.hip, j.lk, limb, color)
  seg(ctx, j.lk, j.lf, limb, color)
  seg(ctx, j.hip, j.rk, limb, color)
  seg(ctx, j.rk, j.rf, limb, color)
  // Torso (bold capsule)
  seg(ctx, j.hip, j.sh, 18, color)
  // Arms
  seg(ctx, j.lsh, j.lh, limb, color)
  seg(ctx, j.rsh, j.rh, limb, color)
  // Head
  dot(ctx, j.head, 12.5, color)
  // Glowing hand dots
  dot(ctx, j.lh, 5.5, handColor)
  dot(ctx, j.rh, 5.5, handColor)
}

function frontPose(cx, groundY, opts = {}) {
  const {
    shift = 0, // hand shift left/right (-1..+1)
    headY = groundY - 122,
    shY = groundY - 96,
    hipY = groundY - 56,
    lh = [cx - 34, groundY - 70],
    rh = [cx + 34, groundY - 70],
    lk = [cx - 11, groundY - 28],
    lf = [cx - 12, groundY - 4],
    rk = [cx + 11, groundY - 28],
    rf = [cx + 12, groundY - 4],
  } = opts
  const leanX = shift * 7
  return {
    head: [cx + leanX, headY],
    sh: [cx + leanX * 0.7, shY],
    hip: [cx, hipY],
    lsh: [cx + leanX * 0.7 - 11, shY + 2],
    rsh: [cx + leanX * 0.7 + 11, shY + 2],
    lh,
    rh,
    lk,
    lf,
    rk,
    rf,
  }
}

function lerpPose(a, b, t) {
  const out = {}
  for (const k of Object.keys(a)) {
    out[k] = [lerp(a[k][0], b[k][0], t), lerp(a[k][1], b[k][1], t)]
  }
  return out
}

const WALL_KEYFRAMES = [
  {
    label: 'T-POSE',
    pose: (cx, g) =>
      frontPose(cx, g, {
        lh: [cx - 56, g - 94],
        rh: [cx + 56, g - 94],
      }),
  },
  {
    label: 'VICTORY Y',
    pose: (cx, g) =>
      frontPose(cx, g, {
        lh: [cx - 42, g - 134],
        rh: [cx + 42, g - 134],
      }),
  },
  {
    label: 'FLAMINGO',
    pose: (cx, g) =>
      frontPose(cx, g, {
        lh: [cx - 50, g - 92],
        rh: [cx + 38, g - 134],
        lk: [cx - 28, g - 48],
        lf: [cx - 16, g - 26],
      }),
  },
]

const PANELS = [
  {
    title: 'Steer',
    hint: 'Move hands left / right',
    color: '#64e8ff',
    draw(ctx, w, h, t) {
      const cx = w * 0.5
      const g = h - 38
      const s = Math.sin(t * 2.1)
      const off = s * 28
      groundLine(ctx, w, g)
      shadow(ctx, cx, g + 1, 20)
      // Clean steering bar + chevron direction cue
      const hy = g - 76
      const barL = cx + off - 22
      const barR = cx + off + 22
      ctx.strokeStyle = 'rgba(222,255,64,0.45)'
      ctx.lineWidth = 3
      ctx.beginPath()
      ctx.moveTo(barL, hy)
      ctx.lineTo(barR, hy)
      ctx.stroke()

      // Left / right chevron arrow indicating active steer
      const dir = s >= 0 ? 1 : -1
      const ax = cx + dir * 56
      ctx.strokeStyle = '#64e8ff'
      ctx.lineWidth = 3
      ctx.lineCap = 'round'
      ctx.lineJoin = 'round'
      ctx.beginPath()
      ctx.moveTo(ax - dir * 7, hy - 8)
      ctx.lineTo(ax, hy)
      ctx.lineTo(ax - dir * 7, hy + 8)
      ctx.stroke()

      figure(
        ctx,
        frontPose(cx, g, {
          shift: s * 0.55,
          lh: [barL, hy],
          rh: [barR, hy],
        }),
      )

      // Tiny clean red car sliding smoothly underneath
      const carX = cx + off * 0.9
      ctx.fillStyle = '#ff3628'
      ctx.beginPath()
      ctx.roundRect(carX - 18, h - 24, 36, 11, 5)
      ctx.fill()
      dot(ctx, [carX - 10, h - 12], 4, '#111622')
      dot(ctx, [carX + 10, h - 12], 4, '#111622')
    },
  },
  {
    title: 'Wall Pose',
    hint: 'Copy the neon shape',
    color: '#42ffad',
    draw(ctx, w, h, t) {
      const cx = w * 0.5
      const g = h - 32
      const cycle = t / 1.5
      const idx = Math.floor(cycle) % WALL_KEYFRAMES.length
      const next = (idx + 1) % WALL_KEYFRAMES.length
      const frac = cycle % 1
      const morph = frac > 0.72 ? ease((frac - 0.72) / 0.28) : 0

      // Clean rounded wall frame
      ctx.strokeStyle = 'rgba(66,255,173,0.45)'
      ctx.lineWidth = 2.5
      ctx.beginPath()
      ctx.roundRect(18, 28, w - 36, g - 26, 12)
      ctx.stroke()

      groundLine(ctx, w, g)
      shadow(ctx, cx, g + 1, 20)
      const p = lerpPose(WALL_KEYFRAMES[idx].pose(cx, g), WALL_KEYFRAMES[next].pose(cx, g), morph)
      figure(ctx, p, '#e6fff5', '#42ffad')
      badge(ctx, WALL_KEYFRAMES[morph > 0.5 ? next : idx].label, cx, 18, '#42ffad')
    },
  },
  {
    title: 'Run & Dash',
    hint: 'Sprint · Raise hands to dash',
    color: '#ffaa3a',
    draw(ctx, w, h, t) {
      const cx = w * 0.5
      const g = h - 32
      groundLine(ctx, w, g)

      const loop = t % 2.8
      const isDash = loop > 2.05
      const phase = t * 10
      const a = Math.sin(phase)
      const b = -a
      const bounce = isDash ? -6 : -Math.abs(a) * 6

      shadow(ctx, cx, g + 1, isDash ? 18 : 22)

      if (isDash) {
        // Clear clean "CLAP UP" motion pose
        badge(ctx, '↑ CLAP DASH', cx, 18, '#ffaa3a')
        figure(
          ctx,
          frontPose(cx, g + bounce, {
            lh: [cx - 10, g - 134 + bounce],
            rh: [cx + 10, g - 134 + bounce],
            lk: [cx - 13, g - 32 + bounce],
            lf: [cx - 14, g - 8 + bounce],
            rk: [cx + 13, g - 32 + bounce],
            rf: [cx + 14, g - 8 + bounce],
          }),
          '#fff3e2',
          '#ffdd57',
        )
        return
      }

      // Crisp side-profile runner on the ground line — always bends knees backward naturally!
      const hip = [cx - 4, g - 54 + bounce]
      const sh = [cx + 10, g - 92 + bounce]
      const head = [cx + 15, g - 114 + bounce]

      const leg = (ang) => {
        const knee = [hip[0] + Math.sin(ang) * 28, hip[1] + Math.cos(ang) * 28]
        const bend = ang > 0 ? -0.45 : -1.05
        const foot = [knee[0] + Math.sin(ang + bend) * 26, Math.min(g - 3, knee[1] + Math.cos(ang + bend) * 26)]
        return [knee, foot]
      }
      const arm = (ang) => {
        const elbow = [sh[0] + Math.sin(ang) * 21, sh[1] + Math.cos(ang) * 21]
        const hand = [elbow[0] + Math.sin(ang + 1.15) * 19, elbow[1] + Math.cos(ang + 1.15) * 19]
        return [elbow, hand]
      }

      const [bk, bf] = leg(b * 0.65)
      const [fk, ff] = leg(a * 0.65)
      const [ba, bh] = arm(a * 0.65)
      const [fa, fh] = arm(b * 0.65)

      // Back limbs (dimmer for crystal-clear depth!)
      seg(ctx, hip, bk, 9, '#a68c6d')
      seg(ctx, bk, bf, 9, '#a68c6d')
      seg(ctx, sh, ba, 8, '#a68c6d')
      seg(ctx, ba, bh, 8, '#a68c6d')
      // Body & front limbs
      seg(ctx, hip, fk, 9, '#fff3e2')
      seg(ctx, fk, ff, 9, '#fff3e2')
      seg(ctx, hip, sh, 17, '#fff3e2')
      seg(ctx, sh, fa, 8.5, '#fff3e2')
      seg(ctx, fa, fh, 8.5, '#fff3e2')
      dot(ctx, head, 12, '#fff3e2')
      dot(ctx, fh, 5, '#ffaa3a')
      dot(ctx, bh, 4.5, '#ffaa3a')

      badge(ctx, 'RUN IN PLACE', cx, 18, '#ffaa3a')
    },
  },
  {
    title: 'Shield / Ship',
    hint: 'Side to pick · Up to fire',
    color: '#ffa782',
    draw(ctx, w, h, t) {
      const cx = w * 0.5
      const g = h - 32
      groundLine(ctx, w, g)
      shadow(ctx, cx, g + 1, 20)

      const loop = t % 3.2
      const side = Math.floor(t / 3.2) % 2 === 0 ? -1 : 1
      const raising = loop > 1.85
      const label = raising ? '↑ PULSE' : side < 0 ? '← SHIELD' : 'SHIP →'
      const labelCol = raising ? '#ffdd57' : side < 0 ? '#ffa782' : '#42ffad'

      // Two clean neon pads
      for (const s of [-1, 1]) {
        const active = !raising && s === side
        const px = cx + s * 44
        const py = g - 2
        ctx.strokeStyle = s < 0 ? '#ffa782' : '#42ffad'
        ctx.globalAlpha = active ? 1 : 0.28
        ctx.lineWidth = active ? 4 : 2
        ctx.beginPath()
        ctx.ellipse(px, py, 20, 6, 0, 0, Math.PI * 2)
        ctx.stroke()
        ctx.globalAlpha = 1
      }

      const tx = cx + side * 28
      const hy = raising ? g - 134 : g - 72
      const lx = raising ? cx - 26 : tx - 14
      const rx = raising ? cx + 26 : tx + 14

      figure(
        ctx,
        frontPose(cx, g, {
          shift: raising ? 0 : side * 0.45,
          lh: [lx, hy],
          rh: [rx, hy],
        }),
        '#ffece4',
        labelCol,
      )
      badge(ctx, label, cx, 18, labelCol)
    },
  },
]

export function playRagdollTutorial({ onDone, duration = 6.5 } = {}) {
  ensureStyles()
  const root = document.createElement('div')
  root.className = 'ragdoll-overlay'
  root.innerHTML = `
    <div class="ragdoll-head">
      <h2>How To Play</h2>
    </div>
    <div class="ragdoll-grid">
      ${PANELS.map(
        (p) => `
        <div class="ragdoll-card" style="--rg-color:${p.color}">
          <canvas></canvas>
          <strong>${p.title}</strong>
          <span>${p.hint}</span>
        </div>`,
      ).join('')}
    </div>
    <div class="ragdoll-footer">
      <div class="ragdoll-bar"><div class="ragdoll-fill"></div></div>
      <div class="ragdoll-status">Starting automatically…</div>
    </div>
  `
  document.body.appendChild(root)

  const canvases = [...root.querySelectorAll('canvas')]
  const ctxs = canvases.map((c) => c.getContext('2d'))
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const W = 188
  const H = 196
  for (let i = 0; i < canvases.length; i++) {
    canvases[i].width = W * dpr
    canvases[i].height = H * dpr
    ctxs[i].scale(dpr, dpr)
  }

  const fill = root.querySelector('.ragdoll-fill')
  const status = root.querySelector('.ragdoll-status')

  let raf = 0
  let closed = false
  const startMs = performance.now()

  function finish() {
    if (closed) return
    closed = true
    cancelAnimationFrame(raf)
    window.removeEventListener('keydown', onKey)
    root.remove()
    onDone?.()
  }

  function onKey(e) {
    if (e.key === ' ' || e.key === 'Enter' || e.key === 'Escape') {
      e.preventDefault()
      finish()
    }
  }

  root.addEventListener('click', finish)
  window.addEventListener('keydown', onKey)

  function loop(nowMs) {
    if (closed) return
    const elapsed = (nowMs - startMs) / 1000
    const left = Math.max(0, duration - elapsed)
    fill.style.transform = `scaleX(${Math.max(0, left / duration)})`
    status.textContent = `Starting in ${Math.ceil(left)}s · Space or tap to skip`

    for (let i = 0; i < PANELS.length; i++) {
      const ctx = ctxs[i]
      ctx.clearRect(0, 0, W, H)
      PANELS[i].draw(ctx, W, H, elapsed)
    }

    if (elapsed >= duration) {
      finish()
      return
    }
    raf = requestAnimationFrame(loop)
  }

  raf = requestAnimationFrame(loop)
  return {
    skip: finish,
    dispose() {
      if (closed) return
      closed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('keydown', onKey)
      root.remove()
    },
  }
}

function runner(ctx, x, y, color, phase, hasRam) {
  ctx.save()
  ctx.translate(x, y - Math.abs(Math.sin(phase)) * 4)
  ctx.strokeStyle = '#191932'
  ctx.lineWidth = 8
  ctx.lineCap = 'round'
  ctx.beginPath()
  for (const s of [-1, 1]) {
    ctx.moveTo(0, -15)
    ctx.lineTo(12 * s * Math.sin(phase), 0)
    ctx.moveTo(0, -29)
    ctx.lineTo(-14 * s * Math.sin(phase), -14)
  }
  ctx.stroke()
  ctx.fillStyle = color
  ctx.fillRect(-8, -37, 17, 25)
  ctx.fillStyle = '#f9b37e'
  ctx.beginPath()
  ctx.arc(4, -46, 10, 0, 2 * Math.PI)
  ctx.fill()
  ctx.fillStyle = color
  ctx.fillRect(-7, -57, 24, 7)
  if (hasRam) {
    ctx.fillStyle = '#088967'
    ctx.fillRect(4, -28, 31, 14)
    ctx.fillStyle = '#101735'
    for (let i = 8; i < 33; i += 6) ctx.fillRect(i, -25, 4, 7)
    ctx.fillStyle = '#ffda65'
    ctx.fillRect(4, -16, 31, 2)
  }
  ctx.restore()
}
export function ram() {
  return {
    id: 'ram',
    title: 'RAM raid',
    host: 'Sammy’s compute club',
    choices: ['←  Left', 'Right  →'],
    hint: 'Run in place or alternate left and right. Catch all four couriers.',
    prompt: 'Recover the missing memory',
    steps: 0,
    last: null,
    lastTime: -1,
    elapsed: 0,
    cadence: 0,
    limit: 16,
    get score() {
      return Math.floor(this.steps / 4) + ' / 4 sticks  ·  ' + this.cadence.toFixed(1) + ' steps/s'
    },
    input(i) {
      if (this.last === i) return
      const gap = this.elapsed - this.lastTime
      this.last = i
      if (this.steps) this.cadence = Math.min(9, 1 / Math.max(0.1, gap))
      this.lastTime = this.elapsed
      this.steps++
      if (this.steps === 16) return { ok: true, reason: 'All 64 GB recovered.' }
    },
    sense(frame, dt) {
      this.elapsed += dt
      if (this.elapsed - this.lastTime > 1) this.cadence = 0
      if (frame.step !== null && this.elapsed - this.lastTime > 0.1) return this.input(frame.step)
    },
    advance() {
      return this.correct === 1
    },
    draw(ctx, t) {
      ctx.fillStyle = '#99cdde'
      ctx.fillRect(0, 0, 600, 228)
      ctx.fillStyle = '#5778a1'
      for (let i = 0; i < 19; i++) {
        const h = 60 + 30 * Math.sin(i * 12.23)
        ctx.fillRect(i * 41 - ((t * 32) % 41), 100 - h, 38, h + 18)
      }
      ctx.fillStyle = '#545578'
      ctx.fillRect(0, 99, 600, 130)
      ctx.fillStyle = '#faeeaa'
      for (let i = 0; i < 16; i++) ctx.fillRect(i * 53 - ((t * 116) % 53), 177, 28, 4)
      for (let j = 0; j < 4; j++) {
        const ahead = (j + 1) * 4 - this.steps
        if (ahead > 0)
          runner(
            ctx,
            49 + ahead * 31,
            140 + (j % 2) * 18,
            ['#ff7389', '#744ee6', '#faf185', '#5df4ce'][j],
            j + t * 12,
            true,
          )
      }
      runner(ctx, 47, 158, '#fa482a', t * (5 + this.cadence * 4), false)
      for (let i = 0; i < 16; i++) {
        ctx.fillStyle = i < this.steps ? '#deff40' : '#202943'
        ctx.fillRect(12 + i * 36, 199, i % 4 === 3 ? 25 : 32, 13)
      }
    },
  }
}

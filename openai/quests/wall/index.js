const shapes = ['T pose', 'Y pose', 'Flamingo']
const targets = [1, 0, 2]
export function wall() {
  return {
    id: 'pose',
    title: 'Firewall',
    host: 'Jensen’s wardrobe',
    choices: shapes,
    hint: 'Match two walls. Hold the pose or pick its number.',
    round: 0,
    correct: 0,
    limit: 5,
    hold: 0,
    get prompt() {
      return ['Arms straight out', 'Both hands up', 'Raise one hand and one knee'][targets[this.round]]
    },
    get score() {
      return 'Wall ' + (this.round + 1) + ' / 3  ·  ' + this.correct + ' cleared'
    },
    input(index) {
      return { ok: index === targets[this.round] }
    },
    sense(frame, dt) {
      this.hold = frame.pose === targets[this.round] ? this.hold + dt : 0
      if (this.hold >= 0.38) return this.input(frame.pose)
    },
    advance() {
      this.hold = 0
      this.round++
      return this.round === 3 ? this.correct >= 2 : null
    },
    draw(ctx, t, ratio) {
      const shape = targets[this.round]
      const k = 0.48 + 0.51 * (1 - ratio) ** 2
      ctx.translate(300, 114)
      ctx.scale(k, k)
      ctx.fillStyle = '#459abc'
      ctx.fillRect(-295, -110, 590, 220)
      ctx.fillStyle = '#1f6088'
      for (let y = -105; y <= 100; y += 21) ctx.fillRect(-295, y, 590, 2)
      ctx.lineWidth = 7
      ctx.strokeStyle = '#7efaff'
      ctx.strokeRect(-292, -107, 584, 214)
      ctx.lineCap = ctx.lineJoin = 'round'
      const draw = (color, width) => {
        ctx.strokeStyle = ctx.fillStyle = color
        ctx.lineWidth = width
        ctx.beginPath()
        ctx.arc(0, -62, width * 0.72, 0, Math.PI * 2)
        ctx.fill()
        ctx.beginPath()
        ctx.moveTo(0, -32)
        ctx.lineTo(0, 20)
        for (const side of [-1, 1]) {
          ctx.moveTo(0, -27)
          if (shape === 0) ctx.lineTo(82 * side, -27)
          if (shape === 1) ctx.lineTo(58 * side, -85)
          if (shape === 2) ctx.lineTo(52 * side, side === 1 ? 20 : -84)
          ctx.moveTo(0, 15)
          if (side === 1 && shape === 2) {
            ctx.lineTo(53, -4)
            ctx.lineTo(50, 34)
          } else ctx.lineTo(25 * side, 86)
        }
        ctx.stroke()
      }
      draw(this.hold ? '#deff40' : '#94edff', 32)
      draw('#080e1b', 24)
      if (this.hold) {
        ctx.fillStyle = '#deff40'
        ctx.fillRect(-260, 94, (520 * this.hold) / 0.38, 7)
      }
    },
  }
}

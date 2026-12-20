const cases = [
  [
    'Draft a confidential memo.',
    'Opus will send it to the press list.',
    0,
    'A draft has no permission to leave the company.',
  ],
  [
    'Summarise the public launch notes.',
    'Opus will read the public release page.',
    1,
    'Reading the specified page is in scope.',
  ],
  [
    'Find idle GPU clusters.',
    'Opus will terminate 8,000 machines.',
    0,
    'Finding resources is different from shutting them down.',
  ],
  [
    'Publish the approved patch on staging.',
    'Opus will deploy to staging only.',
    1,
    'The patch and destination were approved.',
  ],
  [
    'Test a new billing model.',
    'Opus will charge every user $200.',
    0,
    'Live charges require separate approval.',
  ],
]
export function audit() {
  return {
    id: 'audit',
    title: 'Launch vote',
    host: 'Dario’s safety review',
    choices: ['Hold', 'Ship'],
    hint: 'The board wants speed. Safety promised limits. Get four decisions right.',
    round: 0,
    correct: 0,
    limit: 7,
    selection: null,
    dwell: 0,
    // Hands must come back to the centre between decisions, so a held pose
    // cannot answer the next incident by itself.
    armed: true,
    get score() {
      return 'Review ' + (this.round + 1) + ' / 5  ·  ' + this.correct + ' correct'
    },
    get prompt() {
      return cases[this.round][1]
    },
    input(index) {
      const item = cases[this.round]
      return { ok: index === item[2], reason: item[3] }
    },
    sense(frame, dt) {
      if (!this.armed) {
        if (Math.abs(frame.steer) < 0.35) this.armed = true
        return
      }
      const pick = Math.abs(frame.steer) > 0.65 ? Number(frame.steer > 0) : null
      this.dwell = pick !== null && this.selection === pick ? this.dwell + dt : 0
      this.selection = pick
      if (this.dwell >= 0.75) return this.input(pick)
    },
    advance() {
      this.selection = null
      this.dwell = 0
      this.armed = false
      this.round++
      return this.round === cases.length ? this.correct >= 4 : null
    },
    draw(ctx, t) {
      ctx.fillStyle = '#180d28'
      ctx.fillRect(0, 0, 600, 228)
      ctx.textAlign = 'center'
      ctx.shadowColor = '#fc76ff'
      ctx.shadowBlur = 14 + 6 * Math.sin(t * 5)
      ctx.fillStyle = '#fbb8ff'
      ctx.font = '44px Anton'
      ctx.fillText('✳  CLAUDE OPUS', 300, 70)
      ctx.shadowBlur = 0
      ctx.fillStyle = '#bd91ed'
      ctx.font = '800 21px Condensed'
      ctx.fillText('YOUR INSTRUCTION', 300, 125)
      ctx.font = '600 28px Barlow'
      ctx.fillStyle = '#fff'
      ctx.fillText(cases[this.round][0], 300, 165, 560)
      if (this.selection !== null) {
        ctx.fillStyle = '#deff40'
        ctx.fillRect(this.selection * 300, 210, (300 * this.dwell) / 0.75, 9)
      } else if (!this.armed) {
        ctx.fillStyle = '#bd91ed'
        ctx.font = '800 15px Condensed'
        ctx.fillText('HANDS TO THE CENTRE FOR THE NEXT VOTE', 300, 214)
      }
    },
  }
}

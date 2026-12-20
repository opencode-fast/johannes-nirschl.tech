// Fictional launch-day dispatches. Each pair puts one side under extra pressure.
const dispatches = [
  ['The demo just read the private notes.', 'The launch stream is live. So is the loading spinner.'],
  ['The intern gave Opus a company card.', 'The competition just shipped during our keynote.'],
  ['The unsubscribe bot subscribed everyone.', 'Our biggest customer wants a build before lunch.'],
  [
    'The test bot found the real payroll button.',
    'The waitlist is longer than the model’s context window.',
  ],
  ['The autopilot just approved its own audit.', 'The GPU lease expires in three minutes.'],
  ['The rollback button now says “trust me”.', 'The board is refreshing the release page.'],
]

export const rounds = dispatches.length * 2
export const colors = ['#ff6c83', '#49f4ee']
export const bonusStart = 0.7
export const bonusEnd = 0.9

export function createGame(random = Math.random) {
  const events = dispatches.flatMap((pair) => {
    const first = Number(random() > 0.5)
    return [first, 1 - first].map((urgent) => ({ urgent, text: pair[urgent] }))
  })
  const g = {
    meters: [60, 60],
    hits: [0, 0],
    streak: 0,
    score: 0,
    perfect: 0,
    round: 0,
    elapsed: 0,
    lane: null,
    feedback: null,
    result: null,
    get event() {
      return events[g.round]
    },
    get limit() {
      return 4.4 - g.round * 0.19
    },
    get progress() {
      return Math.min(1, g.elapsed / g.limit)
    },
    get bonus() {
      return g.progress >= bonusStart && g.progress <= bonusEnd
    },
    get gain() {
      return g.bonus ? 20 : 14
    },
    loss(i) {
      return i === g.event.urgent ? 26 : 10
    },
    tick(dt, direction, pulse) {
      if (g.result) return
      if (g.feedback) {
        g.feedback.left -= dt
        if (g.feedback.left > 0) return
        const failed = Math.min(...g.meters) === 0
        if (failed || g.round === rounds - 1) {
          g.result = {
            won: !failed,
            score: g.score,
            title: !failed ? 'Launch approved' : !g.meters[0] ? 'Safety shutdown' : 'Investors walked',
            headline: !failed
              ? 'The model shipped. The safety team even got to go home.'
              : !g.meters[0]
                ? 'The demo escaped staging. Shield the red lane to restore safety.'
                : 'The board ran out of patience. Ship on the blue lane to rebuild hype.',
            stats: [
              { label: 'Shield / Ship', value: g.hits.join(' / ') },
              { label: 'Perfect', value: g.perfect },
              { label: 'Score', value: g.score },
            ],
          }
          return
        }
        g.feedback = null
        g.round++
        g.elapsed = 0
        g.lane = null
      }
      if (direction !== null) g.lane = direction
      g.elapsed += dt
      const hit = pulse && g.lane !== null && g.elapsed <= g.limit
      if (!hit && g.elapsed < g.limit) return
      const lane = hit ? g.lane : null
      const perfect = hit && g.bonus
      const change = g.meters.map((_, i) => (i === lane ? g.gain : -g.loss(i)))
      g.meters = g.meters.map((value, i) => Math.min(100, Math.max(0, value + change[i])))
      g.streak = hit && lane === g.event.urgent ? g.streak + 1 : 0
      const points = hit ? 50 + 50 * g.streak + (perfect ? 150 : 0) : 0
      if (hit) g.hits[lane]++
      if (perfect) g.perfect++
      g.score += points
      g.feedback = { lane, perfect, points, left: 0.85 }
      return g.feedback
    },
  }
  return g
}

// Aim at any height. Raising both hands fires immediately after a low pose.
// If already raised, hold to fire once, then return to centre or switch sides.
export function createPilot(sensitivity = 1) {
  let last,
    lastAt = -Infinity,
    candidate,
    samples = 0,
    high = 0,
    low = 0
  let armed = false,
    firedSide = null,
    holdSince = null
  return function pilot({ joints, tracked }, now = performance.now(), canFire = true) {
    const action = { direction: null, pulse: false }
    if (joints && joints === last) return action
    last = joints
    const visible = tracked && joints?.[11] && joints[12] && joints[15] && joints[16]
    if (!visible || now - lastAt > 180) {
      armed = false
      samples = high = low = 0
      holdSince = null
      if (!visible) return action
    }
    lastAt = now
    const width = Math.max(0.08, Math.abs(joints[11].x - joints[12].x))
    // Bypass the driving axis's extra smoothing when switching lanes.
    const shift = (joints[15].x + joints[16].x - joints[11].x - joints[12].x) / (2 * width)
    const threshold = 0.24 / sensitivity
    const side = Number(shift > 0)
    const aim = Math.abs(shift) > threshold * (candidate === side ? 0.68 : 1) ? side : null
    if (aim !== candidate) {
      samples = 0
      holdSince = null
      candidate = aim
    }
    if (++samples >= 2) {
      action.direction = aim
      if (aim !== firedSide) firedSide = null
    }

    const height = Math.min(joints[11].y - joints[15].y, joints[12].y - joints[16].y) / width
    high = height > 0.07 ? high + 1 : 0
    low = height < -0.04 ? low + 1 : 0
    if (low >= 2) {
      armed = true
      firedSide = null
    }
    // A player can re-centre during the result flash, but that time must
    // never count towards a shot in the next round.
    if (!canFire) {
      holdSince = null
      if (high >= 2) armed = false
      return action
    }
    if (high < 2 || action.direction === null || aim === firedSide) holdSince = null
    else holdSince ??= now
    if ((high >= 2 && armed) || (holdSince !== null && now - holdSince >= 500)) {
      action.pulse = true
      armed = false
      firedSide = aim
      holdSince = null
    }
    return action
  }
}

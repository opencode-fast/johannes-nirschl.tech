export const LENGTH = 1200
export const WIDTH = 30
export const GATES = [
  { id: 'pose', name: 'Firewall', s: 225, x: -7, color: '#41ddff' },
  { id: 'ram', name: 'RAM raid', s: 580, x: 7, color: '#ffac3a' },
  { id: 'audit', name: 'Dario', s: 940, x: -7, color: '#ffa782' },
]
export const ROAD_HAZARDS = [
  { s: 120, x: -4, name: 'Lin Mei', outfit: 'sweater' },
  { s: 181, x: 6, name: 'Wu Xinyi', outfit: 'cardigan' },
  { s: 360, x: -8, name: 'Chen Rui', outfit: 'cardigan' },
  { s: 495, x: 11, name: 'He Jing', outfit: 'sweater' },
  { s: 720, x: 8, name: 'Zhou Lan', outfit: 'sweater' },
  { s: 862, x: -11, name: 'Luo Jia', outfit: 'cardigan' },
  { s: 1050, x: 5, name: 'Xu Ning', outfit: 'sweater' },
]
export const ROAD_HAZARD_LENGTH = 4
export const CRASH_LOSS = 25
const COLLISION_HALF_WIDTH = 0.8 + ROAD_HAZARD_LENGTH / 2
const COLLISION_HALF_DEPTH = 1.3 + 0.96
const FALL_DURATION = 2.4

export function createRun() {
  const tokens = []
  for (let i = 0; i < 24; i++) {
    const s = 36 + i * 48
    const x = [0, -5, -9, -7, -7, 0, 6, 9, 3, -4, 2, 7, 7, 10, 5, 0, -6, 0, -7, -7, -1, 5, 9, 2][i]
    for (let j = 0; j < 4; j++) tokens.push({ s: s + 10 * j, x, taken: false })
  }
  return {
    s: 0,
    x: 0,
    velocity: 0,
    speed: 0,
    count: 0,
    price: 100,
    green: false,
    tokens,
    gate: 0,
    outcomes: [],
    active: null,
    crash: null,
    done: false,
  }
}

// Sweep the car's centre against the obstacle footprint expanded by the car's size.
function collisionFraction(hazard, x, s, nextX, nextS) {
  const near = hazard.s - COLLISION_HALF_DEPTH
  const far = hazard.s + COLLISION_HALF_DEPTH
  if (nextS < near || s > far) return
  const ds = nextS - s
  const enter = ds > 0 ? Math.max(0, (near - s) / ds) : 0
  const exit = ds > 0 ? Math.min(1, (far - s) / ds) : 1
  const dx = nextX - x
  if (dx === 0) return Math.abs(x - hazard.x) <= COLLISION_HALF_WIDTH ? enter : undefined
  const a = (hazard.x - COLLISION_HALF_WIDTH - x) / dx
  const b = (hazard.x + COLLISION_HALF_WIDTH - x) / dx
  const first = Math.max(enter, Math.min(a, b))
  if (first <= Math.min(exit, Math.max(a, b))) return first
}

// Input is a signed steering axis. Game units are metres and seconds.
export function drive(run, steer, dt) {
  if (run.done || run.active) return []
  if (run.crash) {
    run.crash.time = Math.min(FALL_DURATION, run.crash.time + dt)
    if (run.crash.time < FALL_DURATION) return []
    run.done = true
    return ['finish']
  }
  const events = []
  const prev = run.s
  run.velocity += (steer * 21 - run.velocity) * (1 - Math.exp(-11 * dt))
  const nextX = Math.max(-WIDTH / 2 + 1, Math.min(WIDTH / 2 - 1, run.x + run.velocity * dt))
  run.speed += ((run.green ? 21 : 28) - run.speed) * (1 - Math.exp(-2 * dt))
  const nextS = Math.min(LENGTH, prev + run.speed * dt)
  let impact
  let fraction = 1
  for (const hazard of ROAD_HAZARDS) {
    const hit = collisionFraction(hazard, run.x, prev, nextX, nextS)
    if (hit === undefined) continue
    impact = hazard
    fraction = hit
    break
  }
  run.x += (nextX - run.x) * fraction
  run.s += (nextS - prev) * fraction
  run.price += (run.s - prev) * (run.green ? 0.036 : -0.048)
  for (const token of run.tokens) {
    if (!token.taken && Math.abs(run.x - token.x) < 2 && token.s >= prev - 1 && token.s <= run.s + 1) {
      token.taken = true
      run.count++
      run.price += 0.36
      events.push('token')
    }
  }
  if (impact) {
    run.price = Math.max(0, run.price - CRASH_LOSS)
    run.green = false
    const side = Math.sign(impact.x)
    const speedX = side * (WIDTH / 2 + 11 - Math.abs(run.x)) / FALL_DURATION
    run.crash = { time: 0, speedX, name: impact.name }
    events.push('crash')
    return events
  }
  const gate = GATES[run.gate]
  if (gate && run.s >= gate.s) {
    run.gate++
    if (Math.abs(run.x - gate.x) <= 4.5) {
      run.active = gate
      events.push('challenge')
    } else {
      run.outcomes.push('skipped')
      events.push('skip')
    }
  }
  if (run.s >= LENGTH) {
    run.done = true
    events.push('finish')
  }
  return events
}

export function settle(run, won) {
  if (!run.active) return
  run.active = null
  run.outcomes.push(won ? 'won' : 'lost')
  run.price += won ? 12 : -9
  run.green = won
}

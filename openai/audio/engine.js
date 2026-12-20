// One AudioContext for the whole game. Every sound is synthesised in the browser:
// no samples, no network. Routing:
//   music → pump (sidechain) → duck (under speech) ┐
//   sfx ───────────────────────────────────────────┼→ master → limiter → speakers
//   reverb send (shared room) ─────────────────────┘
let ctx = null
let master, music, pump, duck, sfx, reverb, noise, crunch
let muted = false

export const now = () => (ctx ? ctx.currentTime : 0)
export const ready = () => !!ctx && ctx.state === 'running' && !muted

// Browsers only start audio after a gesture. Call this from any input handler.
export function unlock() {
  const Context = window.AudioContext || window.webkitAudioContext
  if (!Context) return false
  if (!ctx) build(new Context())
  if (ctx.state === 'suspended') ctx.resume()
  return true
}

function build(context) {
  ctx = context
  const limiter = ctx.createDynamicsCompressor()
  limiter.threshold.value = -10
  limiter.knee.value = 6
  limiter.ratio.value = 8
  limiter.attack.value = 0.002
  limiter.release.value = 0.18
  master = gain(muted ? 0 : 0.9)
  master.connect(limiter).connect(ctx.destination)
  duck = gain(1)
  duck.connect(master)
  pump = gain(1)
  pump.connect(duck)
  music = gain(0.5)
  music.connect(pump)
  sfx = gain(0.85)
  sfx.connect(master)
  reverb = ctx.createConvolver()
  reverb.buffer = impulse(2.6, 2.8)
  const wet = gain(0.32)
  reverb.connect(wet).connect(master)
  noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate)
  const data = noise.getChannelData(0)
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1
  crunch = ctx.createWaveShaper()
  const curve = new Float32Array(1024)
  for (let i = 0; i < curve.length; i++) {
    const x = (i / (curve.length - 1)) * 2 - 1
    curve[i] = Math.tanh(x * 3.2)
  }
  crunch.curve = curve
}

function impulse(seconds, decay) {
  const length = Math.floor(ctx.sampleRate * seconds)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  for (let channel = 0; channel < 2; channel++) {
    const data = buffer.getChannelData(channel)
    for (let i = 0; i < length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / length) ** decay
  }
  return buffer
}

export function gain(value = 1) {
  const node = ctx.createGain()
  node.gain.value = value
  return node
}

export const audio = () => ctx
export const bus = {
  get music() {
    return music
  },
  get sfx() {
    return sfx
  },
  get reverb() {
    return reverb
  },
}
export const noiseBuffer = () => noise

// A fresh distortion node per voice (WaveShaper nodes cannot be shared between voices
// without summing them first, which is fine for the 808 bus).
export function distortion() {
  const node = ctx.createWaveShaper()
  node.curve = crunch.curve
  node.oversample = '2x'
  return node
}

export function setMuted(on) {
  muted = on
  if (master) master.gain.setTargetAtTime(on ? 0 : 0.9, ctx.currentTime, 0.03)
}
export const isMuted = () => muted

export function setMusicLevel(level) {
  if (music) music.gain.setTargetAtTime(level, ctx.currentTime, 0.25)
}

// Speech pushes the music down so quotes stay intelligible.
export function duckMusic(on) {
  if (duck) duck.gain.setTargetAtTime(on ? 0.28 : 1, ctx.currentTime, on ? 0.06 : 0.4)
}

// Sidechain feel: every kick briefly dips the whole music bus.
export function pumpAt(time, depth = 0.45) {
  if (!pump) return
  pump.gain.cancelScheduledValues(time)
  pump.gain.setValueAtTime(1 - depth, time)
  pump.gain.linearRampToValueAtTime(1, time + 0.19)
}

// Overstimulating Gen-Z 156 BPM phonk / hyperpop Web Audio engine (100% procedural, zero network)

const THEMES = {
  jensen: {
    scale: [1, 1.189, 1.335, 1.498, 1.782, 2.0],
    roots: [55.0, 55.0, 65.41, 49.0],
    cowbell: 587.33,
  },
  sammy: {
    scale: [1, 1.26, 1.498, 1.682, 2.0, 2.378],
    roots: [73.42, 82.41, 65.41, 98.0],
    cowbell: 783.99,
  },
  dario: {
    scale: [1, 1.122, 1.335, 1.498, 1.587, 1.888],
    roots: [49.0, 58.27, 43.65, 55.0],
    cowbell: 659.25,
  },
}

export function createQuestAudio({ isMuted = () => false } = {}) {
  let ctx = null
  let master = null
  let noiseBuf = null
  let lastStep = -1
  let localMuted = false

  const muted = () => localMuted || Boolean(isMuted())

  function ensure() {
    if (typeof window === 'undefined' || (!window.AudioContext && !window.webkitAudioContext)) return null
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext
      ctx = new AC()
      master = ctx.createGain()
      master.gain.value = muted() ? 0 : 0.34
      const comp = ctx.createDynamicsCompressor()
      comp.threshold.value = -12
      comp.ratio.value = 6
      master.connect(comp).connect(ctx.destination)

      const len = ctx.sampleRate * 0.25
      noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate)
      const data = noiseBuf.getChannelData(0)
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1
    }
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {})
    }
    master.gain.value = muted() ? 0 : 0.34
    return ctx
  }

  function unlock() {
    ensure()
  }

  function setMuted(value) {
    localMuted = Boolean(value)
    if (master) master.gain.value = muted() ? 0 : 0.34
    return localMuted
  }

  function toggleMute() {
    return setMuted(!localMuted)
  }

  function tone(hz, duration, volume, type = 'sawtooth', endHz = hz, delay = 0, filterHz = 3600) {
    const c = ensure()
    if (!c || muted()) return
    const t = c.currentTime + delay
    const osc = c.createOscillator()
    const filter = c.createBiquadFilter()
    const gain = c.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(Math.max(24, hz), t)
    osc.frequency.exponentialRampToValueAtTime(Math.max(24, endHz), t + duration)
    filter.type = 'lowpass'
    filter.frequency.setValueAtTime(filterHz, t)
    gain.gain.setValueAtTime(0.0001, t)
    gain.gain.exponentialRampToValueAtTime(volume, t + 0.008)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    osc.connect(filter).connect(gain).connect(master)
    osc.start(t)
    osc.stop(t + duration + 0.02)
  }

  function noiseHit(duration, volume, hpHz = 4500, delay = 0) {
    const c = ensure()
    if (!c || !noiseBuf || muted()) return
    const t = c.currentTime + delay
    const src = c.createBufferSource()
    src.buffer = noiseBuf
    const filter = c.createBiquadFilter()
    filter.type = 'highpass'
    filter.frequency.value = hpHz
    const gain = c.createGain()
    gain.gain.setValueAtTime(volume, t)
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration)
    src.connect(filter).connect(gain).connect(master)
    src.start(t)
    src.stop(t + duration + 0.01)
  }

  function playBeat(clock, intensity = 1, themeName = 'jensen') {
    const c = ctx
    if (!c || c.state !== 'running' || muted()) return
    const step = Math.floor(clock * (156 / 60) * 4) // 16th notes @ 156 BPM
    if (step === lastStep) return
    lastStep = step

    const theme = THEMES[themeName] || THEMES.jensen
    const bar = Math.floor(step / 16)
    const beat = step % 16
    const root = theme.roots[bar % theme.roots.length]
    const amp = 0.72 + Math.min(1, intensity) * 0.42

    // Punchy phonk 808 kick
    if (beat === 0 || beat === 6 || beat === 10 || (beat === 14 && intensity > 0.6)) {
      tone(175, 0.24, 0.42 * amp, 'sine', 38, 0, 500)
    }

    // Crisp snare/clap on 4 & 12
    if (beat === 4 || beat === 12) {
      noiseHit(0.11, 0.16 * amp, 1200)
      tone(220, 0.09, 0.14 * amp, 'triangle', 95, 0, 1200)
    }

    // Trap hi-hat rolls
    if (beat % 2 === 0 || (intensity > 0.5 && (beat === 11 || beat === 13 || beat === 15))) {
      noiseHit(0.035, (beat % 4 === 2 ? 0.055 : 0.03) * amp, 7200)
    }

    // Distorted sub/mid bass stab
    if ([0, 3, 6, 8, 12, 14].includes(beat)) {
      tone(root, 0.18, 0.19 * amp, 'sawtooth', root * 0.98, 0, 580 + intensity * 400)
    }

    // Iconic phonk cowbell hook
    if ([0, 2, 4, 7, 10, 12, 15].includes(beat) && intensity > 0.25) {
      const ratios = [1, 1.189, 1, 1.335, 1.498, 1.189, 0.89]
      const r = ratios[Math.floor((beat + bar) % ratios.length)]
      tone(theme.cowbell * r, 0.09, 0.055 * amp, 'square', theme.cowbell * r * 0.99, 0, 2600)
    }

    // Hyperpop sparkling arp lead
    if (beat % 2 === 1 && intensity > 0.35) {
      const ratio = theme.scale[(beat + bar * 2) % theme.scale.length]
      tone(root * 8 * ratio, 0.11, 0.048 * amp, 'triangle', root * 8 * ratio, 0, 5400)
    }
  }

  function sfxLock() {
    tone(520, 0.1, 0.16, 'triangle', 880, 0, 4800)
    tone(780, 0.14, 0.12, 'sine', 1175, 0.04, 5200)
  }

  function sfxPass() {
    tone(440, 0.18, 0.18, 'triangle', 659, 0, 4200)
    tone(659, 0.2, 0.16, 'triangle', 880, 0.06, 4800)
    tone(880, 0.32, 0.18, 'sine', 1318, 0.12, 5600)
    noiseHit(0.14, 0.08, 2200, 0.02)
  }

  function sfxCrash() {
    tone(145, 0.42, 0.34, 'sawtooth', 32, 0, 620)
    noiseHit(0.32, 0.28, 350)
  }

  function sfxPickup(combo = 1) {
    const base = 560 * Math.pow(1.09, Math.min(10, combo))
    tone(base, 0.11, 0.18, 'triangle', base * 1.45, 0, 5200)
    tone(base * 1.5, 0.16, 0.12, 'sine', base * 2, 0.05, 6200)
  }

  function sfxDash() {
    noiseHit(0.16, 0.14, 1800)
    tone(220, 0.18, 0.16, 'sawtooth', 620, 0, 2600)
  }

  function sfxAlarm() {
    tone(660, 0.14, 0.16, 'square', 440, 0, 2400)
    tone(440, 0.14, 0.16, 'square', 660, 0.15, 2400)
  }

  function sfxFanfare(won = true) {
    if (won) {
      const notes = [523.25, 659.25, 783.99, 1046.5]
      notes.forEach((f, i) => tone(f, 0.34, 0.2, 'triangle', f, i * 0.09, 5000))
    } else {
      const notes = [392, 349.23, 311.13, 246.94]
      notes.forEach((f, i) => tone(f, 0.36, 0.18, 'sawtooth', f * 0.94, i * 0.11, 1400))
    }
  }

  function dispose() {
    lastStep = -1
    if (ctx) {
      try {
        ctx.close()
      } catch {
        // Ignore close failure
      }
      ctx = null
      master = null
    }
  }

  return {
    unlock,
    setMuted,
    toggleMute,
    isMuted: muted,
    playBeat,
    sfxLock,
    sfxPass,
    sfxCrash,
    sfxPickup,
    sfxDash,
    sfxAlarm,
    sfxFanfare,
    dispose,
  }
}

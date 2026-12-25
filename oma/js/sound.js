// Klänge ohne Dateien, alles WebAudio-Synthese.
const zwischen = (z, a, b) => a + (b - a) * z();

const rauschCache = new WeakMap();
function rauschen(ctx) {
  let b = rauschCache.get(ctx);
  if (!b) {
    b = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 2), ctx.sampleRate);
    const d = b.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    rauschCache.set(ctx, b);
  }
  return b;
}

// Rauschstoß mit Filter und Hüllkurve
function hauch(ctx, ziel, t, z, { typ, f0, f1 = f0, q = 1, dauer, an, laut }) {
  const src = ctx.createBufferSource();
  src.buffer = rauschen(ctx);
  src.loop = true;
  const fl = ctx.createBiquadFilter();
  fl.type = typ;
  fl.Q.value = q;
  fl.frequency.setValueAtTime(f0, t);
  fl.frequency.exponentialRampToValueAtTime(f1, t + dauer);
  const g = ctx.createGain();
  g.gain.setValueAtTime(laut * 0.04, t);
  g.gain.exponentialRampToValueAtTime(laut, t + an);
  g.gain.exponentialRampToValueAtTime(laut * 0.03, t + dauer);
  g.gain.linearRampToValueAtTime(0, t + dauer + 0.015);
  src.connect(fl).connect(g).connect(ziel);
  src.start(t, z() * 1.5);
  src.stop(t + dauer + 0.02);
}

function wuff(ctx, ziel, t, z) {
  const d = zwischen(z, 0.125, 0.175);
  const h = zwischen(z, 0.93, 1.08);
  const summe = ctx.createGain();
  summe.gain.setValueAtTime(0.05, t);
  summe.gain.exponentialRampToValueAtTime(1.7, t + 0.014);
  summe.gain.setValueAtTime(1.7, t + d * 0.5);
  summe.gain.exponentialRampToValueAtTime(0.05, t + d);
  summe.gain.linearRampToValueAtTime(0, t + d + 0.015);
  summe.connect(ziel);

  // Kehle: Sägezahn und leicht verstimmter Puls
  const kehle = ctx.createGain();
  kehle.gain.value = 0.5;
  [['sawtooth', 1, 0.7], ['square', 0.503, 0.3]].forEach(([typ, mal, laut]) => {
    const o = ctx.createOscillator();
    o.type = typ;
    o.frequency.setValueAtTime(380 * h * mal, t);
    o.frequency.exponentialRampToValueAtTime(620 * h * mal, t + d * 0.28);
    o.frequency.exponentialRampToValueAtTime(300 * h * mal, t + d);
    const g = ctx.createGain();
    g.gain.value = laut;
    o.connect(g).connect(kehle);
    o.start(t);
    o.stop(t + d + 0.02);
  });
  // Schnauze: Formanten, die sich öffnen und wieder schließen
  [[720, 1050, 3, 1.1], [1500, 1900, 5, 0.75], [2700, 2900, 6, 0.28]].forEach(([a, b, q, laut]) => {
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = q;
    f.frequency.setValueAtTime(a, t);
    f.frequency.linearRampToValueAtTime(b, t + d * 0.35);
    f.frequency.linearRampToValueAtTime(a * 0.8, t + d);
    const g = ctx.createGain();
    g.gain.value = laut;
    kehle.connect(f).connect(g).connect(summe);
  });
  const tief = ctx.createBiquadFilter();
  tief.type = 'lowpass';
  tief.frequency.value = 520;
  const tg = ctx.createGain();
  tg.gain.value = 0.5;
  kehle.connect(tief).connect(tg).connect(summe);
  hauch(ctx, ziel, t, z, { typ: 'bandpass', f0: 1300, f1: 800, q: 0.8, dauer: d, an: 0.01, laut: 0.5 });
}

function schritt(ctx, ziel, t, z) {
  hauch(ctx, ziel, t, z, { typ: 'lowpass', f0: zwischen(z, 380, 560), dauer: 0.06, an: 0.005, laut: 0.26 });
  hauch(ctx, ziel, t + 0.006, z, { typ: 'highpass', f0: 3600, dauer: 0.022, an: 0.002, laut: 0.018 });
}

function knabber(ctx, ziel, t, z) {
  for (let i = 0; i < 4; i++) {
    const s = t + i * 0.125 + z() * 0.02;
    hauch(ctx, ziel, s, z, { typ: 'bandpass', f0: zwischen(z, 1500, 2600), f1: 900, q: 1.6, dauer: 0.05, an: 0.003, laut: 0.3 });
    hauch(ctx, ziel, s + 0.03, z, { typ: 'bandpass', f0: 700, q: 1.2, dauer: 0.05, an: 0.004, laut: 0.16 });
  }
}

function seufz(ctx, ziel, t, z) {
  hauch(ctx, ziel, t, z, { typ: 'bandpass', f0: 1050, f1: 320, q: 1.1, dauer: 1.2, an: 0.22, laut: 0.4 });
}

function atemzug(ctx, ziel, t, z) {
  hauch(ctx, ziel, t, z, { typ: 'bandpass', f0: 1500, f1: 1900, q: 1.4, dauer: 0.12, an: 0.04, laut: 0.07 });
  hauch(ctx, ziel, t + 0.15, z, { typ: 'bandpass', f0: 1250, f1: 800, q: 1.1, dauer: 0.15, an: 0.03, laut: 0.12 });
}

// Auch für die Prüfung mit OfflineAudioContext
export const KLAENGE = { wuff, schritt, knabber, seufz, atemzug };

export function createSound() {
  let ctx = null;
  let aus = null;
  let stumm = false;
  let hechelt = false;
  let uhr = 0;
  let naechster = 0;

  const bereit = () => ctx && ctx.state === 'running' && !stumm;

  function planen() {
    if (!bereit()) return;
    if (naechster < ctx.currentTime) naechster = ctx.currentTime + 0.05;
    while (naechster < ctx.currentTime + 0.5) {
      atemzug(ctx, aus, naechster, Math.random);
      naechster += zwischen(Math.random, 0.33, 0.39);
    }
  }
  function hechelnRegeln() {
    clearInterval(uhr);
    uhr = 0;
    if (hechelt && !stumm) uhr = setInterval(planen, 200);
  }

  return {
    get muted() { return stumm; },
    unlock() {
      try {
        if (!ctx) {
          const Ctx = window.AudioContext || window.webkitAudioContext;
          if (!Ctx) return;
          ctx = new Ctx();
          aus = ctx.createGain();
          aus.gain.value = stumm ? 0 : 0.8;
          aus.connect(ctx.destination);
        }
        if (ctx.state !== 'running') ctx.resume().catch(() => {});
      } catch (e) {
        console.warn('Ton nicht verfügbar', e);
        ctx = null;
      }
    },
    setMuted(b) {
      stumm = !!b;
      if (ctx) aus.gain.setTargetAtTime(stumm ? 0 : 0.8, ctx.currentTime, 0.02);
      hechelnRegeln();
    },
    play(name) {
      if (!bereit() || !KLAENGE[name]) return;
      KLAENGE[name](ctx, aus, ctx.currentTime + 0.005, Math.random);
    },
    setPanting(b) {
      hechelt = !!b;
      hechelnRegeln();
    },
    // Tab unsichtbar: Tonausgabe ruht
    pause(b) {
      if (!ctx) return;
      (b ? ctx.suspend() : ctx.resume()).catch(() => {});
    },
  };
}

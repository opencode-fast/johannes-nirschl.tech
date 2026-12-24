// Plays Knister's rendered clips (the atlases described in knister/clips.json) on a canvas and walks him around.
// The same file is used by the film page, so it knows nothing about the app around it.
//
//   const k = createActor(element, { base: '/knister/' });
//   k.place({ x, y, h });                 // ground point in px inside the element's parent, height of the picture
//   await k.play('freu');                 // clips that end resolve when they are over, loops resolve at once
//   await k.walk({ x, y, h });            // picks the clip, turns, walks, turns back, stands
//
// Every new play/walk replaces the one before; the replaced promise resolves with false.

const BLEND = 130;          // ms, soft change between two clips
const KEEP = 6;             // decoded atlases kept in memory (20 to 40 MB each)
const EMPTY = { frame: { w: 480, h: 576 }, anchor: { x: 0.5, y: 0.94 }, head: { x: 0.5, y: 0.36 }, clips: {} };

export function createActor(el, { base = '/knister/', onError = () => {} } = {}) {
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const still = el.querySelector('img');           // first paint; replaced by the canvas once a clip is drawn
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  Object.assign(el.style, { position: 'absolute', left: '0', top: '0', transformOrigin: '0 0', willChange: 'transform' });
  Object.assign(canvas.style, { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' });
  canvas.setAttribute('aria-hidden', 'true');
  el.append(canvas);

  let info = EMPTY;
  const at = { x: 0, y: 0, h: 300 };
  const atlases = new Map();                       // name -> { promise, image }, most recently used last
  let now = null;                                  // clip on screen: { name, clip, image, start, mirror, reverse, loop, done }
  let before = null;                               // picture that fades out: { image, clip, index, mirror, since }
  let move = null;                                 // { from, to, steps, start, fps, done }
  let raf = 0, order = 0, drawn = '';

  // ---------- loading ----------

  const ready = fetch(`${base}clips.json`)
    .then((r) => { if (!r.ok) throw new Error(`clips.json: ${r.status}`); return r.json(); })
    .then((json) => { info = json; canvas.width = info.frame.w; canvas.height = info.frame.h; paintPlace(); return true; })
    .catch((err) => { onError(err); return false; });

  async function decode(file) {
    const res = await fetch(base + file);
    if (!res.ok) throw new Error(`${file}: ${res.status}`);
    const blob = await res.blob();
    try { return await createImageBitmap(blob); } catch { /* too large for this browser: use an <img> */ }
    const img = new Image();
    img.src = URL.createObjectURL(blob);
    try { await img.decode(); } finally { URL.revokeObjectURL(img.src); }
    return img;
  }

  function atlas(name) {
    const known = atlases.get(name);
    if (known) { atlases.delete(name); atlases.set(name, known); return known.promise; }
    const entry = { image: null };
    entry.promise = decode(info.clips[name].file).then((image) => { entry.image = image; tidy(); return image; });
    entry.promise.catch(() => atlases.delete(name));  // the next attempt loads again
    atlases.set(name, entry);
    return entry.promise;
  }

  function tidy() {
    const inUse = new Set([now?.image, before?.image]);
    for (const [name, { image }] of atlases) {
      if (atlases.size <= KEEP) return;
      if (!image || inUse.has(image)) continue;
      atlases.delete(name);
      image.close?.();
    }
  }

  // Fetches clips into the browser cache without decoding them, one after the other.
  async function preload(names) {
    if (!(await ready)) return;
    for (const name of names) {
      const file = info.clips[name]?.file;
      if (file && !atlases.has(name)) await fetch(base + file).then((r) => r.blob()).catch(() => {});
    }
  }

  // ---------- drawing ----------

  const indexOf = (p, t) => {
    const i = Math.max(0, Math.floor(((t - p.start) / 1000) * p.fps));
    const k = p.loop ? i % p.clip.n : Math.min(i, p.clip.n - 1);
    return p.reverse ? p.clip.n - 1 - k : k;
  };

  function draw(p, index, alpha) {
    const { w, h } = info.frame;
    const cols = p.clip.cols;
    ctx.globalAlpha = alpha;
    if (p.mirror) ctx.setTransform(-1, 0, 0, 1, 2 * info.anchor.x * w, 0); else ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(p.image, (index % cols) * w, Math.floor(index / cols) * h, w, h, 0, 0, w, h);
  }

  function paint(t) {
    if (!now) return;
    const index = indexOf(now, t);
    const mix = before ? Math.min(1, (t - before.since) / BLEND) : 1;
    const key = `${now.name}${index}${now.mirror}${mix}`;
    if (key === drawn) return;
    drawn = key;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.globalCompositeOperation = 'lighter';      // adds both weights up to exactly one, so he never turns see-through
    if (mix < 1) draw(before, before.index, 1 - mix); else if (before) { before = null; tidy(); }
    draw(now, index, mix);
    if (still && !still.hidden) still.hidden = true;
  }

  function paintPlace() {
    const w = (at.h * info.frame.w) / info.frame.h;
    el.style.width = `${w.toFixed(2)}px`;
    el.style.height = `${at.h.toFixed(2)}px`;
    el.style.transform = `translate(${(at.x - w * info.anchor.x).toFixed(2)}px, ${(at.y - at.h * info.anchor.y).toFixed(2)}px)`;
  }

  function step(t) {
    raf = 0;
    if (move) {
      // He only moves together with a new picture, otherwise planted feet would slide.
      const i = Math.min(move.steps, Math.max(0, Math.floor(((t - move.start) / 1000) * move.fps)));
      const u = move.steps ? i / move.steps : 1;
      for (const k of ['x', 'y', 'h']) at[k] = move.from[k] + (move.to[k] - move.from[k]) * u;
      paintPlace();
      if (i >= move.steps) { const { done } = move; move = null; done(true); }
    }
    paint(t);
    if (now && !now.loop && t - now.start >= (now.clip.n / now.fps) * 1000) { const { done } = now; now.done = null; done?.(true); }
    raf ||= requestAnimationFrame(step);
  }
  const run = () => { raf ||= requestAnimationFrame(step); };

  // ---------- commands ----------

  function stop() {
    now?.done?.(false);
    if (now) now.done = null;
    if (move) { const { done } = move; move = null; done(false); }
  }

  // Shows a clip. Resolves with true when it has ended (loops: when it is on screen), false when replaced or missing.
  async function show(name, { mirror = false, reverse = false, fps, wait = true } = {}, mine) {
    if (!(await ready)) return false;
    const clip = info.clips[name];
    if (!clip) { onError(new Error(`no clip ${name}`)); return false; }
    let image;
    try { image = await atlas(name); } catch (err) { onError(err); return false; }
    if (mine !== order) return false;
    const t = performance.now();
    before = now && !reduced.matches ? { ...now, index: indexOf(now, t), since: t } : null;
    const loop = Boolean(clip.loop) && !reverse;
    let done = null;
    const over = new Promise((r) => { done = r; });
    now = { name, clip, image, mirror, reverse, loop, fps: fps ?? clip.fps, start: t, done: loop ? null : done };
    tidy();
    run();
    return loop || !wait ? true : over;
  }

  async function play(name, options) {
    const mine = ++order;
    stop();
    if (reduced.matches && info.clips[name] && !info.clips[name].loop) return show('steh', {}, mine);
    return show(name, options, mine);
  }

  function place(p) {
    if (move) { const { done } = move; move = null; done(false); }
    Object.assign(at, p);
    paintPlace();
  }

  /**
   * Walks to { x, y, h }: turn, first step, whole loops, last step, turn back, stand.
   * `side` forces the side view (true) or the front view (false). `pace` 1 is the speed of the clip; he is small, so he trots.
   */
  async function walk(to, { side, pace, stand = 'steh' } = {}) {
    const mine = ++order;
    stop();
    const goal = { ...at, ...to };
    const usable = (await ready) && !reduced.matches && ['vorn', 'seite', 'dreh', stand].every((c) => info.clips[c]);
    if (mine !== order) return false;
    if (!usable) { place(goal); await show(stand, {}, mine); return mine === order; }

    const dx = goal.x - at.x, dy = goal.y - at.y;
    const width = (((at.h + goal.h) / 2) * info.frame.w) / info.frame.h;
    const sideways = side ?? Math.abs(dx) > Math.max(width * 0.3, Math.abs(dy) * 0.5);
    const mirror = sideways && dx > 0;
    const name = sideways ? 'seite' : 'vorn';
    const clip = info.clips[name];
    const speed = pace ?? (sideways ? 1.6 : 1.25);
    // [clip, backwards] before and after the loop. `*_an` is the first step; played backwards it is the last one.
    const start = [sideways && 'dreh', info.clips[`${name}_an`] && `${name}_an`].filter(Boolean);
    // Load first, so that he does not freeze half-way.
    try { await Promise.all([...start, name, stand].map(atlas)); } catch (err) {
      onError(err);
      if (mine === order) { place(goal); await show(stand, {}, mine); }
      return mine === order;
    }
    const part = (c, reverse) => show(c, { mirror, reverse, fps: info.clips[c].fps * speed }, mine);
    if (mine !== order) return false;

    // Whole loops only, so that the last step fits.
    const distance = sideways ? Math.hypot(dx, dy) : Math.max(Math.hypot(dx, dy), Math.abs(goal.h - at.h) * 1.2);
    const loops = Math.max(1, Math.round(distance / (sideways ? clip.stride * width : width * 0.45)));
    for (const c of start) if (!(await part(c, false))) return false;
    if (!(await part(name, false)) || mine !== order) return false;
    const arrived = await new Promise((done) => {
      move = { from: { ...at }, to: goal, steps: loops * clip.n, start: now.start, fps: now.fps, done };
      run();
    });
    if (!arrived || mine !== order) return false;
    for (const c of start.reverse()) if (!(await part(c, true))) return false;
    return show(stand, {}, mine);
  }

  return {
    el, ready, preload, play, walk, place,
    get at() { return { ...at }; },
    get clip() { return now?.name ?? null; },
    get info() { return info; },
    has: (name) => Boolean(info.clips[name]),
    /** Point between the eyes, in the same coordinates as place(). */
    head() {
      const w = (at.h * info.frame.w) / info.frame.h;
      return { x: at.x + (info.head.x - info.anchor.x) * w, y: at.y + (info.head.y - info.anchor.y) * at.h };
    },
  };
}

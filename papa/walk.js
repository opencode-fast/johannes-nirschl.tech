// "Knister wecken": he climbs out of the film, walks towards us and stands where the app shows him first.
// Shared contract with the app: WALK.md. Whatever fails here ends in a plain cross-fade and the same page change.
import { createActor } from './actor.js';
import { createClimb } from './climb.js';

const APP = 'https://knister.johannes-nirschl.tech/';
// The app's critical files, fetched ahead into the browser cache.
const SHELL = [
  '', 'css/tokens.css', 'css/app.css', 'css/ankunft.css',
  ...['boot', 'main', 'api', 'state', 'dom', 'look', 'actor', 'knister', 'creature', 'login', 'answers', 'kennenlernen', 'murmur', 'perch',
    'chat', 'composer', 'voice', 'photos', 'markdown', 'sheets'].map((f) => `js/${f}.js`),
  'knister/n.webp', 'knister/clips.json', 'knister/steh.webp', 'knister/sprich.webp',
];
const RIM = 0.69;           // upper edge of the box in the film picture: his paws hold on there
const ROOM = 0.06;          // free space above his highest jump, in picture heights
const PULL = [0.04, 0.55];  // when the picture starts to move back and how long that takes, in lengths of raus.mp4
const PATIENCE = 8000;      // ms after the tap in which something has to happen
const EASE = 'cubic-bezier(.2, .7, .2, 1)';
const AWAY = 'Knister kommt gerade nicht ins Netz. Schau, ob der Laptop an ist.';

const $ = (id) => document.getElementById(id);
const root = document.documentElement;
const film = $('film'), frame = $('frame'), scene = $('scene'), empty = $('empty'), canvas = $('climb');
const shade = document.querySelector('.shade'), reveal = $('reveal'), qr = $('qr');
const walker = $('walker'), stand = $('stand'), away = $('away'), retry = $('retry');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms, false));
const painted = () => Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), sleep(200)]);

// Animations keep their last value until reset() cancels them, so nothing is left behind in the style attributes.
function move(el, frames, ms, options = {}) {
  return el.animate(frames, { duration: ms, easing: EASE, fill: 'both', ...options }).finished.catch(() => {});
}
const fade = (el, opacity, ms, delay = 0) => move(el, [{ opacity }], ms, { easing: 'ease', delay, fill: delay ? 'forwards' : 'both' });

let loading = null, info = null, climb = null, actor = null;
let turn = 0;               // changes with every reset; running steps of an older turn stop
let shown = null, breath = null, slow = 0;

// ---------- loading ----------

async function get(url) {
  const res = await fetch(url, { priority: 'low' });
  if (!res.ok) throw new Error(`${url}: ${res.status}`);
  return res;
}

function checked(json) {
  const numbers = [json.n, json.fps, json.w, json.h, ...['x', 'y', 'w', 'h'].map((k) => json.box?.[k]), ...['x', 'y', 'h'].map((k) => json.end?.[k])];
  if (!numbers.every(Number.isFinite)) throw new Error('raus.json is incomplete');
  return json;
}

/** Loads everything for the walk, one after the other so the film keeps the line. True when he can climb. */
export function load() {
  loading ||= (async () => {
    stand.src = 'knister/n.webp'; // the cross-fade needs only this one
    await stand.decode().catch(() => {});
    actor ||= createActor(walker, { base: 'knister/' });
    const json = checked(await (await get('knister/raus.json')).json());
    empty.src = 'knister/leer.jpg';
    await empty.decode();
    const url = URL.createObjectURL(await (await get('knister/raus.mp4')).blob());
    climb?.dispose();
    climb = createClimb(canvas, json, url);
    const { box } = json;
    for (const [k, v] of [['left', box.x], ['top', box.y], ['width', box.w], ['height', box.h]]) canvas.style[k] = `${v * 100}%`;
    canvas.style.transformOrigin = `50% ${((RIM - box.y) / box.h) * 100}%`;
    info = json;
    await climb.first();
    await actor.preload(['steh', 'vorn_an', 'vorn']);
    return true;
  })().catch(() => { loading = null; return false; }); // the next call tries again
  loading.then(warm);
  return loading;
}

let warmed = false;
async function warm() {
  if (warmed) return;
  warmed = true;
  // Same site, so the app's page finds them in its cache. A missing file does not matter.
  for (const file of SHELL) await fetch(APP + file, { mode: 'no-cors', credentials: 'include', priority: 'low' }).catch(() => {});
}

// ---------- the still picture after the film ----------

// iOS may take the graphics memory back while the page waits: then the film's own last frame has to do.
canvas.addEventListener('webglcontextlost', () => {
  loading = shown = null;
  if ('walk' in root.dataset) return; // go() notices it itself
  for (const a of scene.getAnimations()) a.cancel();
  film.style.visibility = '';
});

async function clips() {
  if (actor.has('vorn_an')) await actor.play('vorn_an', { wait: false });
  return (await actor.play('vorn')) && actor.play('steh');
}

/** Replaces the film's last frame by the empty box plus Knister, who breathes a little. */
export function show() {
  shown ||= (async () => {
    const mine = turn;
    if (!(await load()) || !(await climb.first()) || mine !== turn) { shown = null; return false; }
    await fade(scene, 1, 400);
    if (mine !== turn) return false;
    film.style.visibility = 'hidden';
    // Unpacks his clips now, invisibly, so that nothing stutters while he jumps.
    if (!reduced.matches) await clips();
    if (mine !== turn) return false;
    if (!reduced.matches && !('walk' in root.dataset)) {
      breath = canvas.animate([{ transform: 'none' }, { transform: 'scaleY(1.006)' }], { duration: 1900, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
    }
    return true;
  })();
  return shown;
}

// ---------- the walk ----------

const rectOf = (el) => { const { left: x, top: y, width: w, height: h } = el.getBoundingClientRect(); return { x, y, w, h }; };

// #stand has the size and place of his picture in the app; the actor wants the ground point.
function goal() {
  const r = rectOf(stand), { x, y } = actor.info.anchor;
  return { x: r.x + r.w * x, y: r.y + r.h * y, h: r.h };
}

/** Holds the page and the film picture where they are on the screen, scrolled to the top. Returns the picture's place. */
function lock() {
  const parts = [reveal, qr];
  const from = rectOf(frame), tops = parts.map((el) => rectOf(el).y);
  root.dataset.walk = '';
  window.scrollTo(0, 0);
  parts.forEach((el, i) => { el.style.translate = `0 ${tops[i] - rectOf(el).y}px`; });
  reveal.inert = true;
  const base = rectOf(frame);
  const at = (r) => `translate(${(r.x - base.x).toFixed(3)}px, ${(r.y - base.y).toFixed(3)}px) scale(${(r.w / base.w).toFixed(5)})`;
  frame.style.transform = at(from);
  return { from, base, at };
}

// The picture he leaves becomes small enough that he lands on the page below it, smaller than he will be at the end.
function pulledBack(from) {
  const { y, h } = goal(), { end, box } = info;
  const page = rectOf(stand.parentElement); // 100svh
  const high = Math.min((h * 0.6) / end.h, (y * 0.88) / (end.y + ROOM - box.y), from.h * 0.85);
  const top = Math.max(page.h * 0.08, (ROOM - box.y) * high);
  const wide = (high * 16) / 9;
  return { x: (page.w - wide) / 2, y: top, w: wide, h: high };
}

// He jumps higher than the picture (box.y is negative), so on the way the picture keeps that much room above it.
// Equal steps in size look like an even movement away from us, so the size changes by factors.
function backwards(from, to, at) {
  const steps = 24, ratio = to.w / from.w;
  return Array.from({ length: steps + 1 }, (_, i) => {
    const u = i / steps, e = u * u * (3 - 2 * u), w = from.w * ratio ** e;
    const k = Math.abs(ratio - 1) < 0.01 ? e : (w - from.w) / (to.w - from.w);
    const y = from.y + (to.y - from.y) * k, room = (ROOM - info.box.y) * w * (9 / 16), g = Math.min(1, u / 0.45);
    return { transform: at({ x: from.x + (to.x - from.x) * k, y: y + Math.max(0, room - y) * g * g * (3 - 2 * g), w }) };
  });
}

/** Out of the box and to #stand. False when something is missing or fails. */
async function out({ from, base, at }, alive) {
  if (reduced.matches) return false;
  if (!(await Promise.race([load(), sleep(2000)])) || !alive()) return false;
  if (!(await show()) || !alive()) return false;
  if (breath) { // back to the exact size of the first picture
    await move(canvas, [{ transform: 'none' }], 160);
    breath?.cancel();
    if (!alive()) return false;
  }
  const ready = clips(); // normally unpacked long ago

  const time = (info.n / info.fps) * 1000, to = pulledBack(from);
  move(frame, backwards(from, to, at), time * PULL[1], { delay: time * PULL[0], easing: 'linear' });
  move(empty, [{ borderRadius: `${(14 * base.w) / to.w}px` }], time * 0.3, { easing: 'ease-out' });
  fade(empty, 0.5, time * 0.45, time * 0.3);
  if (!(await climb.play()) || !(await ready) || !alive()) return false;

  // The sprite takes over on his last picture.
  fade(empty, 0, 800);
  const { end } = info;
  actor.place({ x: to.x + end.x * to.w, y: to.y + end.y * to.h, h: end.h * to.h });
  if (!(await actor.play('steh')) || !alive()) return false;
  await fade(walker, 1, 160);
  if (!alive()) return false;
  fade(canvas, 0, 1);
  await sleep(120); // looks at us for a moment
  if (!alive()) return false;
  return (await actor.walk(goal(), { side: false })) && alive();
}

/** The neutral picture alone, exactly where the app starts. */
async function stay(ms) {
  await stand.decode().catch(() => {});
  await Promise.race([fade(stand, 1, ms), sleep(ms + 200)]);
  // Alone and without an animation he is painted on whole pixels, as in the app.
  stand.style.opacity = 1;
  for (const a of stand.getAnimations()) a.cancel();
  walker.style.display = frame.style.display = 'none';
  await painted();
}

// ---------- is the app there? ----------

// A no-cors fetch also succeeds with the tunnel's error page (laptop off), and its status is hidden.
// A picture only loads when the app itself answers.
function ask(ms) {
  const once = () => new Promise((r) => {
    const img = new Image();
    img.onload = () => r(true);
    img.onerror = () => r(false);
    img.src = `${APP}icons/icon-192.png?da=${Date.now()}`;
  });
  return Promise.race([once().then((ok) => ok || sleep(400).then(once)), sleep(ms)]);
}

function leave() {
  clearTimeout(slow);
  slow = setTimeout(offline, 12000); // still here: the page change got stuck
  location.href = `${APP}#film`;
}

function offline() {
  clearTimeout(slow);
  away.hidden = false;
  $('away-text').textContent = AWAY;
  retry.disabled = false;
  retry.textContent = 'Noch einmal versuchen';
  if (!actor || reduced.matches) return;
  const mine = turn;
  fade(walker, 0, 0);
  walker.style.display = '';
  actor.place(goal());
  actor.play('steh').then((ok) => { if (ok && mine === turn) fade(walker, 1, 160).then(() => { if (mine === turn && !away.hidden) fade(stand, 0, 160); }); });
}

retry.addEventListener('click', async () => {
  const mine = turn;
  retry.disabled = true;
  retry.textContent = 'Einen Moment …';
  const there = await ask(6000);
  if (mine !== turn) return;
  if (!there) { offline(); return; }
  away.hidden = true;
  await stay(200);
  if (mine === turn) leave();
});
window.addEventListener('resize', () => { if (!away.hidden && actor) actor.place(goal()); });

/** Answers the tap. Must be called directly from the click: iOS may need it to start the video. */
export async function go() {
  if ('walk' in root.dataset) return;
  const mine = turn, began = performance.now();
  climb?.first();
  load();
  const there = ask(PATIENCE);
  const place = lock();
  for (const el of [reveal, qr, shade]) fade(el, 0, 400);

  let trying = true;
  const alive = () => trying && mine === turn;
  const arrived = await Promise.race([out(place, alive).catch(() => false), sleep(PATIENCE - 1000)]);
  trying = false;
  if (mine !== turn) return;
  if (arrived) await stay(140);
  else {
    fade(frame, 0, 500);
    fade(walker, 0, 500);
    await stay(600);
    await sleep(150);
  }
  if (mine !== turn) return;
  const ok = await Promise.race([there, sleep(Math.max(300, PATIENCE - (performance.now() - began)))]);
  if (mine !== turn) return;
  if (ok) leave(); else offline();
}

/** Everything back to how the page was before the walk. */
export function reset() {
  turn += 1;
  clearTimeout(slow);
  const walked = 'walk' in root.dataset;
  delete root.dataset.walk;
  for (const el of [frame, scene, empty, canvas, shade, reveal, qr, walker, stand]) for (const a of el.getAnimations()) a.cancel();
  for (const el of [reveal, qr]) el.style.translate = '';
  frame.style.transform = frame.style.display = walker.style.display = stand.style.opacity = '';
  film.style.visibility = '';
  reveal.inert = false;
  away.hidden = true;
  shown = breath = null;
  if (walked) climb?.rewind();
}

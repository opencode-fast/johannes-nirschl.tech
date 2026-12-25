// Name des Hundes. Leer lassen oder z. B. "Bella" eintragen.
const HUND_NAME = "";
const MODELL = './model/hund.js';

import { createUI, KOMMANDOS } from './ui.js';
import { createSound } from './sound.js';
import { createKamera } from './camera.js';
import { createOptik } from './optik.js';

const params = new URLSearchParams(location.search);
const stub = params.get('stub'); // 1 = beide Attrappen, hund = nur der Hund
const probe = params.get('probe') === '1';
const ruhig = matchMedia('(prefers-reduced-motion: reduce)').matches;
const beruehrung = matchMedia('(pointer: coarse)').matches;
const buehne = document.getElementById('buehne');

const heute = () => new Date();
function istWeihnachtszeit(d) {
  return d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() <= 6);
}
const saison = istWeihnachtszeit(heute());

// Gemerktes; Speicher kann im Sandbox-Frame gesperrt sein
const SCHLUESSEL = 'omas-hund';
function laden() {
  try { return JSON.parse(localStorage.getItem(SCHLUESSEL)) || {}; } catch { return {}; }
}
const gemerkt = laden();
function merken(teil) {
  Object.assign(gemerkt, teil);
  try { localStorage.setItem(SCHLUESSEL, JSON.stringify(gemerkt)); } catch { /* dann eben nur für heute */ }
}

const ui = createUI({ name: HUND_NAME.trim(), weihnachten: saison, ruhig });
const sound = createSound();

let ton = gemerkt.ton !== false;
// Die eigene Deko-Wahl gilt nur für die Jahreszeit, in der sie getroffen wurde
let deko = gemerkt.dekoSaison === saison && typeof gemerkt.deko === 'boolean' ? gemerkt.deko : saison;
let lichtWahl = null; // null = echte Uhrzeit, sonst feste Stunde
sound.setMuted(!ton);

let q = params.get('q');
if (q !== 'hoch' && q !== 'niedrig') {
  const kerne = navigator.hardwareConcurrency || 4;
  const speicher = navigator.deviceMemory || 8;
  q = beruehrung && (kerne <= 4 || speicher <= 3) ? 'niedrig' : 'hoch';
}

let welt = null; // { THREE, renderer, scene, room, dog, kamera, ... }
let lauf = 0; // zählt Startversuche, damit alte Versuche nichts mehr anfassen
let kontextUhr = 0;

const FEHLER_TEXT = {
  webgl: 'Dieses Gerät kann das bewegte Bild gerade nicht zeigen. Versuch es bitte mit einem anderen Gerät oder einem anderen Browser.',
  laden: 'Das bewegte Bild konnte nicht geladen werden. Vielleicht ist das Internet gerade langsam.',
};

function webglDa() {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2');
    if (!gl) return false;
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return true;
  } catch { return false; }
}

function abbauen() {
  if (!welt) return;
  const w = welt;
  welt = null;
  cancelAnimationFrame(w.raf);
  w.abmelden.abort();
  w.kamera?.controls.dispose();
  w.scene.traverse((o) => {
    o.geometry?.dispose();
    [].concat(o.material || []).forEach((m) => m.dispose());
  });
  w.optik?.dispose();
  w.renderer.dispose();
  w.renderer.domElement.remove();
}

function scheitern(art, e) {
  console.error(e);
  sound.setPanting(false);
  abbauen();
  ui.fehler(FEHLER_TEXT[art], () => { ui.karteZurueck(); start(); });
}

async function start() {
  const nr = ++lauf;
  clearTimeout(kontextUhr);
  ui.fortschritt(0);
  if (!webglDa()) return scheitern('webgl', new Error('WebGL fehlt'));

  // Ein zweiter Versuch bekommt eine neue Adresse, damit kein gemerkter Fehlschlag zurückkommt
  const v = nr > 1 ? `?v=${nr}` : '';
  let module;
  try {
    module = await Promise.all([
      import('three'),
      import('three/addons/controls/OrbitControls.js'),
      import(`${stub === '1' ? '../tools/stub-' : './'}room.js${v}`),
      import(`${stub ? '../tools/stub-' : './'}dog.js${v}`),
    ]);
  } catch (e) { return nr === lauf && scheitern('laden', e); }
  if (nr !== lauf) return;
  const [THREE, { OrbitControls }, { createRoom }, { loadDog }] = module;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  } catch (e) { return scheitern('webgl', e); }
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap; // PCFSoft gibt es in r186 nicht mehr, PCF ist dort weich
  buehne.append(renderer.domElement);

  const w = {
    THREE, renderer, scene: new THREE.Scene(), room: null, dog: null, kamera: null, optik: null, raf: 0,
    fokus: new THREE.Vector3(), kopf: new THREE.Vector3(),
    abmelden: new AbortController(), t: 0, letzte: 0,
    pixel: Math.min(devicePixelRatio || 1, q === 'hoch' ? 2 : 1.5),
    mess: { n: 0, summe: 0, warte: 30 },
  };
  welt = w;

  try {
    w.room = createRoom({ THREE, scene: w.scene, renderer, quality: q });
    eingaben(w);
    w.kamera = createKamera({ THREE, OrbitControls, element: renderer.domElement, ruhig });
    w.optik = createOptik({ THREE, renderer, quality: q });
    groesse();
    w.room.setChristmas(deko);
    lichtStellen();
    window.__app = { room: w.room, dog: null, camera: w.kamera.camera, controls: w.kamera.controls, optik: w.optik, renderer, scene: w.scene, ui, sound };
    schleifeAn();

    w.dog = await loadDog({
      THREE, scene: w.scene, renderer, url: MODELL, room: w.room, quality: q,
      onProgress: (p) => { if (welt === w) ui.fortschritt(p); },
    });
    if (welt !== w) return;
    hundVerbinden(w.dog);
    // Ein Bild sofort zeichnen: Die Shader stehen dann, bevor die Karte aufgeht, auch im verdeckten Fenster
    w.room.update(0.016, 0);
    w.dog.update(0.016, 0);
    w.kamera.update(0.016, w.dog, false);
    zeichnen(w, 0.016);
  } catch (e) { return nr === lauf && scheitern('laden', e); }

  window.__app.dog = w.dog;
  ui.hundDa();
  if (probe || ui.offen) hinein(true);
}

function hundVerbinden(dog) {
  // Beim gehäuteten Netz veraltet die Hüllkugel mit jeder Pose, deshalb nie danach aussortieren
  if (dog.hitMesh.isSkinnedMesh) dog.hitMesh.boundingSphere = new welt.THREE.Sphere(new welt.THREE.Vector3(), Infinity);
  ['schritt', 'knabber', 'seufz'].forEach((n) => dog.on(n, () => sound.play(n)));
  dog.on('hecheln', (an) => sound.setPanting(an));
  dog.on('action', (n) => {
    ui.aktiv(n);
    // Der Hinweis bleibt nur, solange der Hund dasteht
    if (n !== 'steh') ui.hinweis(false);
    welt?.kamera?.setHaltung(n);
  });
}

function hinein(sofort) {
  ui.oeffnen(sofort);
  ui.hinweis(!gemerkt.gestreichelt);
  eingabeZeit = performance.now();
  tu('steh');
}

/* ---------- Kommandos ---------- */
let eingabeZeit = performance.now();
let ruheSchritt = 0;
let ruhePause = 45000;

function tu(name, vonSelbst = false) {
  const dog = welt?.dog;
  if (!dog) return;
  if (!vonSelbst) lebt();
  Promise.resolve()
    .then(() => dog.do(name))
    .catch((e) => {
      console.error(e);
      ui.sagen('Das hat nicht geklappt. Bitte noch einmal drücken.');
    });
}
function lebt() {
  eingabeZeit = performance.now();
  ruheSchritt = 0;
  ruhePause = 45000;
}
// Ohne Eingabe wird der Hund von selbst ruhig: sitzen, liegen, schlafen
const RUHE = ['sitz', 'platz', 'schlaf'];
function eigenleben(jetzt) {
  const dog = welt?.dog;
  if (!dog || !ui.offen || dog.state.asleep || dog.state.walking) return;
  if (ruheSchritt >= RUHE.length || jetzt - eingabeZeit < ruhePause) return;
  tu(RUHE[ruheSchritt++], true);
  eingabeZeit = jetzt;
  ruhePause = 40000 + Math.random() * 30000;
}

ui.knoepfe.forEach((b, name) => b.addEventListener('click', () => tu(name)));
document.getElementById('los').addEventListener('click', () => {
  sound.unlock();
  hinein(false);
  ui.knoepfe.get('sitz').focus({ preventScroll: true });
});
addEventListener('keydown', (e) => {
  if (!ui.offen || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
  const k = KOMMANDOS[Number(e.key) - 1];
  if (!k) return;
  sound.unlock();
  tu(k.name);
});
addEventListener('pointerdown', () => { if (ui.offen) sound.unlock(); }, true);

/* ---------- Schalter ---------- */
const uhrzeit = () => { const d = heute(); return d.getHours() + d.getMinutes() / 60; };
const istNacht = (h) => h < 7.5 || h >= 17;
function lichtStellen() {
  const h = lichtWahl ?? uhrzeit();
  welt?.room?.setDaylight(h);
  ui.lichtZeigen(istNacht(h), lichtWahl !== null);
}
setInterval(() => { if (lichtWahl === null && !document.hidden) lichtStellen(); }, 60000);

ui.tonZeigen(ton);
ui.dekoZeigen(deko);
ui.lichtZeigen(istNacht(uhrzeit()), false);

ui.schalter.ton.addEventListener('click', () => {
  ton = !ton;
  sound.unlock();
  sound.setMuted(!ton);
  ui.tonZeigen(ton);
  ui.sagen(ton ? 'Der Ton ist an.' : 'Der Ton ist aus.');
  merken({ ton });
});
ui.schalter.licht.addEventListener('click', () => {
  lichtWahl = lichtWahl === null ? (istNacht(uhrzeit()) ? 12 : 21.5) : null;
  lichtStellen();
  ui.sagen(lichtWahl === null ? 'Das Licht folgt wieder der Uhr.' : lichtWahl === 12 ? 'Jetzt ist es hell in der Stube.' : 'Jetzt ist es Abend in der Stube.');
});
ui.schalter.deko.addEventListener('click', () => {
  deko = !deko;
  welt?.room?.setChristmas(deko);
  ui.dekoZeigen(deko);
  ui.sagen(deko ? 'Die Weihnachtsdeko hängt.' : 'Die Weihnachtsdeko ist weggeräumt.');
  merken({ deko, dekoSaison: saison });
});

/* ---------- Streicheln, Drehen, Antippen ---------- */
function eingaben(w) {
  const el = w.renderer.domElement;
  const { signal } = w.abmelden;
  const { THREE } = w;
  const strahl = new THREE.Raycaster();
  const maus = new THREE.Vector2();
  const punkt = new THREE.Vector3();
  const ebene = new THREE.Plane(new THREE.Vector3(0, 0, 1), -11);
  const bettEbene = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);

  let streichelt = false; // Finger hat auf dem Hund angesetzt
  let finger = null; // Zeiger, der gerade drückt
  let start = null;
  let offenerZug = null; // letzte Bewegung, wird einmal pro Bild ausgewertet
  let letzterOrt = null;
  let blickZeit = -1e9;

  const zielen = (x, y) => {
    const r = el.getBoundingClientRect();
    maus.set(((x - r.left) / r.width) * 2 - 1, -((y - r.top) / r.height) * 2 + 1);
    strahl.setFromCamera(maus, w.kamera.camera);
  };
  const treffer = (o, tief = false) => (o ? strahl.intersectObject(o, tief)[0] : undefined);

  function streicheln(x, y) {
    zielen(x, y);
    const h = w.dog && treffer(w.dog.hitMesh);
    if (!h) { letzterOrt = null; return false; }
    if (letzterOrt) {
      const weg = Math.hypot(x - letzterOrt.x, y - letzterOrt.y);
      if (weg < 3) return true;
      w.dog.pet(h.point);
      ui.herz(x, y);
      gestreichelt += weg;
      lebt();
      if (gestreichelt > 60 && !gemerkt.gestreichelt) {
        ui.hinweis(false);
        merken({ gestreichelt: true });
      }
    }
    letzterOrt = { x, y };
    return true;
  }

  function antippen(x, y) {
    zielen(x, y);
    const liste = [
      ['hund', w.dog && treffer(w.dog.hitMesh)],
      ['giraffe', treffer(w.room.toy, true)],
    ].filter((e) => e[1]);
    const { bed } = w.room;
    bettEbene.constant = -bed.topY;
    if (strahl.ray.intersectPlane(bettEbene, punkt)) {
      const dx = (punkt.x - bed.center.x) / bed.rx;
      const dz = (punkt.z - bed.center.z) / bed.rz;
      if (dx * dx + dz * dz < 1) liste.push(['schlaf', { distance: strahl.ray.origin.distanceTo(punkt), point: punkt }]);
    }
    if (!liste.length) return;
    liste.sort((a, b) => a[1].distance - b[1].distance);
    // Die Giraffe liegt im Bett, deshalb gewinnt sie gegen die Bettfläche
    let wahl = liste[0];
    if (wahl[0] === 'schlaf') wahl = liste.find((e) => e[0] === 'giraffe') || wahl;
    if (wahl[0] === 'hund') { w.dog.pet(wahl[1].point); ui.herz(x, y); }
    else tu(wahl[0]);
  }

  // Vor OrbitControls anmelden: Wer auf dem Hund ansetzt, dreht nicht
  el.addEventListener('pointerdown', (e) => {
    if (!ui.offen || !w.dog) return;
    lebt();
    if (finger !== null) return;
    finger = e.pointerId;
    start = { x: e.clientX, y: e.clientY, t: performance.now() };
    letzterOrt = null;
    zielen(e.clientX, e.clientY);
    streichelt = e.button === 0 && !!treffer(w.dog.hitMesh);
    if (streichelt) {
      w.kamera.controls.enabled = false;
      try { el.setPointerCapture(e.pointerId); } catch { /* Zeiger schon weg */ }
      letzterOrt = { x: e.clientX, y: e.clientY };
    }
    el.classList.toggle('streichelt', streichelt);
  }, { capture: true, signal });

  el.addEventListener('pointermove', (e) => {
    if (finger !== null && e.pointerId !== finger) return;
    offenerZug = { x: e.clientX, y: e.clientY, schwebt: finger === null };
  }, { signal });

  const los = (e) => {
    if (e.pointerId !== finger) return;
    const kurz = start && performance.now() - start.t < 600 && Math.hypot(e.clientX - start.x, e.clientY - start.y) < 10;
    finger = null;
    streichelt = false;
    letzterOrt = null;
    w.kamera.controls.enabled = true;
    el.classList.remove('streichelt');
    if (kurz && e.type === 'pointerup' && e.button === 0) antippen(e.clientX, e.clientY);
  };
  el.addEventListener('pointerup', los, { signal });
  el.addEventListener('pointercancel', los, { signal });
  el.addEventListener('pointerleave', () => { if (finger === null) { letzterOrt = null; blickZeit = -1e9; } }, { signal });

  // Einmal pro Bild: Streicheln auswerten, Blickziel setzen
  w.eingabenAuswerten = (jetzt) => {
    if (!w.dog || !ui.offen) return;
    if (offenerZug) {
      const { x, y, schwebt } = offenerZug;
      offenerZug = null;
      if (streichelt || schwebt) {
        const drauf = streicheln(x, y);
        if (schwebt) el.classList.toggle('drauf', drauf);
      } else zielen(x, y);
      if (strahl.ray.intersectPlane(ebene, punkt)) {
        w.dog.lookAt(punkt);
        blickZeit = jetzt;
      }
    } else if (jetzt - blickZeit > 3500) {
      w.dog.lookAt(w.kamera.camera.position);
    }
  };

  el.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    if (welt !== w) return;
    schleifeAus();
    ui.pause(true);
    kontextUhr = setTimeout(() => { ui.pause(false); scheitern('webgl', new Error('WebGL-Kontext verloren')); }, 8000);
  }, { signal });
  el.addEventListener('webglcontextrestored', () => {
    clearTimeout(kontextUhr);
    ui.pause(false);
    if (welt === w) schleifeAn();
  }, { signal });
}
let gestreichelt = 0;

/* ---------- Schleife ---------- */
function schleifeAn() {
  const w = welt;
  if (!w || document.hidden) return;
  cancelAnimationFrame(w.raf);
  w.letzte = 0;
  w.raf = requestAnimationFrame(bild);
}
function schleifeAus() { if (welt) cancelAnimationFrame(welt.raf); }

// Scharf gestellt wird zwischen Kopf und Körper, ohne Hund auf die Bildmitte
function zeichnen(w, dt) {
  if (w.dog) {
    w.fokus.copy(w.dog.object.position).setY(2.2);
    w.fokus.add(w.dog.headPosition(w.kopf)).multiplyScalar(0.5);
  } else w.fokus.copy(w.kamera.controls.target);
  w.optik.render(w.scene, w.kamera.camera, w.fokus, dt);
}

function bild(jetzt) {
  const w = welt;
  if (!w) return;
  w.raf = requestAnimationFrame(bild);
  const roh = w.letzte ? (jetzt - w.letzte) / 1000 : 0.016;
  w.letzte = jetzt;
  const dt = Math.min(Math.max(roh, 0), 0.05);
  w.t += dt;
  try {
    w.eingabenAuswerten(jetzt);
    eigenleben(performance.now());
    w.room.update(dt, w.t);
    w.dog?.update(dt, w.t);
    const schlaeft = !!w.dog?.state.asleep;
    if (schlaeft && !w.schlief) ui.sagen(ui.satz('schläft im Körbchen.'));
    w.schlief = schlaeft;
    w.kamera.update(dt, w.dog, ui.offen);
    zeichnen(w, dt);
    w.fehler = 0;
  } catch (e) {
    // Ein einzelner Aussetzer darf das Bild nicht anhalten, Dauerfehler schon
    w.fehler = (w.fehler || 0) + 1;
    if (w.fehler === 1) console.error(e);
    if (w.fehler > 30) scheitern('laden', e);
    return;
  }
  if (w.dog) messen(w, roh);
}

// Bildrate messen und stufenweise sparen: Auflösung bis 1.5, dann die Optik, dann weiter die Auflösung
const STUFEN = [1.5, 1.25, 1, 0.8];
function messen(w, roh) {
  const m = w.mess;
  if (roh > 0.4) return;
  if (m.warte > 0) { m.warte--; return; }
  m.summe += roh;
  if (++m.n < 50) return;
  const mittel = m.summe / m.n;
  m.n = 0;
  m.summe = 0;
  if (mittel < 1 / 38) return;
  if (w.optik.an && w.pixel <= STUFEN[0] + 0.01) {
    w.optik.an = false;
    m.warte = 30; // die Shader werden dabei einmal neu übersetzt
    return;
  }
  const naechste = STUFEN.find((s) => s < w.pixel - 0.01);
  if (!naechste) return;
  w.pixel = naechste;
  m.warte = 20;
  groesse();
}

function groesse() {
  const w = welt;
  if (!w?.kamera) return;
  const b = Math.max(innerWidth, 1);
  const h = Math.max(innerHeight, 1);
  const { oben, unten } = ui.raender();
  w.renderer.setPixelRatio(w.pixel);
  w.renderer.setSize(b, h);
  w.optik?.setSize(b, h, w.pixel);
  w.kamera.layout(b, h, oben, unten);
}
addEventListener('resize', groesse);
document.fonts?.ready.then(groesse);

document.addEventListener('visibilitychange', () => {
  sound.pause(document.hidden);
  if (document.hidden) schleifeAus();
  else { lebt(); lichtStellen(); schleifeAn(); }
});

start();

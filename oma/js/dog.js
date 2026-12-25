// Omas Hund: lädt das Modell und erweckt es zum Leben (Haltungen, Laufen, Blick, Atem, Kommandos).
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { baueFell, baueGlatt, baueAuge, baueTasthaare } from './fell.js';
import { kapseln } from './schatten.js';
import { kerneBerechnen, kapselMessen, BEINKAPSELN } from './fleisch.js';
import { POSE, WEGE, BOGEN, LAGE, GROESSE, RUHE } from './haltung.js';

const PLATZ = { x: 0, z: 4.6 };
const SEITEN = ['L', 'R'], BEINE = ['vl', 'vr', 'hl', 'hr'];
const ABBRUCH = Symbol('abgelöst');
const klemm = (x, a, b) => Math.min(b, Math.max(a, x));
const weich = (u) => u * u * u * (u * (u * 6 - 15) + 10);
const stufe = (a, b, x) => { const t = klemm((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const winkel = (a) => Math.atan2(Math.sin(a), Math.cos(a));
const naeher = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

// Das GLB steckt als Base64 in einer .js-Datei, weil öffentliche claude.ai-Links keine .glb ausliefern.
// fetch statt import, damit der Ladefortschritt stimmt; import ist die Rückfallebene.
async function modellLaden(url, melden) {
  const adresse = new URL(url, document.baseURI).href;
  let text;
  try {
    const r = await fetch(adresse);
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    const leser = r.body.getReader(), teile = [];
    for (let n = 0; ;) {
      const { done, value } = await leser.read();
      if (done) break;
      teile.push(value); n += value.length; melden(Math.min(.97, n / 1.40e6));
    }
    text = (await new Blob(teile).text()).match(/"([A-Za-z0-9+/=]+)"/)?.[1];
    if (!text) throw new Error('kein Modell in der Datei');
  } catch (e) {
    console.warn('Modell: zweiter Ladeweg', e);
    text = (await import(adresse)).default;
  }
  return Uint8Array.from(atob(text), (c) => c.charCodeAt(0)).buffer;
}

async function fellBild(THREE, renderer, modell, name, farbraum) {
  const t = await new THREE.TextureLoader().loadAsync(new URL(`../img/${name}`, new URL(modell, document.baseURI)).href).catch(() => { throw new Error(`Fellbild fehlt: ${name}`); });
  t.colorSpace = farbraum; t.flipY = false; t.anisotropy = Math.min(8, renderer?.capabilities?.getMaxAnisotropy?.() || 1); return t;
}

export async function loadDog({ THREE, scene, renderer, url, room, quality = 'hoch', onProgress = () => {} }) {
  if (!room || typeof room.groundHeight !== 'function') throw new Error('loadDog: room.groundHeight fehlt');
  const V3 = THREE.Vector3, Q4 = THREE.Quaternion;
  const [daten, farbe, maske, ton] = await Promise.all([modellLaden(url, onProgress), fellBild(THREE, renderer, url, 'hund-farbe.jpg', THREE.SRGBColorSpace), fellBild(THREE, renderer, url, 'hund-maske.jpg', THREE.NoColorSpace), fellBild(THREE, renderer, url, 'hund-ton.jpg', THREE.SRGBColorSpace)]);
  const gltf = await new GLTFLoader().parseAsync(daten, '');
  const wurzel = new THREE.Group(); wurzel.name = 'hund'; wurzel.add(gltf.scene);
  const K = {}; gltf.scene.traverse((o) => { K[o.name] = o; });
  for (const n of ['fell', 'glatt', 'auge', 'becken', 'kopf']) if (!K[n]) throw new Error(`Hundemodell unvollständig: ${n}`);
  const uAtem = { value: 0 }; kerneBerechnen(THREE, K.fell, RUHE);
  baueFell(THREE, K.fell, { schalen: quality === 'hoch' ? 14 : 8, uAtem, farbe, maske, ton }); baueTasthaare(THREE, K.fell, K.kopf); baueGlatt(THREE, K.glatt); baueAuge(THREE, K.auge);
  scene.add(wurzel);

  // ------------------------------------------------------------ Kapseln für den Nahschatten [Knochen, Anfang, Ende, Radius] in Ruhelage
  const KAPSEL = [['brust', [0, 2.95, .85], [0, 3.0, .05], .52], ['ruecken1', [0, 3.05, -.45], [0, 3.08, -1.0], .44], ['becken', [0, 3.08, -1.35], [0, 3.1, -1.8], .44], ['hals1', [0, 3.5, 1.35], [0, 3.95, 1.62], .33], ['kopf', [0, 4.45, 2.0], [0, 4.25, 2.95], .27]];
  for (const [s, f] of [['L', 1], ['R', -1]]) KAPSEL.push(['oberarm' + s, [.40 * f, 2.6, 1.2], [.43 * f, 2.1, .86], .17], ['unterarm' + s, [.44 * f, 1.95, .82], [.42 * f, .7, .95], .12], ['pfoteV' + s, [.42 * f, .6, .95], [.42 * f, .14, 1.12], .11], ['schenkel' + s, [.44 * f, 2.8, -1.6], [.46 * f, 2.2, -1.2], .24], ['unterschenkel' + s, [.46 * f, 2.0, -1.25], [.45 * f, 1.05, -1.98], .12], ['mittelfuss' + s, [.45 * f, .95, -2.02], [.45 * f, .14, -1.82], .10]);
  const kapselTeile = KAPSEL.map(([n, a, b, r], i) => {
    const inv = K.fell.skeleton.boneInverses[K.fell.skeleton.bones.indexOf(K[n])], m = BEINKAPSELN.includes(i) ? kapselMessen(THREE, K.fell, n, a, b) : { a: new V3(...a), b: new V3(...b), ra: r, rb: r };
    return { k: K[n], a: m.a.applyMatrix4(inv), b: m.b.applyMatrix4(inv), ra: m.ra, rb: m.rb };
  });
  const kv = new V3();
  function kapselnSetzen() {
    wurzel.updateMatrixWorld(true);
    kapselTeile.forEach((e, i) => { const A = kapseln.uKapA.value[i], B = kapseln.uKapB.value[i]; kv.copy(e.a).applyMatrix4(e.k.matrixWorld); A.x = kv.x; A.y = kv.y; A.z = kv.z; A.w = e.ra; B.w = e.rb; kv.copy(e.b).applyMatrix4(e.k.matrixWorld); B.x = kv.x; B.y = kv.y; B.z = kv.z; });
  }

  // ------------------------------------------------------------ Hilfskörper fürs Streicheln
  const hitMesh = baueHitMesh(THREE, K); K.fell.parent.add(hitMesh);

  // ------------------------------------------------------------ Zustand
  const cur = Float64Array.from(POSE.steh), von = Float64Array.from(cur), nach = Float64Array.from(cur), bogen = new Float64Array(GROESSE);
  const ort = { x: PLATZ.x, z: PLATZ.z, w: 0 };
  let u = 1, dauer = 1, haltung = 'steh', auftrag = 0, zeit = 0;
  let warten = [];                                  // offene Schritte: { art, bis, fertig }
  const gang = { an: false, x: 0, z: 0, w: 0, v: 0, om: 0, ph: 0, tempo: 5, g: 0, fuss: BEINE.map(() => ({ ort: new V3(), von: new V3(), schwung: false, kipp: 0 })) };
  const state = { action: 'steh', walking: false, asleep: false };
  const leben = { blinz: 2, lid: 1, wonne: 0, wedel: 0, atem: 0, blickY: 0, blickP: 0, schief: 0, schiefZiel: 0, naechstesOhr: 3, ohrL: 0, ohrR: 0, hechel: 0, hechelt: false, kau: 0, leck: 0, schuettel: 0, kratz: 0, zufallBlick: new V3(), zufallBis: 0, seufz: 6 };
  const blickZiel = new V3(); let hatZiel = false; const streichel = { p: new V3(), staerke: 0 };
  const horcher = {}; const melde = (e, v) => (horcher[e] || []).forEach((f) => { try { f(v); } catch (err) { console.error(err); } });

  // ------------------------------------------------------------ Knochenrechnung (alles im Hunderaum)
  const v = (a) => new V3(...a), R = {}; for (const [n, p] of Object.entries(RUHE)) R[n] = v(p);
  const X = new V3(1, 0, 0), eul = new THREE.Euler(0, 0, 0, 'YXZ');
  const dreh = (q, i, dp = 0, dy = 0, dr = 0) => q.setFromEuler(eul.set(cur[i] + dp, cur[i + 1] + dy, cur[i + 2] + dr, 'YXZ'));
  const pos = {}, abs = {}; for (const n of ['becken', 'ruecken1', 'ruecken2', 'brust', 'hals1', 'hals2', 'kopf']) { pos[n] = new V3(); abs[n] = new Q4(); }
  const ql = new Q4(), qi = new Q4(), qz = new Q4(), t1 = new V3(), t2 = new V3(), t3 = new V3(), t4 = new V3(), t5 = new V3(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4();
  const boden = (x, z) => { const c = Math.cos(ort.w), s = Math.sin(ort.w); return room.groundHeight(ort.x + x * c + z * s, ort.z - x * s + z * c); };
  const inWelt = (o, x, z) => { const c = Math.cos(ort.w), s = Math.sin(ort.w); return o.set(ort.x + x * c + z * s, 0, ort.z - x * s + z * c); };
  const ausWelt = (o, p) => { const c = Math.cos(ort.w), s = Math.sin(ort.w), dx = p.x - ort.x, dz = p.z - ort.z; return o.set(dx * c - dz * s, 0, dx * s + dz * c); };

  const kette = [['ruecken1', 'becken'], ['ruecken2', 'ruecken1'], ['brust', 'ruecken2'], ['hals1', 'brust'], ['hals2', 'hals1'], ['kopf', 'hals2']].map(([n, e]) => [n, e, K[n].position.clone()]);
  const gelenke = {};
  for (const [vorn, namen, pol] of [[true, ['oberarm', 'unterarm', 'pfoteV', 'zehenV'], -1], [false, ['schenkel', 'unterschenkel', 'mittelfuss', 'zehenH'], 1]]) for (const s of SEITEN) {
    const p = namen.map((n) => R[n].clone().multiply(new V3(s === 'L' ? 1 : -1, 1, 1)));
    const o = p[1].clone().sub(p[0]), w = p[2].clone().sub(p[1]), d = p[2].clone().sub(p[0]).normalize();
    const quer = new V3(0, 0, pol); quer.addScaledVector(d, -quer.dot(d)).normalize(); const nr = d.clone().cross(quer).normalize();
    gelenke[(vorn ? 'v' : 'h') + s.toLowerCase()] = { vorn, s, p, l1: o.length(), l2: w.length(), fuss: p[3].clone().sub(p[2]), b1: basis(o, nr).invert(), b2: basis(w, nr).invert(), k: namen.map((n) => K[n + s]) };
  }
  function basis(d, n) { const a = d.clone().normalize(), c = n.clone().addScaledVector(a, -n.dot(a)).normalize(); return new THREE.Matrix4().makeBasis(a, c, a.clone().cross(c)); }
  const ax = new V3(), nx = new V3(), cx = new V3();
  function setzeBasis(m, d, n) { ax.copy(d).normalize(); nx.copy(n).addScaledVector(ax, -n.dot(ax)).normalize(); cx.crossVectors(ax, nx); return m.makeBasis(ax, nx, cx); }

  // Bodenhöhe unter Becken und Brust, zeitlich geglättet: an der Bettkante steigt der Körper weich statt zu hüpfen
  const grund = { b: null, f: 0 };
  function grundFolgen(dt) {
    const i = LAGE.bp, b = boden(cur[i], cur[i + 2]), f = boden(cur[i] * .5, cur[i + 2] + 2.85);
    if (grund.b === null) { grund.b = b; grund.f = f; } else { grund.b = naeher(grund.b, b, 9, dt); grund.f = naeher(grund.f, f, 9, dt); }
  }

  function rumpf() {
    if (grund.b === null) grundFolgen(0);
    const i = LAGE.bp, gB = grund.b, gF = grund.f, an = 1 - klemm(Math.abs(cur[LAGE.br + 2]), 0, 1);
    const neig = -Math.atan2(gF - gB, 2.9) * an, g = gang.g, ph = gang.ph * Math.PI * 2;
    pos.becken.set(cur[i], cur[i + 1] + gB + g * .045 * Math.sin(ph * 2), cur[i + 2]);
    dreh(abs.becken, LAGE.br, neig, g * .05 * Math.sin(ph), g * .045 * Math.sin(ph + 1));
    const bieg = leben.bieg * g; let kipp = [0, 0, 0];
    kette.forEach(([n, e, versatz], j) => {
      pos[n].copy(versatz).applyQuaternion(abs[e]).add(pos[e]);
      let p = 0, y = 0, r = 0;
      if (j < 3) { y = bieg - g * .035 * Math.sin(ph); r = -g * .03 * Math.sin(ph + 1); }
      if (j === 3 || j === 4) { y = leben.blickY * .30 * cur[LAGE.blick]; p = leben.blickP * .16 * cur[LAGE.blick]; }
      if (j === 5) r = leben.schief;
      abs[n].copy(abs[e]).multiply(dreh(ql, LAGE[['r1', 'r2', 'ch', 'h1', 'h2', 'k'][j]], p, y, r));
    });
    // Kopf auf das Blickziel ausrichten
    const w = cur[LAGE.blick]; if (w > .001) {
      const f = t1.set(0, 0, 1).applyQuaternion(abs.brust), by = Math.atan2(f.x, f.z);
      qz.setFromEuler(eul.set(leben.blickP + cur[LAGE.blick + 1] + leben.kau * .05 * Math.sin(zeit * 17), by + leben.blickY + leben.schuettel * .5 * Math.sin(zeit * 21), leben.schief + cur[LAGE.k + 2] + leben.schuettel * .3 * Math.sin(zeit * 21 + 1), 'YXZ'));
      abs.kopf.slerp(qz, w);
    }
  }
  // Hautpunkte an Rumpf und Kopf: was davon unter den Boden geriete, hebt den Körper bzw. den Hals an
  const proben = (() => {
    const g = K.fell.geometry, p = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, B = K.fell.skeleton, liste = { rumpf: [], kopf: [] }, q = new V3();
    const zu = { becken: 'rumpf', ruecken1: 'rumpf', ruecken2: 'rumpf', brust: 'rumpf', hals2: 'kopf', kopf: 'kopf', kiefer: 'kopf' };
    for (let i = 0; i < p.count; i++) {
      let m = 0, j = 0; for (let c = 0; c < 4; c++) if (W.getComponent(i, c) > m) { m = W.getComponent(i, c); j = J.getComponent(i, c); }
      const n = B.bones[j].name, art = zu[n]; if (!art || m < .55) continue; q.fromBufferAttribute(p, i);
      if (!liste[art].some((e) => e.r.distanceToSquared(q) < (art === 'kopf' ? .05 : .11))) liste[art].push({ n: n === 'kiefer' ? 'kopf' : n, r: q.clone(), v: q.clone().applyMatrix4(B.boneInverses[n === 'kiefer' ? B.bones.indexOf(K.kopf) : j]) });
    }
    return liste;
  })();
  const LUFT = .035;
  function tiefste(liste) { let d = 0; for (const e of liste) { t1.copy(e.v).applyQuaternion(abs[e.n]).add(pos[e.n]); const h = boden(t1.x, t1.z); d = Math.max(d, h + (h > .3 ? -.05 : LUFT) - t1.y); } return d; }   // in die Decke sinkt er etwas ein
  function vomBoden() {
    const d = tiefste(proben.rumpf); if (d > 0) for (const n in pos) pos[n].y += d;
    for (let i = 0; i < 3; i++) {
      const k = tiefste(proben.kopf); if (k < .004) break;
      const an = pos.hals1; t2.copy(pos.kopf).sub(an); const weit = Math.max(.6, Math.hypot(t2.x, t2.z) + .5); t3.set(-t2.z, 0, t2.x); if (t3.lengthSq() < 1e-6) t3.copy(X); ql.setFromAxisAngle(t3.normalize(), Math.min(.6, k / weit));
      for (const n of ['hals2', 'kopf']) pos[n].sub(an).applyQuaternion(ql).add(an); for (const n of ['hals1', 'hals2', 'kopf']) abs[n].premultiply(ql);
    }
  }
  const lokal = (k, a, e) => k.quaternion.copy(qi.copy(e).invert()).multiply(a);

  const qO = new Q4(), qU = new Q4(), qF = new Q4(), qT = new Q4(), qS = new Q4(), ziel = new V3(), knoechel = new V3(), pol = new V3(), gel = new V3(), knie = new V3(), norm = new V3();
  const beine = BEINE.map(() => ({ ziel: new V3(), fuss: new Q4(), zehe: new Q4(), gel: new V3(), schulter: new Q4() }));
  const SPUR = .26;                                 // so weit bleibt jede Pfote auf ihrer Seite der Körpermitte
  function beinZiel(name, nr) {
    const G = gelenke[name], i = LAGE[name], an = cur[i + 5], koerper = G.vorn ? 'brust' : 'becken', ruhe = G.vorn ? R.brust : R.becken, elter = abs[koerper];
    qS.copy(elter); gel.copy(G.p[0]).sub(ruhe).applyQuaternion(elter).add(pos[koerper]);
    if (G.vorn) {                                   // Schulterblatt gleitet mit
      const sb = K['schulter' + G.s], sr = t5.copy(R.schulter); if (G.s === 'R') sr.x *= -1;
      const vorne = klemm((cur[i + 2] - 1.1 - (gang.g > .5 ? 0 : cur[LAGE.bp + 2] + 1.6)) * -.10, -.28, .28) * (1 - an);
      ql.setFromAxisAngle(X, vorne + cur[LAGE.sb + (G.s === 'L' ? 0 : 1)]); sb.quaternion.copy(ql); qS.multiply(ql);
      t2.copy(sr).sub(ruhe).applyQuaternion(elter).add(pos[koerper]); gel.copy(G.p[0]).sub(sr).applyQuaternion(qS).add(t2);
    }
    // Fußziel: am Boden oder am Körper befestigt
    let kipp = cur[i + 3]; const F = gang.fuss[nr];
    if (gang.an) { ausWelt(ziel, F.ort); ziel.x = nr % 2 ? Math.min(ziel.x, -SPUR) : Math.max(ziel.x, SPUR); ziel.y = F.ort.y; kipp = F.kipp; } else { ziel.set(cur[i], cur[i + 1], cur[i + 2]); ziel.y += boden(ziel.x, ziel.z) + (hub[nr] || 0); }
    qF.setFromAxisAngle(X, kipp); qT.setFromAxisAngle(X, cur[i + 4] + (gang.an ? kipp * .4 : 0));
    if (an > .001) {
      t3.set(cur[i], cur[i + 1], cur[i + 2]).sub(ruhe).applyQuaternion(elter).add(pos[koerper]); ziel.lerp(t3, an);
      qF.slerp(qz.copy(elter).multiply(ql.setFromAxisAngle(X, kipp)), an); qT.slerp(qz.copy(elter).multiply(ql.setFromAxisAngle(X, kipp + cur[i + 4])), an);
    }
    const B = beine[nr]; B.ziel.copy(ziel); B.fuss.copy(qF); B.zehe.copy(qT); B.gel.copy(gel); B.schulter.copy(qS);
  }
  // Pfoten halten Abstand: voneinander und vom Boden, auch mit Ferse und Zehenspitze (Bettkante, Rollen)
  const ENG = .80, PFOTE = .27, sohle = [new V3(0, -.09, .30), new V3(0, -.09, -.05)];
  function abstandHalten() {
    for (let a = 0; a < 4; a++) for (let b = a + 1; b < 4; b++) {
      const A = beine[a].ziel, C = beine[b].ziel; t1.copy(C).sub(A); const d = t1.length(); if (d >= PFOTE || d < 1e-4) continue;
      t1.multiplyScalar((PFOTE - d) / d / 2); A.sub(t1); C.add(t1);
    }
    beine.forEach((B, i) => {                       // ein Bein faltet sich nur so weit, wie Ober- und Unterschenkel Platz haben
      const G = gelenke[BEINE[i]], m = G.vorn ? .62 : ENG; t1.copy(G.fuss).applyQuaternion(B.fuss).multiplyScalar(-1).add(B.ziel).sub(B.gel); const d = t1.length(); if (d < m && d > 1e-3) B.ziel.addScaledVector(t1, (m - d) / d);
    });
    beine.forEach((B, i) => {
      const G = gelenke[BEINE[i]]; let hoch = boden(B.ziel.x, B.ziel.z) + .09 - B.ziel.y;
      for (const s of sohle) { t1.copy(s).applyQuaternion(B.zehe).add(B.ziel); hoch = Math.max(hoch, boden(t1.x, t1.z) + .01 - t1.y); }
      for (const l of [.5, 1]) { t1.copy(G.fuss).applyQuaternion(B.fuss).multiplyScalar(-l).add(B.ziel); hoch = Math.max(hoch, boden(t1.x, t1.z) + .13 - t1.y); }
      if (hoch > 0) B.ziel.y += hoch;
    });
  }
  function knieHeben(d, G, c) {                     // Knickrichtung so weit nach oben drehen, dass Knie oder Ellbogen nicht in den Boden taucht
    const h = G.l1 * Math.sqrt(1 - c * c), dick = G.vorn ? .24 : .34; if (h < .02) return;
    t4.copy(gel).addScaledVector(d, G.l1 * c).addScaledVector(pol, h); const fehlt = boden(t4.x, t4.z) + dick - t4.y; if (fehlt <= 0) return;
    t4.set(0, 1, 0).addScaledVector(d, -d.y); const l = t4.length(); if (l < .05) return; t4.multiplyScalar(1 / l);
    const ist = pol.dot(t4), soll = Math.min(.999, ist + fehlt / (h * l)); t5.copy(pol).addScaledVector(t4, -ist); if (t5.lengthSq() < 1e-6) return;
    pol.copy(t5.normalize()).multiplyScalar(Math.sqrt(1 - soll * soll)).addScaledVector(t4, soll);
  }
  function beinRechnen(name, nr) {
    const G = gelenke[name], i = LAGE[name], an = cur[i + 5], elter = abs[G.vorn ? 'brust' : 'becken'], B = beine[nr];
    ziel.copy(B.ziel); qF.copy(B.fuss); qT.copy(B.zehe); gel.copy(B.gel); qS.copy(B.schulter);
    knoechel.copy(G.fuss).applyQuaternion(qF).multiplyScalar(-1).add(ziel);
    pol.set(cur[i + 6], cur[i + 7], cur[i + 8]); if (an > .001) pol.lerp(t4.copy(pol).applyQuaternion(elter), an);
    const d = t3.copy(knoechel).sub(gel), D = klemm(d.length(), Math.abs(G.l1 - G.l2) + .03, G.l1 + G.l2 - .004); d.normalize();
    const c = klemm((G.l1 * G.l1 + D * D - G.l2 * G.l2) / (2 * G.l1 * D), -1, 1);
    pol.addScaledVector(d, -pol.dot(d)); if (pol.lengthSq() < 1e-6) pol.set(0, 1, 0).addScaledVector(d, -d.y); pol.normalize();
    knieHeben(d, G, c); norm.crossVectors(d, pol); knie.copy(gel).addScaledVector(d, G.l1 * c).addScaledVector(pol, G.l1 * Math.sqrt(1 - c * c)); knoechel.copy(gel).addScaledVector(d, D);
    qO.setFromRotationMatrix(setzeBasis(m1, t4.copy(knie).sub(gel), norm).multiply(G.b1));
    qU.setFromRotationMatrix(setzeBasis(m2, t4.copy(knoechel).sub(knie), norm).multiply(G.b2));
    lokal(G.k[0], qO, qS); lokal(G.k[1], qU, qO); lokal(G.k[2], qF, qU); lokal(G.k[3], qT, qF);
  }

  // Bewegliche Ketten (Rute, Ohren) legen sich auf den Boden oder die Decke, statt hineinzuragen
  const RUTE = [['rute1', 'rute2', .17], ['rute2', 'rute3', .14], ['rute3', 'rute4', .12], ['rute4', [0, .58, -.16], .10]];
  const OHREN = Object.fromEntries(SEITEN.map((s) => [s, [['ohr' + s, [s === 'L' ? .34 : -.34, .18, .16], .07]]]));
  const kq = new Q4(), kd = new Q4(), kp = new V3(), ke = new V3(), kz = new V3();
  function ausweichen(glieder, q0, p0) {
    qi.copy(q0); kq.copy(q0); kp.copy(p0);
    for (const [name, ende, dick] of glieder) {
      const k = K[name]; kp.add(t1.copy(k.position).applyQuaternion(kq)); kz.copy(typeof ende === 'string' ? K[ende].position : t2.set(...ende));
      kd.copy(kq).multiply(k.quaternion); ke.copy(kz).applyQuaternion(kd); const l = ke.length(), tief = boden(kp.x + ke.x, kp.z + ke.z) + dick - (kp.y + ke.y);
      if (tief > 0) {
        const y = Math.min(ke.y + tief, l * .97); let h = Math.hypot(ke.x, ke.z); if (h < .02 * l) { ke.z -= .1 * l; h = Math.hypot(ke.x, ke.z); }
        const f = Math.sqrt(l * l - y * y) / h; t2.set(ke.x * f, y, ke.z * f).normalize(); kd.premultiply(ql.setFromUnitVectors(ke.normalize(), t2));
        k.quaternion.copy(qz.copy(kq).invert()).multiply(kd); ke.copy(kz).applyQuaternion(kd);
      }
      kq.copy(kd);
    }
  }

  function knochenSetzen() {
    rumpf(); vomBoden();
    K.becken.position.copy(pos.becken); K.becken.quaternion.copy(abs.becken);
    for (const [n, e] of kette) lokal(K[n], abs[n], abs[e]);
    BEINE.forEach(beinZiel); abstandHalten(); BEINE.forEach(beinRechnen);
    // Rute, Ohren, Kiefer, Lider
    const r = LAGE.ru, amp = Math.min(cur[r + 3] * .55 + leben.wedel * .75, .85) * (state.asleep ? leben.wedel : 1);
    for (let i = 1; i <= 4; i++) K['rute' + i].rotation.set((i === 1 ? cur[r] : cur[r + 1]) , cur[r + 2] * (i === 1 ? 1 : .5) + amp * Math.sin(leben.wedelPh - i * .55) * (i === 1 ? .55 : .38), 0, 'YXZ');
    const o = LAGE.oh, zur = -.55 * leben.wonne; t1.set(0, -1, 0).applyQuaternion(qz.copy(abs.kopf).invert());   // wohin es im Kopf „nach unten“ geht
    const seite = (g) => (g < 0 ? .75 * g : .35 * g) + .7 * Math.max(0, t1.y), vor = .35 * klemm(t1.z, -.8, .8);
    K.ohrL.rotation.set(cur[o] + zur + leben.ohrL + vor, 0, cur[o + 1] - .30 * leben.wonne - leben.ohrL * .3 + seite(t1.x)); K.ohrR.rotation.set(cur[o + 2] + zur + leben.ohrR + vor, 0, -cur[o + 3] + .30 * leben.wonne + leben.ohrR * .3 - seite(-t1.x));
    ausweichen(RUTE, abs.becken, pos.becken); ausweichen(OHREN.L, abs.kopf, pos.kopf); ausweichen(OHREN.R, abs.kopf, pos.kopf);
    const wipp = gang.g * .10 * Math.sin(gang.ph * Math.PI * 4) + leben.schuettel * .5 * Math.sin(zeit * 21 + 2); K.ohrspitzeL.rotation.x = K.ohrspitzeR.rotation.x = wipp - leben.wonne * .15;
    const k = LAGE.ki, h = leben.hechel, auf = cur[k] + h * (.26 + .05 * Math.sin(zeit * 19)) + leben.kau * (.09 + .09 * Math.sin(zeit * 17)) + leben.leck * .10 + leben.maul;
    K.kiefer.rotation.x = auf;
    K.zunge.rotation.x = h * (.32 + .10 * Math.sin(zeit * 19 + 1)) - leben.leck * .7 * Math.sin(zeit * 9); K.zunge.position.z = zungeZ + h * .16 + leben.leck * .28 * (0.5 + .5 * Math.sin(zeit * 9)); K.zunge.position.y = zungeY + leben.leck * .16;
    const l = klemm(cur[LAGE.lid], 0, 1) * leben.lid * (1 - .55 * leben.wonne);
    for (const s of SEITEN) { const aus = s === 'L' ? .37 : -.37; K['lidO' + s].rotation.set(-.38 * l + .10 * (1 - l), aus, 0, 'YXZ'); K['lidU' + s].rotation.set(.40 * l + .02, aus, 0, 'YXZ'); K['auge' + s].rotation.set(leben.augeP, leben.augeY, 0); const g = .91 + .09 * Math.min(1, l * 2.5); K['lidO' + s].scale.setScalar(g); K['lidU' + s].scale.setScalar(g); K['auge' + s].scale.setScalar(g); }
  }
  const zungeZ = K.zunge.position.z, zungeY = K.zunge.position.y; const hub = [0, 0, 0, 0];
  Object.assign(leben, { bieg: 0, wedelPh: 0, augeY: 0, augeP: 0, maul: 0, maulZiel: 0 });

  // ------------------------------------------------------------ Laufen
  const versatz = [.50, .02, 0, .52], heim = [[.40, 1.12], [-.40, 1.12], [.42, -1.80], [-.42, -1.80]];
  function gangStart() {
    if (gang.an) return; gang.an = true; gang.da = false; gang.v = 0; gang.om = 0; gang.ph = .02;
    BEINE.forEach((n, i) => { const F = gang.fuss[i], c = LAGE[n]; inWelt(F.ort, cur[c], cur[c + 2]); F.ort.y = room.groundHeight(F.ort.x, F.ort.z) + .16; F.schwung = false; F.kipp = 0; F.von.copy(F.ort); });
  }
  function gangStopp() {
    if (!gang.an) return; gang.an = false;
    BEINE.forEach((n, i) => { const F = gang.fuss[i], c = LAGE[n]; ausWelt(t1, F.ort); cur[c] = t1.x; cur[c + 1] = Math.max(.16, F.ort.y - room.groundHeight(F.ort.x, F.ort.z)); cur[c + 2] = t1.z; cur[c + 3] = F.kipp; });
  }
  function gangSchritt(dt) {
    const dx = gang.x - ort.x, dz = gang.z - ort.z, weit = Math.hypot(dx, dz), da = gang.da = weit < (gang.da ? 1.2 : .5);
    let dw = winkel((da ? gang.w : Math.atan2(dx, dz)) - ort.w); if (da && gang.dreh) { dw += gang.dreh; if (Math.sign(dw) !== Math.sign(gang.dreh)) { dw = 0; gang.dreh = 0; } }
    const om = klemm(dw * 4.2, -3, 3), vz = da ? 0 : gang.tempo * Math.pow(Math.max(0, Math.cos(dw)), 2) * Math.min(1, weit / 1.6 + .12);
    gang.om = naeher(gang.om, om, 9, dt); gang.v = naeher(gang.v, vz, 7, dt);
    const dreh = gang.om * dt; ort.w += dreh; if (gang.dreh) gang.dreh = Math.abs(gang.dreh) > Math.abs(dreh) ? gang.dreh - dreh : 0;
    ort.x += Math.sin(ort.w) * gang.v * dt; ort.z += Math.cos(ort.w) * gang.v * dt;
    if (da && weit > 1e-3) { const zug = Math.min(weit, 1.8 * dt, weit * 5 * dt); ort.x += dx / weit * zug; ort.z += dz / weit * zug; }   // letzte Zentimeter seitlich ausgleichen
    const takt = 1.25 + gang.v * .22 + Math.abs(gang.om) * .18, D = .56; gang.ph += takt * dt;
    const c0 = ort.w, vx = Math.sin(c0) * gang.v, vzz = Math.cos(c0) * gang.v;
    gang.fuss.forEach((F, i) => {
      const ph = (gang.ph + versatz[i]) % 1, vorn = i < 2;
      if (ph < D) { if (F.schwung) { F.schwung = false; F.ort.y = room.groundHeight(F.ort.x, F.ort.z) + .16; melde('schritt'); } F.kipp = (vorn ? .30 : .42) * stufe(D * .55, D, ph) * Math.min(1, gang.v / 3); return; }
      if (!F.schwung) { F.schwung = true; F.von.copy(F.ort); }
      const s = (ph - D) / (1 - D), rest = (1 - s) * (1 - D) / takt, vorlauf = rest + D / takt * .5, a = ort.w + gang.om * vorlauf * .8, ca = Math.cos(a), sa = Math.sin(a), [hx, hz] = heim[i];
      let zx = ort.x + vx * vorlauf + hx * ca + hz * sa, zz = ort.z + vzz * vorlauf - hx * sa + hz * ca; const e = s * s * (3 - 2 * s);
      const bx = zx - room.bed.center.x, bz = zz - room.bed.center.z, bl = Math.hypot(bx, bz) || 1, ax = bx / bl, az = bz / bl;   // nicht dicht neben die steile Bettkante treten
      for (let j = 0; j < 7 && room.groundHeight(zx - ax * .30, zz - az * .30) - room.groundHeight(zx, zz) > .10; j++) { zx += ax * .09; zz += az * .09; }
      F.ort.x = F.von.x + (zx - F.von.x) * e; F.ort.z = F.von.z + (zz - F.von.z) * e;
      const y1 = room.groundHeight(zx, zz) + .16, unter = room.groundHeight(F.ort.x, F.ort.z) + .16;
      F.ort.y = Math.max(F.von.y + (y1 - F.von.y) * e, unter) + Math.sin(Math.PI * s) * (vorn ? .36 : .28) * (.6 + Math.min(1, gang.v / 4) * .5);
      F.kipp = Math.sin(Math.PI * Math.min(1, s * 1.15)) * (vorn ? 1.05 : .55) + (vorn ? .30 : .42) * (1 - stufe(0, .3, s)) * Math.min(1, gang.v / 3);
    });
    if (da && weit < .06 && Math.abs(dw) < .05 && Math.abs(gang.om) < .5 && gang.v < .6) erledige('gang');
  }

  // ------------------------------------------------------------ Schrittweise Kommandos
  function erledige(art) { const f = warten.filter((w) => w.art === art); warten = warten.filter((w) => w.art !== art); f.forEach((w) => w.fertig()); }
  const schritt = (nr, w) => new Promise((ok, nein) => { w.fertig = () => (nr === auftrag ? ok() : nein(ABBRUCH)); w.nr = nr; warten.push(w); });
  function blende(ziel, sek, a = '', b = '') {
    von.set(cur); nach.set(ziel); u = 0; dauer = Math.max(.05, sek); hubPlanen(); bogen.fill(0);
    const m = BOGEN[`${a} ${b}`] || BOGEN[`${b} ${a}`]; if (!m) return;
    const r = LAGE.br + 2, teil = klemm(Math.abs(von[r] - nach[r]) / Math.max(.05, Math.abs(POSE[a][r] - POSE[b][r])), 0, 1);      // mitten im Übergang umgekehrt: nur noch der Rest des Umwegs
    for (let i = 0; i < GROESSE; i++) bogen[i] = (m[i] - (POSE[a][i] + POSE[b][i]) / 2) * teil;
  }
  const hubMax = [0, 0, 0, 0];
  function hubPlanen() { BEINE.forEach((n, i) => { const c = LAGE[n], weit = Math.hypot(nach[c] - von[c], nach[c + 2] - von[c + 2]); hubMax[i] = nach[c + 5] > .5 || von[c + 5] > .5 ? 0 : Math.min(.30, weit * .26); }); }
  function machZeile(nr) {
    const z = {
      warte: (sek) => schritt(nr, { art: 'zeit', bis: zeit + sek }),
      async haltung(ziel, tempo = 1) {
        if (gang.an) { gangStopp(); haltung = 'steh'; blende(POSE.steh, .35); await schritt(nr, { art: 'blende' }); }
        if (haltung === ziel) { if (u < 1 || abweichung(ziel) > .02) { blende(POSE[ziel], .4); await schritt(nr, { art: 'blende' }); } return; }
        for (const n of weg(haltung, ziel)) { const d = WEGE[haltung][n] * tempo, vorher = haltung; haltung = n; blende(POSE[n], d, vorher, n); await schritt(nr, { art: 'blende' }); }
      },
      async gehe(x, zz, w, { tempo = 5, dreh = 0 } = {}) {
        if (Math.hypot(ort.x - x, ort.z - zz) < .25 && Math.abs(winkel(w - ort.w)) < .12 && !dreh) return;
        await z.haltung('steh', .85); Object.assign(gang, { x, z: zz, w, tempo, dreh }); gangStart(); await schritt(nr, { art: 'gang' });
        gangStopp(); haltung = 'steh'; blende(POSE.steh, .4); await schritt(nr, { art: 'blende' });
      },
      platz: (w = 0) => z.gehe(PLATZ.x, PLATZ.z, w),
    };
    return z;
  }
  const abweichung = (n) => { let m = 0; for (let i = 0; i < GROESSE; i++) m = Math.max(m, Math.abs(cur[i] - POSE[n][i])); return m; };
  function weg(a, b) { const offen = [[a]], da = new Set([a]); while (offen.length) { const p = offen.shift(), e = p[p.length - 1]; if (e === b) return p.slice(1); for (const n of Object.keys(WEGE[e])) if (!da.has(n)) { da.add(n); offen.push([...p, n]); } } throw new Error(`kein Übergang ${a} → ${b}`); }

  // Spielzeug und Leckerli
  const toy = room.toy, toyDaheim = room.toyHome; let toyOrt = 'daheim'; const toyFall = { v: 0, an: false };
  const maulPunkt = (o) => { wurzel.updateMatrixWorld(true); return K.kopf.localToWorld(o.set(0, -.16, 1.18)); };
  function toyNehmen() { K.kopf.attach(toy); toyOrt = 'maul'; leben.maulZiel = .20; leben.toyAn = 0; }
  function toyLegen(daheim) { scene.attach(toy); leben.maulZiel = 0; toyOrt = daheim ? 'daheim' : 'vorn'; toyFall.an = !daheim; toyFall.v = 0; if (daheim) { toy.position.copy(toyDaheim.position); toy.quaternion.copy(toyDaheim.quaternion); } }
  const keks = baueKeks(THREE); keks.visible = false; scene.add(keks); const wurf = { an: false, t: 0, von: new V3() };

  const inBett = () => Math.abs(ort.x - room.bed.center.x) < room.bed.rx && ort.z < room.bed.center.z + room.bed.rz + 1.2;
  async function schnapp(z, punkt) {              // Schnauze genau auf Höhe des Spielzeugs bringen
    const p = Float64Array.from(POSE.steh), a = POSE.steh, b = POSE.runter, merk = Float64Array.from(cur); let lo = 0, hi = 1.15;
    for (let i = 0; i < 14; i++) { const m = (lo + hi) / 2; for (let j = 0; j < GROESSE; j++) cur[j] = a[j] + (b[j] - a[j]) * m; knochenSetzen(); (maulPunkt(t1).y > punkt.y) ? lo = m : hi = m; for (let j = 0; j < GROESSE; j++) p[j] = cur[j]; }
    cur.set(merk); knochenSetzen(); haltung = 'runter'; leben.maulZiel = .42; blende(p, .6); await schritt(z.nr, { art: 'blende' });
  }

  const TUN = {
    async steh(z) { await z.platz(.35); await z.haltung('steh'); },
    async sitz(z) { await z.platz(.35); await z.haltung('sitz'); leben.wedel = Math.max(leben.wedel, .4); },
    async platz(z) { await z.platz(.75); await z.haltung('platz'); },
    async pfote(z) { await z.platz(.15); await z.haltung('pfote'); leben.wedel = .7; melde('freude', .6); for (let i = 0; i < 3; i++) { const c = LAGE.vr; von.set(cur); nach.set(POSE.pfote); nach[c + 1] += i % 2 ? .25 : -.12; u = 0; dauer = .28; await schritt(z.nr, { art: 'blende' }); } blende(POSE.pfote, .3); await z.warte(3.5); await z.haltung('sitz'); },
    async bauch(z) { await z.platz(1.05); await z.haltung('bauch'); leben.wedel = .8; melde('freude', .8); },
    async leckerli(z) {
      await z.platz(.35); await z.haltung('sitz'); hechelStopp(); keks.visible = true; wurf.an = true; wurf.t = 0; inWelt(wurf.von, .3, 6.5); wurf.von.y = 6.2; keks.position.copy(wurf.von); await z.warte(.55); leben.maulZiel = .45; await schritt(z.nr, { art: 'keks' });
      keks.visible = false; leben.maulZiel = 0; leben.wedel = 1; melde('freude', 1); leben.kauBis = zeit + 1.9; for (let i = 0; i < 4; i++) { melde('knabber'); await z.warte(.45); } leben.leckBis = zeit + 1.3; await z.warte(1.4);
    },
    async giraffe(z) {
      if (toyOrt === 'maul') toyLegen(false);
      scene.updateMatrixWorld(true); const p = toy.getWorldPosition(new V3()), dx = p.x - ort.x, dz = p.z - ort.z, w = Math.hypot(dx, dz) > 2 ? Math.atan2(dx, dz) : ort.w, ab = 3.05;
      const hin = toyOrt === 'daheim' ? Math.atan2(p.x - (-1.2), p.z - 4) : w;
      await z.gehe(p.x - Math.sin(hin) * ab, p.z - Math.cos(hin) * ab, hin); await schnapp(z, p); toyNehmen(); leben.wedel = 1; await z.warte(.2); await z.haltung('steh');
      await z.gehe(0, 3.8, .3); leben.schuettel = 1; await z.warte(1.1); await z.haltung('verbeug'); toyLegen(false); melde('freude', 1); await z.warte(.9); await z.haltung('sitz');
    },
    async schlaf(z) {
      if (toyOrt !== 'daheim') {
        if (toyOrt === 'vorn') { scene.updateMatrixWorld(true); const p = toy.getWorldPosition(new V3()), w = Math.atan2(p.x - ort.x, p.z - ort.z); await z.gehe(p.x - Math.sin(w) * 3.05, p.z - Math.cos(w) * 3.05, w); await schnapp(z, p); toyNehmen(); await z.haltung('steh'); }
        const h = toyDaheim.position, w = Math.atan2(h.x + 1.2, h.z - 4); await z.gehe(h.x - Math.sin(w) * 3.05, h.z - Math.cos(w) * 3.05, w); await schnapp(z, h); toyLegen(true); await z.haltung('steh');
      }
      const b = room.bed.center; await z.gehe(b.x + .35, b.z - .1, -Math.PI / 2, { tempo: 4, dreh: haltung === 'schlaf' ? 0 : Math.PI * 2 }); await z.haltung('schlaf'); melde('seufz'); leben.seufz = 7; state.asleep = true;
    },
  };
  function abbrechen() { const w = warten; warten = []; w.forEach((x) => x.fertig()); }
  async function tun(name) {
    const f = Object.hasOwn(TUN, name) ? TUN[name] : null; if (!f) { console.warn('Unbekanntes Kommando', name); return false; }
    if (name === state.action && (state.asleep || (warten.length && name !== 'leckerli'))) return true;
    const nr = ++auftrag; abbrechen(); state.asleep = false; state.action = name; wurf.an = false; keks.visible = false; leben.kauBis = 0; if (toyOrt === 'maul' && name === 'leckerli') toyLegen(false); if (toyOrt !== 'maul') leben.maulZiel = 0;
    melde('action', name); const z = machZeile(nr); z.nr = nr;
    try { await f(z); return true; } catch (e) { if (e === ABBRUCH) return false; console.error(e); return false; }
  }
  function hechelStopp() { if (leben.hechelt) { leben.hechelt = false; melde('hecheln', false); } }

  // ------------------------------------------------------------ Leben zwischen den Kommandos
  function lebe(dt) {
    const L = leben, schlaeft = state.asleep; zeit += dt;
    for (const w of warten.slice()) if (w.art === 'zeit' && zeit >= w.bis) { warten = warten.filter((x) => x !== w); w.fertig(); }
    // Streicheln klingt langsam ab
    streichel.staerke = Math.max(0, streichel.staerke - dt * .9); L.wonne = naeher(L.wonne, Math.min(1, streichel.staerke), 5, dt);
    if (streichel.staerke > .3) L.wedel = Math.max(L.wedel, schlaeft ? .12 : .75); L.wedel = Math.max(0, L.wedel - dt * .11); L.wedelPh += dt * (6 + 11 * Math.min(1, L.wedel + cur[LAGE.ru + 3] * .3));
    // Kraulen am Bauch: Hinterbein strampelt
    L.kratz = naeher(L.kratz, haltung === 'bauch' && u >= 1 && streichel.staerke > .5 ? 1 : 0, 6, dt);
    // Lidschlag
    L.blinz -= dt; if (L.blinz < 0) L.blinz = 1.6 + Math.random() * 4.2; L.lid = L.blinz < .16 ? Math.abs(L.blinz / .08 - 1) : 1;
    // Ohrzucken, Kopf schief legen
    L.naechstesOhr -= dt; if (L.naechstesOhr < 0) { L.naechstesOhr = 2.5 + Math.random() * 6; (Math.random() < .5 ? (L.ohrL = .28) : (L.ohrR = .28)); if (!schlaeft && Math.random() < .3) L.schiefZiel = (Math.random() < .5 ? -1 : 1) * .24; else L.schiefZiel = 0; }
    L.ohrL = naeher(L.ohrL, 0, 7, dt); L.ohrR = naeher(L.ohrR, 0, 7, dt); L.schief = naeher(L.schief, gang.an ? 0 : L.schiefZiel, 5, dt);
    L.schuettel = naeher(L.schuettel, 0, 1.4, dt);
    L.maul = naeher(L.maul, L.maulZiel, 14, dt); L.kau = naeher(L.kau, zeit < (L.kauBis || 0) ? 1 : 0, 10, dt); L.leck = naeher(L.leck, zeit < (L.leckBis || 0) ? 1 : 0, 8, dt);
    // Hecheln nach Bewegung oder Freude
    const will = !schlaeft && !gang.an && L.wedel > .45 && L.kau < .1 && L.leck < .1 && !wurf.an && L.maulZiel === 0 && toyOrt !== 'maul' && haltung !== 'pfote';
    if (will !== L.hechelt) { L.hechelt = will; melde('hecheln', will); } L.hechel = naeher(L.hechel, will ? 1 : 0, 5, dt);
    // Atem
    const takt = schlaeft ? .24 : L.hechel > .5 ? 3 : .42; L.atem += dt * takt * Math.PI * 2; uAtem.value = (schlaeft ? .055 : L.hechel > .5 ? .018 : .026) * (.5 - .5 * Math.cos(L.atem));
    if (schlaeft) { L.seufz -= dt; if (L.seufz < 0) { L.seufz = 9 + Math.random() * 9; melde('seufz'); } }
    // Blick
    const b = t1; if (wurf.an) b.copy(keks.position); else if (streichel.staerke > .25) b.copy(streichel.p).lerp(blickZiel, .5); else if (hatZiel) b.copy(blickZiel); else { if (zeit > L.zufallBis) { L.zufallBis = zeit + 2 + Math.random() * 4; L.zufallBlick.set((Math.random() - .5) * 14, 2 + Math.random() * 4, 16); } b.copy(L.zufallBlick); }
    if (gang.an) { inWelt(b, 0, 9); b.y = room.groundHeight(b.x, b.z) + 2.8; }
    const hp = t2.copy(pos.kopf); inWelt(t3, hp.x, hp.z); t3.y = hp.y + .2; b.sub(t3); const f = t4.set(0, 0, 1).applyQuaternion(abs.brust), by = Math.atan2(f.x, f.z) + ort.w;
    const gy = winkel(Math.atan2(b.x, b.z) - by), gp = -Math.atan2(b.y, Math.hypot(b.x, b.z)); const zy = Math.abs(gy) > 2.3 ? 0 : klemm(gy, -1.15, 1.15), zp = klemm(gp + .10, -.55, .75);
    L.blickY = naeher(L.blickY, zy, 4.5, dt); L.blickP = naeher(L.blickP, zp - L.wonne * .12, 4.5, dt); L.augeY = naeher(L.augeY, klemm(gy - L.blickY, -.28, .28), 14, dt); L.augeP = naeher(L.augeP, klemm(gp + .10 - L.blickP, -.18, .18), 14, dt);
    // Keks fliegt
    if (wurf.an) { wurf.t = Math.min(1, wurf.t + dt / .95); maulPunkt(t1); t1.y += .05; const e = wurf.t; keks.position.lerpVectors(wurf.von, t1, e); keks.position.y += Math.sin(Math.PI * e) * 1.3; keks.rotation.set(e * 9, e * 5, 1); if (e >= 1) { wurf.an = false; erledige('keks'); } }
    // Spielzeug fällt / liegt im Maul
    if (toyOrt === 'maul') { L.toyAn = Math.min(1, L.toyAn + dt * 5); toy.position.lerp(t1.set(0, -.18, 1.16), .25); toy.quaternion.slerp(qz.set(0, 0, 0, 1), .2); }
    if (toyFall.an) { toyFall.v -= 60 * dt; toy.position.y += toyFall.v * dt; const g = room.groundHeight(toy.position.x, toy.position.z) + (toyDaheim.position.y - room.groundHeight(toyDaheim.position.x, toyDaheim.position.z)); if (toy.position.y < g) { toy.position.y = g; toyFall.v = toyFall.v < -3 ? -toyFall.v * .25 : 0; if (!toyFall.v) toyFall.an = false; } }
  }

  function update(dt) {
    dt = klemm(+dt || 0, 0, .05);
    if (u < 1) { u = Math.min(1, u + dt / dauer); }
    // Körper, Vorder- und Hinterbeine leicht versetzt, damit nichts roboterhaft gleichzeitig ankommt
    if (!gang.an || u < 1) {
      const e = weich(u), eh = weich(klemm(u * 1.18, 0, 1)), ev = weich(klemm(u * 1.18 - .18, 0, 1)), ek = weich(klemm(u * 1.1 - .1, 0, 1));
      for (let i = 0; i < GROESSE; i++) { const g = i >= LAGE.hl ? eh : i >= LAGE.vl ? (nach[LAGE.bp + 1] < von[LAGE.bp + 1] ? eh : ev) : i >= LAGE.h1 && i < LAGE.blick ? ek : e; if (gang.an && i >= LAGE.vl) continue; cur[i] = von[i] + (nach[i] - von[i]) * g + bogen[i] * 4 * g * (1 - g); }
      const s = Math.sin(Math.PI * klemm(u * 1.18 - (nach[LAGE.bp + 1] < von[LAGE.bp + 1] ? 0 : .09), 0, 1)); for (let i = 0; i < 4; i++) hub[i] = gang.an ? 0 : hubMax[i] * s;
      if (u >= 1 && warten.some((w) => w.art === 'blende')) erledige('blende');
    }
    if (gang.an) gangSchritt(dt); leben.bieg = naeher(leben.bieg, gang.an ? klemm(gang.om * .10, -.24, .24) : 0, 5, dt); gang.g = naeher(gang.g, gang.an ? Math.min(1, gang.v / 3 + Math.abs(gang.om) * .15) : 0, 8, dt); state.walking = gang.an;
    if (leben.kratz > .01) { const s = Math.sin(zeit * 26) * leben.kratz; cur[LAGE.hl + 1] = POSE.bauch[LAGE.hl + 1] + .22 * s; cur[LAGE.hl + 2] = POSE.bauch[LAGE.hl + 2] + .22 * s; }
    lebe(dt); grundFolgen(dt); knochenSetzen(); wurzel.position.set(ort.x, 0, ort.z); wurzel.rotation.y = ort.w; kapselnSetzen();
  }

  let letztesP = -9;
  const dog = {
    object: wurzel, hitMesh, state, do: tun, update,
    headPosition: (o) => { wurzel.updateMatrixWorld(true); return K.kopf.localToWorld(o.set(0, .1, .7)); },
    pet(p) { if (!p) return; streichel.p.copy(p); streichel.staerke = Math.min(1.6, streichel.staerke + .10); if (streichel.staerke > .5 && zeit - letztesP > 1.6) { letztesP = zeit; melde('freude', Math.min(1, streichel.staerke)); if (state.asleep) melde('seufz'); } },
    lookAt(p) { hatZiel = !!p; if (p) blickZiel.copy(p); },
    on(e, f) { (horcher[e] ||= []).push(f); return () => { horcher[e] = horcher[e].filter((x) => x !== f); }; },
    _setze(x, z, w) { ort.x = x; ort.z = z; ort.w = w; grund.b = null; }, _K: K, _kapsel: kapselTeile, _cur: cur, _leben: leben,
    _pose(n) { haltung = n; grund.b = null; cur.set(POSE[n]); von.set(cur); nach.set(cur); u = 1; },
  };
  update(0); wurzel.updateMatrixWorld(true);
  onProgress(1); return dog;
}

function baueHitMesh(THREE, K) {                  // grobe Kapseln, starr an Knochen: billiges Raycasting
  const kaps = [['becken', [0, 3.15, -2], [0, 3.15, -1.2], .55], ['ruecken2', [0, 3.05, -1], [0, 3, .1], .6], ['brust', [0, 2.9, .2], [0, 2.95, 1.3], .72], ['hals1', [0, 3.4, 1.2], [0, 3.85, 1.55], .46], ['kopf', [0, 4.5, 2.05], [0, 4.25, 3.1], .40]];
  for (const s of ['L', 'R']) { const m = s === 'L' ? 1 : -1; kaps.push(['unterarm' + s, [.44 * m, 2, .8], [.42 * m, .3, 1], .24], ['schenkel' + s, [.4 * m, 2.95, -1.6], [.46 * m, 2.1, -1.2], .42], ['unterschenkel' + s, [.46 * m, 2, -1.2], [.45 * m, 1, -2], .25], ['ohr' + s, [.36 * m, 4.8, 1.85], [.68 * m, 4.85, 2.0], .2]); }
  const P = [], I = [], J = [], W = [], bones = K.fell.skeleton.bones;
  for (const [n, a, b, r] of kaps) {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CapsuleGeometry(r, A.distanceTo(B), 3, 8), m = new THREE.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()), new THREE.Vector3(1, 1, 1));
    g.applyMatrix4(m); const o = P.length / 3; P.push(...g.attributes.position.array); for (const i of g.index.array) I.push(i + o); const j = bones.findIndex((x) => x.name === n); for (let i = 0; i < g.attributes.position.count; i++) { J.push(j, 0, 0, 0); W.push(1, 0, 0, 0); } g.dispose();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(J, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(W, 4)); g.setIndex(I);
  const m = new THREE.SkinnedMesh(g, new THREE.MeshBasicMaterial()); m.bind(K.fell.skeleton, K.fell.bindMatrix); m.visible = false; m.frustumCulled = false; m.name = 'streichelflaeche';
  m.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 2, 0), 40); return m;
}

function baueKeks(THREE) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({ color: '#b9793a', roughness: .85 }), k = new THREE.SphereGeometry(.095, 14, 10);
  const s = new THREE.Mesh(new THREE.CapsuleGeometry(.062, .3, 4, 10).rotateZ(Math.PI / 2), m); g.add(s);
  for (const [x, y] of [[-.18, .06], [-.18, -.06], [.18, .06], [.18, -.06]]) { const o = new THREE.Mesh(k, m); o.position.set(x, y, 0); g.add(o); }
  g.traverse((o) => { o.castShadow = true; }); return g;
}

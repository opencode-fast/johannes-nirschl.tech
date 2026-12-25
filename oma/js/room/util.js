// Kleine Werkzeuge fürs Zimmer: Zufall mit Startwert, Rauschen, Leinwände, Geometrie.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/** Deterministischer Zufall (mulberry32). */
export function zufall(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const klemme = (x, a, b) => Math.min(b, Math.max(a, x));
export const misch = (a, b, t) => a + (b - a) * t;
export function glatt(a, b, x) {
  const t = klemme((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

function streu(ix, iy, s) {
  let h = Math.imul(ix, 374761393) + Math.imul(iy, 668265263) + Math.imul(s, 1274126177);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Glattes Wertrauschen 0..1. */
export function rauschen(x, y, s = 1) {
  const ix = Math.floor(x), iy = Math.floor(y);
  let fx = x - ix, fy = y - iy;
  fx = fx * fx * fx * (fx * (fx * 6 - 15) + 10);
  fy = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const a = streu(ix, iy, s), b = streu(ix + 1, iy, s);
  const c = streu(ix, iy + 1, s), d = streu(ix + 1, iy + 1, s);
  return a + (b - a) * fx + (c - a + (a - b - c + d) * fx) * fy;
}

export function leinwand(b, h) {
  const c = document.createElement('canvas');
  c.width = Math.round(b);
  c.height = Math.round(h);
  const g = c.getContext('2d', { willReadFrequently: true });
  if (!g) throw new Error('Zimmer: 2D-Leinwand nicht verfügbar');
  return [c, g];
}

export function textur(c, { wdh = null, farbig = true, aniso = 1 } = {}) {
  const t = new THREE.CanvasTexture(c);
  if (farbig) t.colorSpace = THREE.SRGBColorSpace;
  if (wdh) {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(wdh[0], wdh[1]);
  }
  t.anisotropy = aniso;
  return t;
}

const _f = new THREE.Color();

/** Eckpunktfarbe setzen: fester Wert oder Funktion (x, y, z, i) → Farbe. */
export function faerbe(geo, farbe) {
  const p = geo.attributes.position;
  const a = new Float32Array(p.count * 3);
  if (typeof farbe !== 'function') _f.set(farbe);
  for (let i = 0; i < p.count; i++) {
    if (typeof farbe === 'function') _f.set(farbe(p.getX(i), p.getY(i), p.getZ(i), i));
    a[i * 3] = _f.r; a[i * 3 + 1] = _f.g; a[i * 3 + 2] = _f.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return geo;
}

export function setze(geo, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0, s = 1) {
  const m = new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)),
    s.isVector3 ? s : new THREE.Vector3(s, s, s));
  return geo.applyMatrix4(m);
}

/** Verschiedenste Geometrien zu einer verschmelzen (Position, Normale, UV, Farbe). */
export function verschmelze(geos) {
  for (const g of geos) {
    const n = g.attributes.position.count;
    for (const k of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'uv', 'color'].includes(k)) g.deleteAttribute(k);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    if (!g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
    if (!g.attributes.color) faerbe(g, 0xffffff);
    if (!g.index) g.setIndex([...Array(n).keys()]);
    g.morphAttributes = {};
  }
  const m = mergeGeometries(geos, false);
  if (!m) throw new Error('Zimmer: Geometrien passen nicht zusammen');
  for (const g of geos) g.dispose();
  return m;
}

/**
 * Kiste mit gefasten Kanten; Mitte bei (x,y,z). UV in Welteinheiten / kachel,
 * die Faserrichtung läuft entlang der längeren Seite. Fasen bekommen die Farbe `kante`.
 */
export function kiste(b, h, t, fase, { x = 0, y = 0, z = 0, farbe = 0xffffff, kante = farbe, kachel = 8, versatz = 0 } = {}) {
  const H = [b / 2, h / 2, t / 2];
  const c = Math.min(fase, H[0] * 0.9, H[1] * 0.9, H[2] * 0.9);
  const pos = [], nor = [], uv = [], col = [], idx = [];
  const F = new THREE.Color(farbe), K = new THREE.Color(kante);
  const hoch = h > b;
  const P = (a, s) => [0, 1, 2].map((i) => s[i] * (i === a ? H[i] : H[i] - c));
  const flaeche = (pts, n, f) => {
    const l = Math.hypot(...n);
    n = n.map((v) => v / l);
    const u = pts[1].map((v, i) => v - pts[0][i]), w = pts[2].map((v, i) => v - pts[0][i]);
    const k = (u[1] * w[2] - u[2] * w[1]) * n[0] + (u[2] * w[0] - u[0] * w[2]) * n[1] + (u[0] * w[1] - u[1] * w[0]) * n[2];
    if (k < 0) pts.reverse();
    const o = pos.length / 3, m = n.map(Math.abs);
    for (const p of pts) {
      const q = [p[0] + x, p[1] + y, p[2] + z];
      pos.push(...q); nor.push(...n); col.push(f.r, f.g, f.b);
      let U, V;
      if (m[2] >= m[0] && m[2] >= m[1]) [U, V] = [q[0], q[1]];
      else if (m[0] >= m[1]) [U, V] = [q[2], q[1]];
      else [U, V] = [q[0], q[2]];
      if (hoch) [U, V] = [V, U];
      uv.push(U / kachel + versatz, V / kachel + versatz * 1.7);
    }
    idx.push(o, o + 1, o + 2);
    if (pts.length === 4) idx.push(o, o + 2, o + 3);
  };
  for (let a = 0; a < 3; a++) {
    const d = (a + 1) % 3, e = (a + 2) % 3;
    for (const s of [-1, 1]) {
      const mk = (i, j) => { const v = [0, 0, 0]; v[a] = s; v[d] = i; v[e] = j; return P(a, v); };
      const n = [0, 0, 0]; n[a] = s;
      flaeche([mk(-1, -1), mk(1, -1), mk(1, 1), mk(-1, 1)], n, F);
      if (c <= 0) continue;
      for (const r of [-1, 1]) { // Kante zwischen Achse a und d
        const ec = (w) => { const v = [0, 0, 0]; v[a] = s; v[d] = r; v[e] = w; return v; };
        const n2 = [0, 0, 0]; n2[a] = s; n2[d] = r;
        flaeche([P(a, ec(-1)), P(a, ec(1)), P(d, ec(1)), P(d, ec(-1))], n2, K);
      }
    }
  }
  if (c > 0) for (const i of [-1, 1]) for (const j of [-1, 1]) for (const k of [-1, 1]) {
    const s = [i, j, k];
    flaeche([P(0, s), P(1, s), P(2, s)], s, K);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  return g;
}

let feinheit = 1;
/** Rundungen vergröbern (1 = volle Güte); vor dem Aufbau setzen. */
export function setzeFeinheit(f) { feinheit = klemme(f, 0.3, 1); }

/** Drehkörper; Profil = [[r, y, farbe], ...] */
export function drehkoerper(profil, seg = 32) {
  const g = new THREE.LatheGeometry(profil.map((p) => new THREE.Vector2(p[0], p[1])), Math.max(8, Math.round(seg * feinheit)));
  const n = profil.length;
  return faerbe(g, (x, y, z, i) => profil[i % n][2] ?? 0xffffff);
}

/** Schlauch mit veränderlichem Radius entlang einer Kurve; radius(t), farbe(t). */
export function schlauch(punkte, radius, { laengs = 14, rund = 10, farbe = 0xffffff, uvMass = 1, flach = 1 } = {}) {
  const k = new THREE.CatmullRomCurve3(punkte.map((p) => new THREE.Vector3(...p)));
  const L = k.getLength(), fr = k.computeFrenetFrames(laengs, false);
  const pos = [], uv = [], idx = [], ts = [];
  const p = new THREE.Vector3();
  for (let i = 0; i <= laengs; i++) {
    const t = i / laengs, r = radius(t);
    k.getPointAt(t, p);
    for (let j = 0; j <= rund; j++) {
      const w = (j / rund) * Math.PI * 2, c = Math.cos(w) * r, s = Math.sin(w) * r * flach;
      pos.push(p.x + fr.normals[i].x * c + fr.binormals[i].x * s,
        p.y + fr.normals[i].y * c + fr.binormals[i].y * s,
        p.z + fr.normals[i].z * c + fr.binormals[i].z * s);
      uv.push((t * L) / uvMass, ((j / rund) * Math.PI * 2 * radius(0.5)) / uvMass);
      ts.push(t);
      if (i < laengs && j < rund) {
        const a = i * (rund + 1) + j, b = a + rund + 1;
        idx.push(a, a + 1, b, b, a + 1, b + 1);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return faerbe(g, typeof farbe === 'function' ? (x, y, z, i) => farbe(ts[i]) : farbe);
}

/** Weicher runder Lichtfleck (für Glimmen und Bodenschatten). */
export function fleckTextur(kante = 0) {
  const [c, g] = leinwand(128, 128);
  const v = g.createRadialGradient(64, 64, 64 * kante, 64, 64, 64);
  v.addColorStop(0, 'rgba(255,255,255,1)');
  v.addColorStop(0.35, 'rgba(255,255,255,.42)');
  v.addColorStop(0.7, 'rgba(255,255,255,.1)');
  v.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = v;
  g.fillRect(0, 0, 128, 128);
  return textur(c, { farbig: false });
}

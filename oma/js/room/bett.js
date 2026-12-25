// Hundebett: graues Pfotenkissen, darüber eine flauschige Felldecke (Schalenfell).
// Eine einzige Höhenfunktion speist Netz UND groundHeight.
import * as THREE from 'three';
import { nahSchattenAn } from '../schatten.js';
import { zufall, rauschen, glatt, klemme, leinwand, textur } from './util.js';

const MX = 0, MZ = -0.9, RX = 4.1, RZ = 2.82;
const ECKIG = 3.0;          // Superellipse: 2 = rund, größer = eckiger
const FLACH = 6.5, BAUCH = 2.1; // Seitenprofil des Kissens
const KISSEN = 0.8;         // Kissenhöhe
const FELL = 0.19;          // Haarlänge
const TOP = 0.95;

const radius = (dx, dz) => Math.pow(Math.pow(Math.abs(dx) / RX, ECKIG) + Math.pow(Math.abs(dz) / RZ, ECKIG), 1 / ECKIG);
const profil = (r) => (r >= 1 ? 0 : Math.pow(1 - Math.pow(r, FLACH), 1 / BAUCH));

/** Die Decke legt sich in Wellen über den Rand: Ausbauchung abhängig vom Winkel. */
function weite(w) {
  return 1.045 + 0.024 * Math.sin(w * 7 + 0.6) + 0.014 * Math.sin(w * 13 + 2.1);
}

// Falten als weiche Grate entlang von Strecken: [x1, z1, x2, z2, Breite, Höhe]
const FALTEN = [
  [-3.9, 1.7, -1.7, 0.8, 0.27, 0.24], [-2.3, 2.7, -1.2, 1.2, 0.23, 0.22],
  [0.5, 2.7, 0.1, 1.3, 0.27, 0.2], [2.2, 2.8, 1.4, 0.7, 0.25, 0.28],
  [3.9, 1.5, 2.1, 0.4, 0.28, 0.25], [3.9, -0.6, 2.6, -0.4, 0.28, 0.2],
  [-4.0, -0.3, -3.2, -0.2, 0.28, 0.16], [3.1, 2.2, 2.6, 1.1, 0.18, 0.16],
];

function falten(dx, dz) {
  let s = 0;
  for (let i = 0; i < FALTEN.length; i++) {
    const f = FALTEN[i];
    const ex = f[2] - f[0], ez = f[3] - f[1];
    const t = klemme(((dx - f[0]) * ex + (dz - f[1]) * ez) / (ex * ex + ez * ez), 0, 1);
    const qx = dx - f[0] - ex * t, qz = dz - f[1] - ez * t;
    s += f[5] * (1 - t * t) * Math.exp(-(qx * qx + qz * qz) / (f[4] * f[4]));
  }
  return s;
}

/** Oberfläche der Deckenhaut (ohne Haare) relativ zur Bettmitte. */
function haut(dx, dz) {
  const r = radius(dx, dz) / weite(Math.atan2(dz / RZ, dx / RX));
  if (r >= 1) return 0;
  const p = profil(r);
  const mulde = -0.11 * Math.exp(-((dx * dx) / 5.2 + (dz * dz) / 2.2));
  // hinten staut sich die Decke am Schrank
  const wulst = 0.42 * Math.exp(-Math.pow((dz + 2.12) / 0.5, 2))
    * (0.35 + 0.65 * Math.pow(Math.sin(dx * 0.72 + 0.5), 2)) * glatt(3.9, 2.6, Math.abs(dx));
  const knautsch = (rauschen(dx * 1.1 + 9, dz * 1.1 + 4, 5) - 0.5) * 0.12 * glatt(0.25, 0.75, r)
    + (rauschen(dx * 2.6, dz * 2.6, 8) - 0.5) * 0.045;
  return KISSEN * p + (0.06 + mulde + wulst + falten(dx, dz) + knautsch) * Math.min(1, p * 1.25);
}

export function bettHoehe(x, z) {
  if (!Number.isFinite(x) || !Number.isFinite(z)) return 0;
  const dx = x - MX, dz = z - MZ;
  if (Math.abs(dx) > 4.7 || Math.abs(dz) > 3.4) return 0;
  const h = haut(dx, dz);
  // Pfoten sinken ein Stück ins Fell ein
  return h > 0 ? h + FELL * 0.32 * glatt(0, 0.35, h) : 0;
}

function pfotenTextur(aniso) {
  const N = 1024, [c, g] = leinwand(N, N / 2), r = zufall(31);
  g.fillStyle = '#a5a09b';
  g.fillRect(0, 0, N, N / 2);
  for (let i = 0; i < 9000; i++) { // Leinengewebe
    g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,.05)' : 'rgba(40,36,34,.05)';
    if (r() < 0.5) g.fillRect(r() * N, r() * N, 14 + r() * 26, 1); else g.fillRect(r() * N, r() * N, 1, 14 + r() * 26);
  }
  g.fillStyle = '#f1efec';
  const pfote = (x, y, s, w) => {
    for (const ox of [-N, 0, N]) {
      g.save(); g.translate(x + ox, y); g.rotate(w); g.scale(s, s);
      g.beginPath();
      g.moveTo(0, -12); g.bezierCurveTo(16, -12, 27, 10, 21, 21); g.bezierCurveTo(15, 30, 8, 22, 0, 22);
      g.bezierCurveTo(-8, 22, -15, 30, -21, 21); g.bezierCurveTo(-27, 10, -16, -12, 0, -12); g.fill();
      for (const [a, b, q] of [[-27, -9, -0.45], [-11, -29, -0.12], [11, -29, 0.12], [27, -9, 0.45]]) {
        g.beginPath(); g.ellipse(a, b, 8.5, 12.5, q, 0, 7); g.fill();
      }
      g.restore();
    }
  };
  for (let i = 0; i < 8; i++) {
    pfote((i + 0.3 + r() * 0.3) * (N / 8), (i % 2 ? 150 : 350) + (r() - 0.5) * 60, 1.25 + r() * 0.25, (r() - 0.5) * 1.3);
  }
  return textur(c, { wdh: [1, 1], aniso });
}

function haarTextur() {
  // R = Haarlänge an dieser Stelle, GB = weiche Verwirbelung für Büschel
  const N = 256, [c, g] = leinwand(N, N), r = zufall(77), d = g.createImageData(N, N), H = new Float32Array(N * N);
  for (let k = 0; k < 3600; k++) {
    const x = r() * N, y = r() * N, h = 0.35 + 0.65 * r(), rad = 2.1 + r() * 1.5;
    for (let j = -4; j <= 4; j++) for (let i = -4; i <= 4; i++) {
      const X = Math.floor(x) + i, Y = Math.floor(y) + j;
      const e = Math.hypot(X - x, Y - y) / rad;
      if (e >= 1) continue;
      const o = ((Y + N) % N) * N + ((X + N) % N);
      H[o] = Math.max(H[o], h * (1 - e * e * 0.85));
    }
  }
  const per = (x, y, f, s) => { // kachelbares Rauschen
    const a = (x / N) * f, b = (y / N) * f, w = (v) => ((v % f) + f) % f;
    const n = (i, j) => rauschen(w(i) + 0.0, w(j) + 0.0, s);
    const i = Math.floor(a), j = Math.floor(b), u = glatt(0, 1, a - i), v = glatt(0, 1, b - j);
    return (n(i, j) * (1 - u) + n(i + 1, j) * u) * (1 - v) + (n(i, j + 1) * (1 - u) + n(i + 1, j + 1) * u) * v;
  };
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const o = y * N + x;
    d.data[o * 4] = H[o] * 255;
    d.data[o * 4 + 1] = (per(x, y, 8, 3) * 0.65 + per(x, y, 16, 4) * 0.35) * 255;
    d.data[o * 4 + 2] = (per(x, y, 8, 6) * 0.65 + per(x, y, 16, 7) * 0.35) * 255;
    d.data[o * 4 + 3] = 255;
  }
  g.putImageData(d, 0, 0);
  return textur(c, { wdh: [1, 1], farbig: false, aniso: 2 });
}

/** Tabelle Bogenlänge → r, damit die Ringe am steilen Rand dicht genug liegen. */
function bogenTabelle() {
  const n = 400, R = 3.4, t = [[0, 0]];
  let L = 0, r0 = 0, h0 = KISSEN;
  for (let i = 1; i <= n; i++) {
    const w = (i / n) * (Math.PI / 2);
    const r = Math.pow(Math.sin(w), 2 / FLACH) * glatt(0, 0.02, i / n) , h = KISSEN * profil(r);
    L += Math.hypot((r - r0) * R, h - h0);
    t.push([L, r]); r0 = r; h0 = h;
  }
  return { L, r(s) {
    let a = 0, b = n;
    while (b - a > 1) { const m = (a + b) >> 1; if (t[m][0] <= s) a = m; else b = m; }
    const q = klemme((s - t[a][0]) / Math.max(1e-6, t[b][0] - t[a][0]), 0, 1);
    return t[a][1] + (t[b][1] - t[a][1]) * q;
  } };
}

function rand(w) {
  const c = Math.cos(w), s = Math.sin(w);
  const k = Math.pow(Math.pow(Math.abs(c), ECKIG) + Math.pow(Math.abs(s), ECKIG), -1 / ECKIG);
  return [RX * c * k, RZ * s * k];
}

function normale(f, x, z, ziel) {
  const e = 0.012;
  return ziel.set(f(x - e, z) - f(x + e, z), 2 * e, f(x, z - e) - f(x, z + e)).normalize();
}

export function baueBett({ hoch, aniso }) {
  const gruppe = new THREE.Group();
  gruppe.name = 'hundebett';
  const bogen = bogenTabelle();
  const n = new THREE.Vector3();

  // --- Kissen (nur der sichtbare Rand)
  {
    const U = hoch ? 144 : 96, V = 14, pos = [], nor = [], uv = [], idx = [];
    const f = (x, z) => KISSEN * profil(radius(x, z) / (1 + 0.012 * Math.sin(Math.atan2(z / RZ, x / RX) * 11)));
    let um = 0, vx = null, vz = 0;
    for (let i = 0; i <= U; i++) {
      const w = -Math.PI / 2 + (i / U) * Math.PI * 2, [bx, bz] = rand(w);
      if (vx !== null) um += Math.hypot(bx - vx, bz - vz);
      vx = bx; vz = bz;
      const falt = 1 + 0.012 * Math.sin(Math.atan2(bz / RZ, bx / RX) * 11);
      for (let j = 0; j <= V; j++) {
        const s = bogen.L - 1.35 + (j / V) * 1.35, r = Math.min(0.9995, bogen.r(s)) * falt;
        const x = bx * r, z = bz * r, y = j === V ? 0 : f(x, z);
        normale(f, x * 0.999, z * 0.999, n);
        if (j >= V - 1) n.set(x / RX / RX, 0.05, z / RZ / RZ).normalize();
        pos.push(x, y, z); nor.push(n.x, n.y, n.z);
        uv.push(um / 4.05, 1 - (j / V) * 0.67);
        if (i < U && j < V) { const a = i * (V + 1) + j, b = a + V + 1; idx.push(a, b, a + 1, b, b + 1, a + 1); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: pfotenTextur(aniso), roughness: 0.95, side: THREE.DoubleSide }));
    m.receiveShadow = true;
    gruppe.add(m);
  }

  // --- Decke
  const U = hoch ? 168 : 104, V = hoch ? 44 : 28, schalen = hoch ? 20 : 11;
  const pos = [], nor = [], fell = [], tang = [], tal = [], idx = [];
  const saum = (w) => { // wie weit die Decke herunterhängt (Bogenlänge)
    const vorn = glatt(-0.2, 0.5, Math.sin(w));
    const welle = 0.5 + 0.34 * Math.sin(w * 5 + 1.15) + 0.2 * Math.sin(w * 9 + 0.4);
    return bogen.L - (0.1 + 0.52 * klemme(welle, 0, 1.05) * vorn);
  };
  for (let j = 0; j <= V; j++) for (let i = 0; i < U; i++) {
    const w = (i / U) * Math.PI * 2, [bx, bz] = rand(w), s = (j / V) * saum(w);
    const r = Math.min(0.9985, bogen.r(s)) * weite(Math.atan2(bz / RZ, bx / RX));
    const x = bx * r, z = bz * r;
    normale(haut, x, z, n);
    pos.push(x, haut(x, z), z); nor.push(n.x, n.y, n.z);
    const l = Math.hypot(bx, bz);
    // Faltentäler abdunkeln: Höhe gegen den Mittelwert der Umgebung
    let um = 0;
    for (let k = 0; k < 8; k++) um += haut(x + Math.cos(k * 0.785) * 0.34, z + Math.sin(k * 0.785) * 0.34);
    tal.push(klemme(1 + (haut(x, z) - um / 8) * 5.5 * glatt(0.99, 0.86, r), 0.52, 1.1));
    fell.push((bx / l) * s * (l / 3.4), (bz / l) * s * (l / 3.4));
    // Richtung den Hang hinab, am Saum stärker
    const st = glatt(0.86, 1, j / V), rx = bx / l, rz = bz / l;
    const d = rx * n.x + rz * n.z;
    let tx = rx - n.x * d, ty = -n.y * d, tz = rz - n.z * d;
    const tl = Math.hypot(tx, ty, tz) || 1;
    tang.push((tx / tl) * st, (ty / tl) * st, (tz / tl) * st);
    if (j < V) {
      const a = j * U + i, b = j * U + ((i + 1) % U), c = a + U, e = b + U;
      if (j > 0) idx.push(a, b, c);
      idx.push(b, e, c);
    }
  }
  const attr = (g) => {
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    return g;
  };
  // Schatten wirft nur die Haut
  const haut3d = new THREE.Mesh(attr(new THREE.BufferGeometry()),
    new THREE.MeshStandardMaterial({ color: 0xcfc9bf, roughness: 1, side: THREE.DoubleSide }));
  haut3d.castShadow = haut3d.receiveShadow = true;
  gruppe.add(haut3d);

  const g = attr(new THREE.InstancedBufferGeometry());
  g.setAttribute('aFell', new THREE.Float32BufferAttribute(fell, 2));
  g.setAttribute('aTal', new THREE.Float32BufferAttribute(tal, 1));
  g.setAttribute('aTang', new THREE.Float32BufferAttribute(tang, 3));
  const st = new Float32Array(schalen);
  for (let i = 0; i < schalen; i++) st[i] = (i + 1) / schalen;
  g.setAttribute('aSchale', new THREE.InstancedBufferAttribute(st, 1));
  g.instanceCount = schalen;
  g.computeBoundingSphere();
  g.boundingSphere.radius += FELL;

  const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1 });
  const uHaar = { value: haarTextur() };
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uHaar = uHaar;
    sh.vertexShader = sh.vertexShader
      .replace('#include <common>', `#include <common>
        attribute vec2 aFell; attribute vec3 aTang; attribute float aSchale, aTal;
        varying vec2 vFell; varying float vS, vTal;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vFell = aFell; vS = aSchale; vTal = aTal;
        transformed += objectNormal * (${FELL.toFixed(2)} * aSchale) + aTang * (0.17 * aSchale);
        transformed.y -= 0.1 * aSchale * aSchale * (1.0 - objectNormal.y);
        transformed.y = max(transformed.y, 0.03);`);
    sh.fragmentShader = sh.fragmentShader
      .replace('#include <common>', `#include <common>
        uniform sampler2D uHaar; varying vec2 vFell; varying float vS, vTal;`)
      .replace('#include <map_fragment>', `
        vec2 wirbel = texture2D(uHaar, vFell * 0.21).gb - 0.5;
        vec2 fein = texture2D(uHaar, vFell * 0.83 + 0.37).gb - 0.5;
        vec2 q = vFell + (wirbel * 0.24 + fein * 0.13) * vS;
        float haar = texture2D(uHaar, q * 0.9).r;
        float bueschel = 0.74 + 0.7 * (wirbel.x + fein.y) ;
        float laenge = haar * bueschel * 1.12;
        if (laenge < vS) discard;
        float tiefe = smoothstep(0.0, 0.8, vS / max(0.45, bueschel));
        diffuseColor.rgb = mix(vec3(0.50, 0.465, 0.41), vec3(0.93, 0.90, 0.845), tiefe);
        diffuseColor.rgb *= (0.92 + 0.14 * haar) * mix(vec3(0.72, 0.68, 0.64), vec3(1.0), smoothstep(0.5, 1.02, vTal));`);
  };
  mat.customProgramCacheKey = () => 'felldecke';
  nahSchattenAn(mat); nahSchattenAn(haut3d.material);
  const decke = new THREE.Mesh(g, mat);
  decke.receiveShadow = true;
  decke.name = 'felldecke';
  gruppe.add(decke);

  gruppe.position.set(MX, 0, MZ);
  return { gruppe, bed: { center: new THREE.Vector3(MX, 0, MZ), topY: TOP, rx: 4.2, rz: 2.9 } };
}

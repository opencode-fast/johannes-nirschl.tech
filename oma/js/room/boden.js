// Dielenboden und handgemalter Perserteppich.
import * as THREE from 'three';
import { nahSchattenAn } from '../schatten.js';
import { zufall, rauschen, leinwand, textur, misch } from './util.js';

export const TEPPICH = { x: 0, z: 2.95, b: 17.4, t: 12.4 };

const ROSE = '#a9756b', ROSE_D = '#85483f', BLAU = '#1c1f2e', CREME = '#cbbb9c', SAND = '#a78f6c', OLIV = '#66644a', HELL = '#dccfb6';

function bluete(g, x, y, r, blatt, farbe, mitte, rand = BLAU) {
  g.save(); g.translate(x, y);
  for (const [k, f] of [[1.18, rand], [1, farbe]]) {
    g.fillStyle = f;
    for (let i = 0; i < blatt; i++) {
      const w = (i / blatt) * Math.PI * 2;
      g.beginPath(); g.ellipse(Math.cos(w) * r * 0.58, Math.sin(w) * r * 0.58, r * 0.45 * k, r * 0.3 * k, w, 0, 7); g.fill();
    }
  }
  g.fillStyle = rand; g.beginPath(); g.arc(0, 0, r * 0.36, 0, 7); g.fill();
  g.fillStyle = mitte; g.beginPath(); g.arc(0, 0, r * 0.25, 0, 7); g.fill();
  g.restore();
}

function palmette(g, x, y, r, w, farbe, innen) {
  g.save(); g.translate(x, y); g.rotate(w);
  const lagen = [[1.12, BLAU], [1, farbe], [0.7, BLAU], [0.6, innen], [0.34, BLAU], [0.24, HELL]];
  for (const [k, f] of lagen) {
    g.fillStyle = f; g.beginPath();
    const n = 9;
    g.moveTo(0, r * 0.75 * k);
    for (let i = 0; i <= n; i++) {
      const a = Math.PI * (1.18 - (i / n) * 1.36), b = Math.PI * (1.18 - ((i + 0.5) / n) * 1.36);
      g.quadraticCurveTo(Math.cos(a) * r * 1.22 * k, -Math.sin(a) * r * 1.22 * k, Math.cos(b) * r * 0.92 * k, -Math.sin(b) * r * 0.92 * k);
    }
    g.closePath(); g.fill();
  }
  g.restore();
}

function blatt(g, x, y, l, w, f) {
  g.save(); g.translate(x, y); g.rotate(w); g.fillStyle = f; g.beginPath();
  g.moveTo(0, 0); g.quadraticCurveTo(l * 0.35, -l * 0.42, l, -l * 0.08); g.quadraticCurveTo(l * 0.5, l * 0.3, 0, 0); g.fill();
  g.restore();
}

/** Eingerollte Ranke mit gezackten Blättern, wie im Foto dunkel auf Rosé. */
function ranke(g, x, y, r, w0, dir, f, r0) {
  const n = 46;
  let px = 0, py = 0;
  g.strokeStyle = f; g.lineWidth = r * 0.075; g.lineCap = 'round';
  g.beginPath();
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, w = w0 + dir * t * 7.4, q = r * (1 - t * 0.8);
    px = x + Math.cos(w) * q; py = y + Math.sin(w) * q;
    if (i) g.lineTo(px, py); else g.moveTo(px, py);
    pts.push([px, py, w + (dir * Math.PI) / 2, q]);
  }
  g.stroke();
  for (let i = 3; i < n - 4; i += 4) {
    const [a, b, w, q] = pts[i];
    blatt(g, a, b, q * 0.42 + r * 0.08, w - dir * (0.9 + r0() * 0.3), f);
    if (i % 8 === 3) blatt(g, a, b, q * 0.3 + r * 0.05, w + dir * 0.9, i % 16 === 3 ? OLIV : f);
  }
  bluete(g, x, y, r * 0.3, 7, CREME, ROSE_D);
}

function teppichTextur(hoch, aniso) {
  const W = hoch ? 2560 : 1408, H = Math.round((W * TEPPICH.t) / TEPPICH.b), k = W / TEPPICH.b;
  const [c, g] = leinwand(W, H), r = zufall(1893);
  const B = TEPPICH.b, T = TEPPICH.t;
  g.scale(k, k);
  g.fillStyle = BLAU; g.fillRect(0, 0, B, T);

  // Bordüre: Bänder von außen nach innen [Abstand, Breite, Art]
  const baender = [[0.2, 0.34, 'zopf'], [0.58, 0.62, 's'], [1.24, 0.34, 'zopf'], [1.62, 1.12, 'blume'], [2.78, 0.3, 'zopf']];
  const strecke = (len, d, br, art) => {
    if (art === 'zopf') {
      g.fillStyle = SAND; g.fillRect(0, 0, len, br);
      const n = Math.round(len / 0.2), s = len / n;
      g.strokeStyle = BLAU; g.lineWidth = 0.05; g.lineJoin = 'miter';
      for (const [o, u] of [[0, 1], [br / 2, -1]]) for (let i = 0; i < n; i++) {
        g.beginPath(); const y0 = o + 0.02, h = br / 2 - 0.04, x = i * s;
        g.moveTo(x + (u > 0 ? 0 : s), y0); g.lineTo(x + s / 2, y0 + h * 0.55); g.lineTo(x + (u > 0 ? 0 : s), y0 + h);
        g.moveTo(x + s / 2 + (u > 0 ? 0 : s * 0.3), y0 + h * 0.2); g.lineTo(x + s * 0.8, y0 + h * 0.55); g.stroke();
      }
      g.fillStyle = BLAU; g.fillRect(0, br / 2 - 0.018, len, 0.036);
    } else if (art === 's') {
      g.fillStyle = SAND; g.fillRect(0, 0, len, br);
      const n = Math.round(len / 0.78), s = len / n;
      for (let i = 0; i < n; i++) {
        g.save(); g.translate((i + 0.5) * s, br / 2); if (i % 2) g.scale(1, -1);
        g.strokeStyle = BLAU; g.lineWidth = 0.05; g.beginPath();
        g.moveTo(-s / 2, 0.1); g.bezierCurveTo(-s * 0.2, -0.36, s * 0.2, 0.36, s / 2, -0.1); g.stroke();
        blatt(g, -s * 0.16, -0.04, 0.24, -1.1, BLAU); blatt(g, s * 0.16, 0.04, 0.24, 2.0, ROSE_D);
        bluete(g, 0, 0, 0.13, 5, i % 2 ? ROSE : HELL, SAND);
        g.restore();
      }
    } else {
      g.fillStyle = BLAU; g.fillRect(0, 0, len, br);
      const n = Math.max(2, Math.round(len / 1.12)), s = len / n;
      g.strokeStyle = SAND; g.lineWidth = 0.05; g.beginPath();
      for (let i = 0; i <= n * 24; i++) { const x = (i / 24) * s, y = br / 2 + Math.sin((i / 24) * Math.PI) * br * 0.3; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
      g.stroke();
      for (let i = 0; i < n; i++) {
        const x = (i + 0.5) * s, u = i % 2 ? -1 : 1;
        for (const q of [-1, 1]) {
          blatt(g, x + q * 0.38, br / 2 + u * 0.22, 0.3, q > 0 ? u * -0.5 : Math.PI + u * 0.5, OLIV);
          blatt(g, x + q * 0.46, br / 2 + u * 0.1, 0.27, q > 0 ? u * 0.9 : Math.PI - u * 0.9, CREME);
        }
        palmette(g, x, br / 2 + u * 0.1, 0.27, u > 0 ? 0 : Math.PI, i % 2 ? CREME : ROSE, i % 2 ? ROSE_D : SAND);
        bluete(g, x + s / 2, br / 2, 0.17, 6, i % 2 ? SAND : ROSE, HELL);
      }
    }
  };
  for (const [d, br, art] of baender) {
    const a = B - 2 * d, b = T - 2 * d;
    for (const [x, y, w, l] of [[d, d, 0, a], [B - d, d, Math.PI / 2, b], [B - d, T - d, Math.PI, a], [d, T - d, -Math.PI / 2, b]]) {
      g.save(); g.translate(x, y); g.rotate(w);
      g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(l, 0); g.lineTo(l - br, br); g.lineTo(br, br); g.closePath(); g.clip();
      strecke(l, d, br, art); g.restore();
      if (art !== 'zopf') { // Eckrosette
        g.fillStyle = art === 's' ? SAND : BLAU; g.fillRect(0, 0, br, br);
        for (let i = 0; i < 4; i++) blatt(g, br / 2, br / 2, br * 0.5, i * 1.571 + 0.785, OLIV);
        bluete(g, br / 2, br / 2, br * 0.3, 8, art === 's' ? ROSE : CREME, ROSE_D);
      }
      g.restore();
    }
  }

  // Feld: ein Viertel gestalten, vierfach spiegeln
  const F = 3.14, fb = B / 2 - F, ft = T / 2 - F;
  g.fillStyle = ROSE; g.fillRect(F, F, B - 2 * F, T - 2 * F);
  for (const sx of [1, -1]) for (const sy of [1, -1]) {
    g.save(); g.translate(B / 2, T / 2); g.scale(sx, sy);
    g.beginPath(); g.rect(-0.01, -0.01, fb + 0.01, ft + 0.01); g.clip();
    const q = zufall(5);
    for (let i = 0; i < 210; i++) {
      const x = q() * fb, y = q() * ft;
      if ((x / 2.9) ** 2 + (y / 2.2) ** 2 < 1) continue;
      if (i % 3 === 1) bluete(g, x, y, 0.07 + q() * 0.05, 5, [CREME, SAND, HELL, ROSE_D][i % 4], ROSE_D);
      else { const w = q() * 6.28, f = i % 4 ? BLAU : OLIV; for (let k = -1; k <= 1; k++) blatt(g, x, y, 0.2 + q() * 0.08, w + k * 0.85, f); }
    }
    for (const [x, y, s, w, d] of [[3.05, 0.95, 0.62, 2.4, 1], [4.55, 0.8, 0.6, 0.4, -1], [2.0, 2.3, 0.6, 3.6, -1], [3.6, 2.35, 0.55, 5.2, 1]]) ranke(g, x, y, s, w, d, BLAU, q);
    for (const [x, y, s, w, i] of [[3.85, 1.55, 0.34, 0.5, 0], [2.75, 1.78, 0.3, -0.6, 1], [5.35, 0.02, 0.36, 1.57, 0], [0.02, 2.82, 0.34, 3.14, 1], [2.7, 2.85, 0.24, 0, 0]]) palmette(g, x, y, s, w, i ? SAND : CREME, i ? BLAU : ROSE_D);
    // Ecken: blauer Viertelbogen
    const bogen = (R, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(fb, ft);
      for (let i = 0; i <= 40; i++) { const w = Math.PI + (i / 40) * (Math.PI / 2), z = R * (1 + 0.07 * Math.abs(Math.sin(i / 40 * Math.PI * 5))); g.lineTo(fb + Math.cos(w) * z * 1.25, ft + Math.sin(w) * z); }
      g.closePath(); g.fill(); };
    bogen(1.42, CREME); bogen(1.34, BLAU); bogen(0.62, ROSE_D);
    palmette(g, fb - 1.02, ft - 0.72, 0.3, -0.95, CREME, ROSE);
    bluete(g, fb - 0.3, ft - 0.25, 0.22, 7, SAND, HELL);
    for (const [x, y] of [[1.42, 0.25], [0.3, 1.02], [0.85, 0.95]]) bluete(g, fb - x, ft - y, 0.12, 6, ROSE, HELL);
    g.restore();
  }
  // Medaillon
  const med = (rx, ry, z, f) => { g.fillStyle = f; g.beginPath();
    for (let i = 0; i <= 320; i++) { const w = (i / 320) * Math.PI * 2, q = 1 + z * Math.abs(Math.sin(w * 8)); const x = B / 2 + Math.cos(w) * rx * q, y = T / 2 + Math.sin(w) * ry * q; if (i) g.lineTo(x, y); else g.moveTo(x, y); }
    g.fill(); };
  med(2.42, 1.82, 0.1, CREME); med(2.32, 1.73, 0.1, BLAU);
  for (let i = 0; i < 16; i++) {
    const w = (i / 16) * Math.PI * 2, x = B / 2 + Math.cos(w) * 1.93, y = T / 2 + Math.sin(w) * 1.42;
    if (i % 2) bluete(g, x, y, 0.17, 6, ROSE, HELL); else palmette(g, x, y, 0.21, w + Math.PI / 2, CREME, ROSE_D);
  }
  med(1.5, 1.08, 0.09, SAND); med(1.42, 1.01, 0.09, ROSE_D);
  for (let i = 0; i < 12; i++) { const w = (i / 12) * Math.PI * 2; blatt(g, B / 2 + Math.cos(w) * 0.72, T / 2 + Math.sin(w) * 0.52, 0.42, w, i % 2 ? CREME : BLAU); }
  bluete(g, B / 2, T / 2, 0.62, 12, CREME, BLAU); bluete(g, B / 2, T / 2, 0.32, 8, ROSE, HELL);

  // Knüpfung, Farbverlauf der Wolle, leichte Abnutzung
  const d = g.getImageData(0, 0, W, H), p = d.data, kn = hoch ? 3 : 2;
  const zeile = new Float32Array(W);
  for (let y = 0; y < H; y++) {
    const ab = 0.93 + 0.13 * rauschen(3, (y / k) * 1.6, 9), rille = y % kn === 0 ? 0.86 : 1.02;
    if (y % 8 === 0) for (let x = 0; x < W; x++) zeile[x] = 0.92 + 0.15 * rauschen((x / k) * 0.8, (y / k) * 0.8, 12);
    for (let x = 0; x < W; x++) {
      const o = (y * W + x) * 4, f = ab * rille * zeile[x] * (x % kn === 0 ? 0.93 : 1.01) * (0.92 + 0.16 * r());
      p[o] = misch(p[o], 150, 0.12) * f; p[o + 1] = misch(p[o + 1], 132, 0.12) * f; p[o + 2] = misch(p[o + 2], 112, 0.12) * f;
    }
  }
  g.putImageData(d, 0, 0);
  return textur(c, { aniso });
}

function dielenTextur(hoch, aniso) {
  const N = hoch ? 1024 : 512, [c, g] = leinwand(N, N), r = zufall(404);
  const reihen = 8, h = N / reihen;
  for (let j = 0; j < reihen; j++) {
    const v = r() * N;
    for (let i = 0; i < 2; i++) {
      const x0 = v + (i * N) / 2, l = r() * 10 - 5;
      const f = `hsl(${25 + r() * 5},${40 + r() * 8}%,${38 + l}%)`;
      for (const o of [-N, 0]) {
        g.save(); g.beginPath(); g.rect(x0 + o, j * h, N / 2, h); g.clip();
        g.fillStyle = f; g.fillRect(x0 + o, j * h, N / 2, h);
        const q = zufall(j * 7 + i);
        for (let n = 0; n < 46; n++) {
          const y = j * h + q() * h, a = (q() - 0.5) * h * 0.25;
          g.strokeStyle = q() < 0.6 ? `rgba(58,30,12,${0.05 + q() * 0.16})` : `rgba(230,180,120,${q() * 0.13})`;
          g.lineWidth = 0.5 + q() * 1.8; g.beginPath(); g.moveTo(x0 + o, y);
          g.bezierCurveTo(x0 + o + N / 6, y + a, x0 + o + N / 3, y - a, x0 + o + N / 2, y + a * 0.4); g.stroke();
        }
        g.fillStyle = 'rgba(30,14,6,.75)'; g.fillRect(x0 + o, j * h, Math.max(1, N / 512), h);
        g.restore();
      }
    }
    g.fillStyle = 'rgba(30,14,6,.8)'; g.fillRect(0, j * h, N, N / 400);
    g.fillStyle = 'rgba(255,215,160,.16)'; g.fillRect(0, j * h + N / 400, N, N / 512);
  }
  return textur(c, { wdh: [1, 1], aniso });
}

export function baueBoden({ hoch, aniso }) {
  const gruppe = new THREE.Group();
  gruppe.name = 'boden';
  const B = 46, T = 40, dt = dielenTextur(hoch, aniso);
  dt.repeat.set(B / 11, T / 11);
  const dielen = new THREE.Mesh(new THREE.PlaneGeometry(B, T).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: dt, roughness: 0.52, envMapIntensity: 0.7 }));
  nahSchattenAn(dielen.material, { proPunkt: true });
  dielen.position.set(0, -0.07, T / 2 - 8.4);
  dielen.receiveShadow = true;

  const t = new THREE.Mesh(new THREE.PlaneGeometry(TEPPICH.b, TEPPICH.t).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: teppichTextur(hoch, aniso), roughness: 1, envMapIntensity: 0.8 }));
  nahSchattenAn(t.material, { proPunkt: true });
  t.position.set(TEPPICH.x, 0, TEPPICH.z);
  t.receiveShadow = true;
  t.name = 'teppich';

  // Fransen an den Schmalseiten
  const r = zufall(66), pos = [], idx = [];
  for (const s of [-1, 1]) for (let i = 0; i < 150; i++) {
    const z = TEPPICH.z + ((i + 0.5) / 150 - 0.5) * TEPPICH.t, x = (s * TEPPICH.b) / 2, l = 0.32 + r() * 0.16, v = (r() - 0.5) * 0.12, o = pos.length / 3;
    pos.push(x, -0.005, z - 0.03, x, -0.005, z + 0.03, x + s * l, -0.055, z + v + 0.018, x + s * l, -0.055, z + v - 0.018);
    if (s > 0) idx.push(o, o + 1, o + 2, o, o + 2, o + 3); else idx.push(o, o + 2, o + 1, o, o + 3, o + 2);
  }
  const fg = new THREE.BufferGeometry();
  fg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  fg.setIndex(idx); fg.computeVertexNormals();
  const fransen = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ color: 0xcdbb98, roughness: 1 }));
  fransen.receiveShadow = true;
  gruppe.add(dielen, t, fransen);
  return gruppe;
}

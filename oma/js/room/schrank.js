// Weißer Shabby-Chic-Vitrinenschrank mit Geschirr.
import * as THREE from 'three';
import { zufall, rauschen, leinwand, textur, kiste, verschmelze, drehkoerper, faerbe, setze, schlauch, glatt } from './util.js';

export const SCHRANK = { b: 16, oben: 6.55, vorn: -4.2, hinten: -8.2 };

/** Gestrichenes Holz: lange waagrechte Pinselzüge, graue Wischer, durchgeriebene Stellen. */
function anstrich(hoch, aniso) {
  const N = hoch ? 1024 : 512, [c, g] = leinwand(N, N), [bc, b] = leinwand(N, N), r = zufall(812), k = N / 1024;
  g.fillStyle = '#e6e7e6'; g.fillRect(0, 0, N, N);
  b.fillStyle = '#808080'; b.fillRect(0, 0, N, N);
  const zug = (x, y, l, h, f, bf) => {
    const w1 = (r() - 0.5) * 7 * k, w2 = (r() - 0.5) * 7 * k;
    for (const ox of [0, -N]) for (const oy of [0, -N]) {
      if (x + ox + l < 0 || y + oy + h + 9 < 0) continue;
      for (const [z, s] of [[g, f], [b, bf]]) {
        if (!s) continue;
        z.strokeStyle = s; z.lineWidth = h; z.beginPath(); z.moveTo(x + ox, y + oy);
        z.bezierCurveTo(x + ox + l * 0.3, y + oy + w1, x + ox + l * 0.7, y + oy + w2, x + ox + l, y + oy); z.stroke();
      }
    }
  };
  // graublaue Wischer wie auf der Schublade im Foto
  const [wc, w] = leinwand(N, N), bild = w.createImageData(N, N);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const u = x / N, v = y / N;
    // kachelbar durch Überblenden der Ränder
    const n = (a, e) => rauschen(a * 7, e * 17, 21) * 0.6 + rauschen(a * 19, e * 60, 22) * 0.4;
    const bx = glatt(0.85, 1, u), by = glatt(0.85, 1, v);
    const m = (n(u, v) * (1 - bx) + n(u - 1, v) * bx) * (1 - by) + (n(u, v - 1) * (1 - bx) + n(u - 1, v - 1) * bx) * by;
    const a = glatt(0.5, 0.76, m) * 0.5, o = (y * N + x) * 4;
    bild.data[o] = 142; bild.data[o + 1] = 141; bild.data[o + 2] = 142; bild.data[o + 3] = a * 255;
  }
  w.putImageData(bild, 0, 0); g.drawImage(wc, 0, 0);
  for (let i = 0; i < 1050; i++) {
    const hell = r() < 0.56, a = 0.04 + r() * 0.1, l = (120 + r() * 420) * k;
    zug(r() * N, r() * N, l, (0.8 + r() * 3.4) * k, hell ? `rgba(252,252,250,${a})` : `rgba(144,146,148,${a})`, hell ? `rgba(255,255,255,${a * 1.5})` : `rgba(0,0,0,${a * 1.5})`);
  }
  for (let i = 0; i < 70; i++) zug(r() * N, r() * N, (8 + r() * 60) * k, (0.7 + r() * 1.5) * k, `rgba(112,88,66,${0.12 + r() * 0.3})`, 'rgba(0,0,0,.35)');
  return { map: textur(c, { wdh: [1, 1], aniso }), bumpMap: textur(bc, { wdh: [1, 1], farbig: false, aniso }) };
}

function holz(aniso) {
  const N = 512, [c, g] = leinwand(N, N), r = zufall(55);
  g.fillStyle = '#7d431f'; g.fillRect(0, 0, N, N);
  for (let i = 0; i < 420; i++) {
    const x = r() * N, a = 0.05 + r() * 0.2;
    g.strokeStyle = r() < 0.55 ? `rgba(48,20,6,${a})` : `rgba(196,120,62,${a})`;
    g.lineWidth = 0.6 + r() * 3.5; g.beginPath(); g.moveTo(x, 0);
    g.bezierCurveTo(x + r() * 14 - 7, N * 0.3, x + r() * 14 - 7, N * 0.7, x, N); g.stroke();
  }
  for (let i = 0; i < 4; i++) { g.fillStyle = 'rgba(28,10,3,.7)'; g.fillRect((i * N) / 4, 0, 3, N); }
  return textur(c, { wdh: [1, 1], aniso });
}

const FARBE = 0xffffff, ABRIEB = 0xcbc6bd, FUGE = 0x3a2a20;

function korpus() {
  const t = [], r = zufall(7);
  const k = (b, h, tt, x, y, z, f = 0.05, o = {}) => t.push(kiste(b, h, tt, f, { x, y, z, farbe: FARBE, kante: ABRIEB, versatz: r(), ...o }));
  const V = SCHRANK.vorn, tief = 3.9, mz = V - tief / 2;
  // Sockel mit Profil
  k(16.3, 0.62, tief + 0.2, 0, 0.31, mz + 0.05, 0.04);
  k(16.16, 0.16, tief + 0.12, 0, 0.7, mz + 0.03, 0.06);
  k(16, 0.2, tief, 0, 0.88, mz, 0.04);
  // Schubladenkorpus, Deckplatten
  k(15.9, 2.3, tief - 0.3, 0, 2.1, mz - 0.15, 0.02);
  k(16.1, 0.17, tief + 0.1, 0, 3.27, mz + 0.03, 0.06);
  k(16, 0.12, tief, 0, 6.55, mz, 0.03);
  k(16.2, 0.16, tief + 0.14, 0, 6.68, mz + 0.05, 0.05);
  k(16.55, 0.24, tief + 0.34, 0, 6.88, mz + 0.1, 0.09);
  // Seitenwände oben
  for (const s of [-1, 1]) k(0.22, 3.3, tief, s * 7.89, 4.9, mz, 0.03);
  // Lisenen: gliedern Schubladen und Türen
  for (const x of [-7.78, -4.62, 4.62, 7.78]) {
    k(0.44, 2.36, 0.2, x, 2.13, V - 0.06, 0.05);
    k(0.44, 3.2, 0.22, x, 4.94, V - 0.08, 0.05);
  }
  // Schubladen: Fuge, Blatt, umlaufende Profilleiste, vertieftes Feld
  const lade = (x, b) => {
    k(b, 2.2, 0.06, x, 2.13, V - 0.26, 0, { farbe: FUGE, kante: FUGE });
    k(b - 0.1, 2.06, 0.16, x, 2.13, V - 0.12, 0.05);
    const ib = b - 0.42, ih = 1.72;
    for (const s of [-1, 1]) {
      k(ib, 0.1, 0.12, x, 2.13 + (s * ih) / 2, V - 0.01, 0.045);
      k(0.1, ih + 0.1, 0.12, x + (s * ib) / 2, 2.13, V - 0.01, 0.045);
      // dünne dunkle Linie: Schmutz in der Profilkante
      k(ib - 0.12, 0.022, 0.02, x, 2.13 + s * (ih / 2 - 0.065), V - 0.035, 0, { farbe: 0x968b7c, kante: 0x968b7c });
      k(0.022, ih - 0.12, 0.02, x + s * (ib / 2 - 0.065), 2.13, V - 0.035, 0, { farbe: 0x968b7c, kante: 0x968b7c });
    }
  };
  lade(0, 8.8); lade(-6.2, 2.72); lade(6.2, 2.72);
  // Glastüren mit Sprossen
  const tuer = (x, b) => {
    const y0 = 3.42, y1 = 6.46, m = (y0 + y1) / 2, h = y1 - y0, st = 0.3;
    for (const s of [-1, 1]) {
      k(st, h, 0.18, x + s * (b / 2 - st / 2), m, V - 0.08, 0.05);
      k(b - st * 2 + 0.02, st, 0.17, x, m + s * (h / 2 - st / 2), V - 0.08, 0.045);
    }
    k(b - st * 2, 0.11, 0.13, x, y1 - 1.02, V - 0.09, 0.045);
    if (b > 3) k(0.11, 1.0 - st, 0.13, x, y1 - st - (1.0 - st) / 2, V - 0.09, 0.045);
    k(0.03, h, 0.03, x + b / 2 + 0.01, m, V - 0.12, 0, { farbe: FUGE, kante: FUGE });
  };
  tuer(-2.2, 4.36); tuer(2.2, 4.36); tuer(-6.2, 2.7); tuer(6.2, 2.7);
  return verschmelze(t);
}

function beschlaege() {
  const t = [];
  const raute = (x, y, s) => {
    const f = new THREE.Shape([new THREE.Vector2(-0.52 * s, 0), new THREE.Vector2(0, -0.34 * s), new THREE.Vector2(0.52 * s, 0), new THREE.Vector2(0, 0.34 * s)]);
    t.push(setze(faerbe(new THREE.ExtrudeGeometry(f, { depth: 0.02, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.02, bevelSegments: 1 }), 0x2a2320), x, y, SCHRANK.vorn - 0.03));
    t.push(setze(drehkoerper([[0.0, 0.26, 0x4a4039], [0.09, 0.25, 0x4a4039], [0.15, 0.19, 0x3b322c], [0.16, 0.14, 0x352c27], [0.12, 0.08, 0x2a2320], [0.07, 0.04, 0x2a2320], [0.08, 0, 0x2a2320]].reverse(), 20), x, y, SCHRANK.vorn, Math.PI / 2, 0, 0, s));
  };
  raute(0, 2.13, 1.12); raute(-6.2, 2.13, 0.72); raute(6.2, 2.13, 0.72);
  for (const x of [-0.17, 0.17, -5.02, 5.02]) t.push(setze(new THREE.SphereGeometry(0.075, 12, 8).scale(1, 1, 0.9), x, 4.7, SCHRANK.vorn + 0.07));
  for (const x of [-4.38, 4.38, -7.56, 7.56]) for (const y of [3.95, 5.95]) t.push(setze(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), x, y, SCHRANK.vorn + 0.03));
  for (let i = 6; i < t.length; i++) faerbe(t[i], 0x4a3b2c);
  return verschmelze(t);
}

// --- Geschirr ---------------------------------------------------------------
const WEISS = 0xf3f1ea, GELB = 0xd9a92f, GRUEN = 0x7f9148, DGRUEN = 0x3d5a2a;

function tellerStapel(x, z, n, r, rand, y = 3.36) {
  const t = [];
  for (let i = 0; i < n; i++) {
    t.push(setze(drehkoerper([[0, 0.02, WEISS], [r * 0.6, 0.02, WEISS], [r * 0.66, 0.05, WEISS], [r * 0.68, 0.055, rand], [r * 0.95, 0.125, rand], [r * 0.955, 0.127, WEISS], [r, 0.135, WEISS], [r, 0.112, WEISS], [r * 0.62, 0.0, 0xcfccc2], [0, 0, 0xcfccc2]].reverse(), 40), x + (i % 3 - 1) * 0.02, y + i * 0.115, z));
  }
  return t;
}

function tasse(x, y, z, s, dreh, band = GRUEN) {
  const g = verschmelze([
    drehkoerper([[0, 0.02, WEISS], [0.38, 0.02, WEISS], [0.5, 0.1, WEISS], [0.56, 0.2, WEISS], [0.57, 0.21, DGRUEN], [0.575, 0.23, band], [0.6, 0.5, band], [0.6, 0.52, DGRUEN], [0.6, 0.54, WEISS], [0.61, 0.7, WEISS], [0.58, 0.7, WEISS], [0.54, 0.2, WEISS], [0, 0.08, 0xd9d6cc]], 32),
    schlauch([[0.56, 0.6, 0], [0.86, 0.64, 0], [0.95, 0.42, 0], [0.8, 0.22, 0], [0.54, 0.2, 0]], () => 0.045, { laengs: 14, rund: 7, farbe: WEISS }),
  ]);
  return setze(g, x, y, z, 0, dreh, 0, s);
}

function schuessel(x, y, z, r) {
  return setze(drehkoerper([[0, 0, WEISS], [r * 0.42, 0, WEISS], [r * 0.48, 0.05, WEISS], [r * 0.8, 0.28, WEISS], [r * 0.97, 0.52, WEISS], [r, 0.55, WEISS], [r * 0.98, 0.555, DGRUEN], [r * 0.965, 0.55, GELB], [r * 0.83, 0.4, GELB], [r * 0.82, 0.39, DGRUEN], [r * 0.8, 0.37, WEISS], [r * 0.4, 0.09, WEISS], [0, 0.07, WEISS]], 48), x, y, z);
}

function kanne(x, y, z, s) {
  return setze(verschmelze([
    drehkoerper([[0, 0, WEISS], [0.4, 0, WEISS], [0.5, 0.06, WEISS], [0.72, 0.42, WEISS], [0.74, 0.55, GRUEN], [0.66, 0.85, GRUEN], [0.64, 0.87, WEISS], [0.42, 1.06, WEISS], [0.44, 1.1, GELB], [0.3, 1.22, WEISS], [0.07, 1.3, WEISS], [0.12, 1.4, GELB], [0, 1.47, GELB]], 32),
    schlauch([[0.6, 0.42, 0], [0.95, 0.55, 0], [1.05, 0.9, 0], [1.22, 1.08, 0]], (t) => 0.15 - t * 0.09, { laengs: 10, rund: 9, farbe: WEISS }),
    schlauch([[-0.55, 0.9, 0], [-1.0, 0.98, 0], [-1.05, 0.55, 0], [-0.68, 0.32, 0]], () => 0.055, { laengs: 14, rund: 7, farbe: WEISS }),
  ]), x, y, z, 0, 0.35, 0, s);
}

/** Atlas mit drei aufgestellten Tellern: Weihnachtsbaum, Flechtmuster, gelber Rand. */
function tellerAtlas(aniso) {
  const S = 512, [c, g] = leinwand(S * 2, S * 2), r = zufall(1938), M = S / 2;
  const grund = (cx, cy) => {
    const v = g.createRadialGradient(cx, cy, 10, cx, cy, M);
    v.addColorStop(0, '#f4f3ee'); v.addColorStop(0.64, '#efeeea'); v.addColorStop(0.68, '#cfd0ce'); v.addColorStop(0.71, '#f6f5f1'); v.addColorStop(0.97, '#eeede8'); v.addColorStop(1, '#d5d3cc');
    g.fillStyle = v; g.fillRect(cx - M, cy - M, S, S);
  };
  const zweig = (x, y, w, s) => {
    g.save(); g.translate(x, y); g.rotate(w); g.strokeStyle = '#4c5a35'; g.lineWidth = 2.5 * s;
    g.beginPath(); g.moveTo(-28 * s, 0); g.quadraticCurveTo(0, -9 * s, 28 * s, 0); g.stroke();
    for (let i = -3; i <= 3; i++) { g.fillStyle = i % 2 ? '#55703a' : '#7c8b4a'; g.beginPath(); g.ellipse(i * 8 * s, (i % 2 ? -9 : 7) * s, 9 * s, 4 * s, i * 0.5, 0, 7); g.fill(); }
    g.fillStyle = '#a8322b'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc((i - 2) * 9 * s, (i % 2 ? 4 : -4) * s, 3.4 * s, 0, 7); g.fill(); }
    g.restore();
  };
  // 1: Weihnachtsbaum
  grund(M, M);
  for (let i = 0; i < 6; i++) { const w = (i / 6) * Math.PI * 2 + 0.5; zweig(M + Math.cos(w) * M * 0.84, M + Math.sin(w) * M * 0.84, w + Math.PI / 2, 1.05); }
  for (let e = 0; e < 9; e++) {
    const y = M - 142 + e * 27, b = 12 + e * 12.5;
    for (let i = 0; i < 26 + e * 16; i++) {
      const q = r() * 2 - 1, x = M + q * b, yy = y + Math.abs(q) * 15 + r() * 24;
      g.strokeStyle = ['#2c4326', '#3f5a30', '#566d3a', '#22351f'][(r() * 4) | 0]; g.lineWidth = 1.8;
      g.beginPath(); g.moveTo(x, yy); g.lineTo(x + q * 11, yy + 7 + r() * 6); g.stroke();
    }
  }
  g.fillStyle = '#5d4027'; g.fillRect(M - 8, M + 118, 16, 24);
  g.strokeStyle = '#d9c98d'; g.lineWidth = 2;
  for (let e = 1; e < 8; e++) { const y = M - 122 + e * 28, b = 9 + e * 12; g.beginPath(); g.moveTo(M - b, y + 8); g.quadraticCurveTo(M, y + 24, M + b, y + 5); g.stroke(); }
  for (let i = 0; i < 46; i++) { const e = r(), y = M - 120 + e * 225, b = 8 + e * 92; g.fillStyle = ['#b3322c', '#d8a93a', '#c9503c', '#e9dfb8', '#5b7ba0'][i % 5]; g.beginPath(); g.arc(M + (r() * 2 - 1) * b, y + 8, 4.2, 0, 7); g.fill(); }
  g.fillStyle = '#a8322b'; g.beginPath(); g.arc(M, M - 146, 7, 0, 7); g.fill();
  for (const [a, f] of [[-52, '#b3322c'], [-24, '#5b7ba0'], [30, '#d8a93a'], [56, '#7b8f45']]) { g.fillStyle = f; g.fillRect(M + a - 11, M + 128, 24, 16); g.fillStyle = '#efe6c6'; g.fillRect(M + a - 1, M + 128, 3, 16); }
  // 2: Flechtteller – nur Relief in Grautönen
  {
    const cx = M + S, cy = M; grund(cx, cy);
    for (let q = 0; q < 9; q++) {
      const R0 = M * (0.36 + q * 0.07), n = 44;
      for (let i = 0; i < n; i++) {
        const w0 = ((i + (q % 2) / 2) / n) * Math.PI * 2, w1 = w0 + (Math.PI * 2 / n) * 0.8;
        g.strokeStyle = 'rgba(120,122,118,.55)'; g.lineWidth = 15; g.beginPath(); g.arc(cx, cy + 2, R0, w0, w1); g.stroke();
        g.strokeStyle = '#f7f6f1'; g.lineWidth = 11; g.beginPath(); g.arc(cx, cy, R0, w0, w1); g.stroke();
      }
    }
  }
  // 3: gelber Rand mit grünen Blättchen
  {
    const cx = M, cy = M + S; grund(cx, cy);
    g.strokeStyle = '#dcb04a'; g.lineWidth = M * 0.27; g.beginPath(); g.arc(cx, cy, M * 0.83, 0, 7); g.stroke();
    g.strokeStyle = '#5b7434'; g.lineWidth = 4; for (const q of [0.69, 0.965]) { g.beginPath(); g.arc(cx, cy, M * q, 0, 7); g.stroke(); }
    for (let i = 0; i < 22; i++) { const w = (i / 22) * Math.PI * 2; g.save(); g.translate(cx + Math.cos(w) * M * 0.83, cy + Math.sin(w) * M * 0.83); g.rotate(w + 0.7); g.fillStyle = i % 2 ? '#5f8238' : '#b4502f'; g.beginPath(); g.ellipse(0, 0, 16, 7, 0, 0, 7); g.fill(); g.restore(); }
  }
  return textur(c, { aniso });
}

function stehteller(x, z, r, feld, neig = -0.2) {
  const profil = [[0, 0], [0.64, 0], [0.7, 0.04], [0.98, 0.1], [1, 0.12]].map(([a, b]) => new THREE.Vector2(a * r, b * r));
  const g = new THREE.LatheGeometry(profil, 48), p = g.attributes.position, uv = g.attributes.uv;
  const [ox, oy] = [[0.25, 0.75], [0.75, 0.75], [0.25, 0.25]][feld];
  for (let i = 0; i < p.count; i++) uv.setXY(i, ox + (p.getX(i) / r) * 0.248, oy - (p.getZ(i) / r) * 0.248);
  return setze(g, x, 3.38 + r * Math.cos(neig), z, Math.PI / 2 + neig, 0, 0);
}

function kristall(x, y, z) {
  const n = 28, prof = [[0.3, 0], [0.42, 0.04], [0.22, 0.14], [0.3, 0.24], [0.72, 0.5], [0.98, 0.86], [0.9, 0.86], [0.62, 0.52], [0, 0.3]];
  const g = new THREE.LatheGeometry(prof.map((p) => new THREE.Vector2(...p)), n), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { // Schliff und Zackenrand
    const j = i % prof.length, s = Math.floor(i / prof.length), q = s % 2 ? 1.0 : 0.9;
    if (j > 3 && j < 8) { p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); }
    if (j === 5 || j === 6) p.setY(i, p.getY(i) + (s % 2 ? 0.09 : 0));
  }
  const f = g.toNonIndexed(); f.computeVertexNormals();
  return setze(f, x, y, z);
}

export function baueSchrank({ hoch, aniso }) {
  const gruppe = new THREE.Group();
  gruppe.name = 'schrank';
  const farbe = anstrich(hoch, aniso);
  const lack = new THREE.MeshStandardMaterial({ ...farbe, bumpScale: 0.6, vertexColors: true, roughness: 0.72 });
  const k = new THREE.Mesh(korpus(), lack);
  k.castShadow = k.receiveShadow = true;

  // Innenraum
  const V = SCHRANK.vorn, i = [];
  const dunkel = (x, y, z) => new THREE.Color(0xffffff).multiplyScalar(glatt(-11, -4.4, z) * (0.82 + 0.18 * glatt(6.6, 4.5, y)));
  const innen = (b, h, x, y, z, rx, ry) => { const g = new THREE.PlaneGeometry(b, h, 8, 4); const u = g.attributes.uv; for (let q = 0; q < u.count; q++) u.setXY(q, (u.getX(q) * b) / 5, (u.getY(q) * h) / 5); i.push(faerbe(setze(g, x, y, z, rx, ry, 0), dunkel)); };
  innen(15.7, 3.3, 0, 4.95, -7.95, 0, 0);
  innen(15.7, 3.4, 0, 3.36, -6.25, -Math.PI / 2, 0);
  innen(15.7, 3.7, 0, 6.48, -6.1, Math.PI / 2, 0);
  for (const s of [-1, 1]) { innen(3.7, 3.3, s * 7.77, 4.95, -6.1, 0, -s * Math.PI / 2); innen(3.7, 3.3, s * 4.62, 4.95, -6.1, 0, s * Math.PI / 2); innen(3.7, 3.3, s * 4.66, 4.95, -6.1, 0, -s * Math.PI / 2); }
  const im = new THREE.Mesh(verschmelze(i), new THREE.MeshStandardMaterial({ map: holz(aniso), vertexColors: true, roughness: 0.6, side: THREE.DoubleSide }));
  im.receiveShadow = true;

  const g = [
    ...tellerStapel(2.55, -5.75, 8, 1.3, GELB), schuessel(2.55, 4.36, -5.75, 1.12), tasse(2.6, 4.5, -5.75, 1.0, -0.35),
    ...tellerStapel(-3.35, -5.7, 10, 0.92, GRUEN),
    ...tellerStapel(-6.2, -5.9, 5, 0.95, GRUEN), kanne(-6.2, 3.97, -5.9, 0.95),
    tasse(5.5, 3.37, -5.4, 0.72, -0.5), tasse(6.9, 3.37, -5.3, 0.72, 0.4, GELB), tasse(6.2, 3.37, -6.4, 0.8, -0.2), schuessel(6.2, 3.95, -6.5, 0.85),
  ];
  // Zitronen, Oliven und Blätter am Flechtteller und auf dem Stapel
  const frucht = (x, y, z, f, s, r = 0) => g.push(setze(faerbe(new THREE.SphereGeometry(1, 14, 10).scale(1.3, 1, 1), f), x, y, z, 0, 0, r, s));
  const laub = (x, y, z, r, s) => g.push(setze(faerbe(new THREE.SphereGeometry(1, 8, 6).scale(1.5, 0.75, 0.16), DGRUEN), x, y, z, 0.3, r * 0.4, r, s));
  frucht(-2.78, 5.32, -6.75, 0xe3bb2c, 0.23, 0.8); frucht(-2.5, 5.62, -6.8, 0xdcae22, 0.19, 0.3);
  laub(-3.0, 5.62, -6.7, 1.1, 0.25); laub(-2.95, 5.0, -6.65, 2.4, 0.26);
  for (const [x, y] of [[-0.42, 5.0], [-0.33, 4.76], [-0.55, 4.8], [-0.4, 4.55]]) frucht(x, y, -6.55, 0x272536, 0.13, 0.4);
  laub(-0.28, 5.2, -6.6, 0.8, 0.24); laub(-0.58, 4.42, -6.5, -0.6, 0.24); laub(-0.15, 4.62, -6.55, -0.2, 0.2);
  for (let a = 0; a < 5; a++) laub(-3.35 + Math.cos(a * 1.26) * 0.34, 4.66 + (a % 2) * 0.08, -5.7 + Math.sin(a * 1.26) * 0.34, a * 1.26, 0.3);
  frucht(-3.3, 4.86, -5.55, 0xe3bb2c, 0.25, 0.3);
  const glasur = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.22, side: THREE.DoubleSide });
  const geschirr = new THREE.Mesh(verschmelze(g), glasur);
  geschirr.receiveShadow = true;
  const teller = new THREE.Mesh(verschmelze([stehteller(1.05, -7.1, 1.36, 0), stehteller(-1.65, -6.95, 1.3, 1), stehteller(-3.35, -7.35, 1.3, 2), stehteller(6.2, -7.35, 1.2, 2), stehteller(-6.2, -7.4, 1.25, 1)]),
    new THREE.MeshStandardMaterial({ map: tellerAtlas(aniso), roughness: 0.25, side: THREE.DoubleSide }));
  teller.receiveShadow = true;

  const kr = new THREE.Mesh(kristall(-0.75, 3.37, -5.35), new THREE.MeshStandardMaterial({ color: 0xe9f2f4, roughness: 0.04, metalness: 0.9, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 2.2 }));
  kr.renderOrder = 1;

  const be = new THREE.Mesh(beschlaege(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, metalness: 0.55 }));

  // Glasscheiben: nur schräger Lichtschimmer
  const [gc, gg] = leinwand(256, 128), v = gg.createLinearGradient(0, 128, 256, 0);
  for (const [p, a] of [[0, 0.03], [0.3, 0.05], [0.36, 0.2], [0.46, 0.17], [0.5, 0.05], [0.56, 0.12], [0.6, 0.04], [1, 0.03]]) v.addColorStop(p, `rgba(235,242,245,${a})`);
  gg.fillStyle = v; gg.fillRect(0, 0, 256, 128);
  const scheiben = [[-2.2, 4.1], [2.2, 4.1], [-6.2, 2.4], [6.2, 2.4]].map(([x, b]) => setze(new THREE.PlaneGeometry(b, 2.6), x, 4.94, V - 0.13));
  const glas = new THREE.Mesh(verschmelze(scheiben), new THREE.MeshStandardMaterial({ map: textur(gc), transparent: true, depthWrite: false, roughness: 0.3 }));
  glas.renderOrder = 2;

  gruppe.scale.y = SCHRANK.oben / 7; // Möbel ist auf Höhe 7 gezeichnet
  gruppe.add(im, geschirr, teller, kr, k, be, glas);
  return gruppe;
}

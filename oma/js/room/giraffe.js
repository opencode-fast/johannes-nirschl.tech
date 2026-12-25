// Zerliebte Plüschgiraffe. Lokal: Kopf +X, Beine +Z, Dicke entlang Y – sie liegt auf der Seite.
import * as THREE from 'three';
import { zufall, rauschen, leinwand, textur, verschmelze, faerbe, setze, schlauch, glatt } from './util.js';

function fellTextur(aniso) {
  const N = 512, [c, g] = leinwand(N, N), r = zufall(909);
  g.fillStyle = '#e3bd22'; g.fillRect(0, 0, N, N);
  const flecken = [[70, 80, 62], [235, 60, 50], [400, 100, 66], [150, 215, 56], [320, 230, 60], [470, 260, 46], [50, 350, 58], [215, 375, 64], [385, 390, 56], [120, 480, 40], [300, 490, 42]];
  for (const [x, y, s] of flecken) for (const ox of [-N, 0, N]) for (const oy of [-N, 0, N]) {
    const q = zufall(x * 31 + y), n = 7, pts = [];
    for (let i = 0; i < n; i++) { const w = (i / n) * Math.PI * 2 + q() * 0.4, l = s * (0.72 + q() * 0.45); pts.push([x + ox + Math.cos(w) * l, y + oy + Math.sin(w) * l]); }
    for (const [f, k] of [['#a8791d', 1.07], ['#3b2012', 1]]) {
      g.fillStyle = f; g.beginPath();
      for (let i = 0; i <= n; i++) {
        const a = pts[i % n], b = pts[(i + 1) % n], z = (p, d) => (d ? y + oy : x + ox) + (p[d] - (d ? y + oy : x + ox)) * k;
        const mx = (z(a, 0) + z(b, 0)) / 2, my = (z(a, 1) + z(b, 1)) / 2;
        if (i) g.quadraticCurveTo(z(a, 0), z(a, 1), mx, my); else g.moveTo(mx, my);
      }
      g.fill();
    }
  }
  for (let i = 0; i < 15000; i++) { // Frottee-Schlingen
    const x = r() * N, y = r() * N, w = r() * 6.3;
    g.strokeStyle = r() < 0.5 ? `rgba(255,240,150,${0.08 + r() * 0.2})` : `rgba(60,32,8,${0.08 + r() * 0.22})`;
    g.lineWidth = 1.4; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(w) * 6, y + Math.sin(w) * 6); g.stroke();
  }
  return textur(c, { wdh: [1, 1], aniso });
}

/** Rundet das Ende eines Schlauchs ab statt es stumpf abzuschneiden. */
const kuppe = (q, ab) => (q <= ab ? 1 : Math.sqrt(Math.max(0.0004, 1 - ((q - ab) / (1 - ab)) ** 2)));

const DUNKEL = 0x2a1a12;

export function baueGiraffe({ hoch, aniso }) {
  const t = [], r = zufall(17), rund = hoch ? 16 : 11;
  const enden = (ab) => (q) => new THREE.Color(0xffffff).lerp(new THREE.Color(DUNKEL), glatt(ab, ab + 0.06, q));
  const M = 0.95;
  // Rumpf und Hals aus einem Stück
  t.push(schlauch([[-0.52, 0, 0.02], [-0.3, 0.02, -0.02], [0.05, 0, 0.02], [0.3, 0.02, -0.08], [0.5, 0.05, -0.26], [0.68, 0.04, -0.42]],
    (q) => 0.02 + 0.27 * Math.pow(Math.sin(Math.min(1, q * 2.6 + 0.08) * Math.PI / 2), 0.7) * (1 - 0.56 * glatt(0.42, 0.78, q)), { laengs: 26, rund, uvMass: M, flach: 0.82 }));
  // Kopf mit Schnauze
  t.push(schlauch([[0.6, 0.05, -0.46], [0.74, 0.06, -0.47], [0.9, 0.05, -0.4], [1.04, 0.03, -0.32]], (q) => 0.02 + 0.155 * Math.pow(Math.sin(Math.min(1, q * 1.5 + 0.12) * Math.PI / 2), 0.8) * (1 - 0.35 * q) * kuppe(q, 0.72), { laengs: 18, rund, uvMass: M }));
  // vier schlaffe Beine
  const bein = (a, b, c, d) => t.push(schlauch([a, b, c, d], (q) => (0.115 - 0.035 * q) * kuppe(q, 0.86), { laengs: 14, rund: rund - 3, uvMass: M, farbe: enden(0.76) }));
  bein([0.24, 0.05, 0.08], [0.32, 0.09, 0.3], [0.3, 0.1, 0.5], [0.42, 0.08, 0.68]);
  bein([0.12, -0.1, 0.1], [0.1, -0.12, 0.32], [0.16, -0.12, 0.52], [0.08, -0.12, 0.66]);
  bein([-0.36, 0.07, 0.08], [-0.42, 0.1, 0.32], [-0.36, 0.13, 0.48], [-0.5, 0.1, 0.65]);
  bein([-0.42, -0.1, 0.06], [-0.56, -0.12, 0.28], [-0.66, -0.12, 0.42], [-0.68, -0.12, 0.58]);
  // Schwanz, Ohren, Hörnchen
  t.push(schlauch([[-0.5, 0.03, -0.06], [-0.64, 0.05, -0.12], [-0.7, 0.04, -0.26]], () => 0.035, { laengs: 7, rund: 7, uvMass: M, farbe: enden(0.6) }));
  for (const s of [-1, 1]) {
    t.push(setze(new THREE.SphereGeometry(1, 10, 8).scale(0.15, 0.03, 0.075), 0.58, 0.06 + s * 0.13, -0.55, s * 0.5, 0.7, 0));
    t.push(schlauch([[0.7, 0.05 + s * 0.06, -0.58], [0.68, 0.05 + s * 0.09, -0.73]], (q) => (0.028 + q * 0.018) * kuppe(q, 0.6), { laengs: 9, rund: 7, farbe: enden(0.45) }));
    t.push(faerbe(setze(new THREE.SphereGeometry(0.028, 10, 8), 0.83, 0.05 + s * 0.128, -0.45), 0x080605));
  }
  // Knautschen
  for (const g of t) {
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      p.setXYZ(i, x + (rauschen(z * 5 + 3, y * 5 + 7, 2) - 0.5) * 0.07, y + (rauschen(x * 6 + 20, z * 6 + 20, 3) - 0.5) * 0.11, z + (rauschen(x * 5 + 40, y * 5 + 11, 4) - 0.5) * 0.07);
    }
    g.computeVertexNormals();
  }
  // Fransen an Hufen, Schwanz und Mähne
  const franse = (x, y, z, dx, dy, dz, n, l, f = DUNKEL) => {
    for (let i = 0; i < n; i++) {
      const v = new THREE.Vector3(dx + (r() - 0.5) * 1.3, dy + (r() - 0.5) * 1.1, dz + (r() - 0.5) * 1.3).normalize();
      const g = faerbe(new THREE.ConeGeometry(0.014, l * (0.7 + r() * 0.6), 4).translate(0, l / 2, 0), f);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
      t.push(g.translate(x + (r() - 0.5) * 0.09, y + (r() - 0.5) * 0.07, z + (r() - 0.5) * 0.05));
    }
  };
  franse(0.42, 0.08, 0.67, 0.4, 0.1, 1, 11, 0.13); franse(0.08, -0.12, 0.65, -0.2, 0, 1, 11, 0.13);
  franse(-0.5, 0.1, 0.64, -0.5, 0.1, 1, 11, 0.13); franse(-0.68, -0.12, 0.57, -0.3, 0, 1, 11, 0.13);
  franse(-0.7, 0.04, -0.27, -0.2, 0.1, -1, 9, 0.15);
  for (let i = 0; i < 9; i++) franse(0.33 + i * 0.04, 0.04, -0.27 - i * 0.034, -0.7, 0.1, -0.7, 2, 0.1, 0x4a2a16);
  const g = verschmelze(t);
  g.computeBoundingSphere();
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: fellTextur(aniso), vertexColors: true, roughness: 0.95 }));
  m.castShadow = m.receiveShadow = true;
  const o = new THREE.Group();
  o.name = 'giraffe';
  o.add(m);
  return o;
}

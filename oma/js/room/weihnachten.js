// Weihnachtsdeko: Baum, Lichterketten, Girlande, Geschenke, Kranz, Schwibbogen, Stern im Fenster.
import * as THREE from 'three';
import { SCHRANK } from './schrank.js';
import { zufall, leinwand, textur, kiste, verschmelze, drehkoerper, faerbe, setze, schlauch, fleckTextur } from './util.js';

const BAUM = { x: -9.35, z: -1.9, h: 8.75, r: 2.35 };

function zweigTextur() {
  const [c, g] = leinwand(256, 128), r = zufall(3);
  g.strokeStyle = '#4a3a22'; g.lineWidth = 4; g.beginPath(); g.moveTo(0, 64); g.lineTo(244, 64); g.stroke();
  for (let i = 0; i < 420; i++) {
    const x = r() * 246, s = r() < 0.5 ? -1 : 1, l = (34 + r() * 26) * (1 - (x / 256) * 0.55) * Math.min(1, 0.45 + x / 60);
    g.strokeStyle = ['#2c5c34', '#3a7440', '#4a8449', '#639a58', '#336839'][(r() * 5) | 0]; g.lineWidth = 1.9;
    g.beginPath(); g.moveTo(x, 64 + s * 2); g.lineTo(x + l * 0.72, 64 + s * l); g.stroke();
  }
  return textur(c);
}

function zweigForm() {
  // Zwei gekreuzte, leicht hängende Karten; Länge 1 entlang +X
  const t = [];
  for (const w of [0.5, -0.75]) {
    const g = new THREE.PlaneGeometry(1, 0.62, 3, 1).translate(0.5, 0, 0).rotateX(Math.PI / 2 + w), p = g.attributes.position, n = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setY(i, p.getY(i) - 0.2 * x * x); n.setXYZ(i, 0.45, 0.85, p.getZ(i) * 0.9); }
    t.push(g);
  }
  return verschmelze(t);
}

function stern5(a, b, d) {
  const s = new THREE.Shape();
  for (let i = 0; i < 10; i++) { const w = (i / 10) * Math.PI * 2 + Math.PI / 2, q = i % 2 ? b : a; if (i) s.lineTo(Math.cos(w) * q, Math.sin(w) * q); else s.moveTo(Math.cos(w) * q, Math.sin(w) * q); }
  return new THREE.ExtrudeGeometry(s, { depth: d, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.08, bevelSegments: 1 }).translate(0, 0, -d / 2);
}

export function baueWeihnachten({ hoch, renderer, fenster, wandZ, bodenFleck }) {
  const gruppe = new THREE.Group();
  gruppe.name = 'weihnachten';
  const r = zufall(2412), o = new THREE.Object3D(), F = new THREE.Color();
  const zweige = [], kugeln = [], lichter = []; // {p, q, s, f}
  const zweig = (x, y, z, rx, ry, rz, s, f) => { o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YZX'); o.scale.setScalar(s); o.updateMatrix(); zweige.push([o.matrix.clone(), f]); };
  const { x: BX, z: BZ, h: BH, r: BR } = BAUM;
  const radiusBei = (y) => BR * Math.pow(Math.max(0, 1 - (y - 0.9) / (BH - 0.9)), 0.88);

  // --- Baum
  const lagen = hoch ? 28 : 20;
  for (let e = 0; e < lagen; e++) {
    const q = e / (lagen - 1), y = 1.15 + Math.pow(q, 0.92) * (BH - 1.75), R = radiusBei(y) + 0.12, n = Math.round(6 + R * (hoch ? 7.4 : 5.6));
    for (let i = 0; i < n; i++) {
      const w = ((i + (e % 2) * 0.5 + (r() - 0.5) * 0.45) / n) * Math.PI * 2, l = R * (0.84 + r() * 0.26);
      zweig(BX, y + r() * 0.18, BZ, (r() - 0.5) * 0.7, w, -0.16 + q * 0.62 + (r() - 0.5) * 0.16, l, 0.72 + r() * 0.5);
      if (i % 2 === 0 && R > 0.7) zweig(BX + Math.cos(w + 0.2) * l * 0.42, y - 0.05, BZ - Math.sin(w + 0.2) * l * 0.42, r(), w + (r() - 0.5) * 1.1, -0.2 + q * 0.5, l * 0.62, 0.75 + r() * 0.5);
    }
  }
  zweig(BX, BH - 1.0, BZ, 0, 0, 1.55, 0.95, 1.1);
  const dunkel = 0x1c3a22, fest = [];
  fest.push(faerbe(setze(new THREE.ConeGeometry(BR * 0.5, BH - 1.6, 18, 1), BX, 1.1 + (BH - 1.6) / 2, BZ), dunkel));
  fest.push(faerbe(setze(new THREE.CylinderGeometry(0.2, 0.24, 1.4, 12), BX, 0.65, BZ), 0x4a3220));
  fest.push(setze(drehkoerper([[0, 0, 0x7d1f1f], [0.8, 0, 0x7d1f1f], [0.95, 0.55, 0x962a26], [1.02, 0.6, 0xc09a4a], [1.02, 0.7, 0xc09a4a], [0.2, 0.62, 0x3a2a1c]], 28), BX, -0.02, BZ));

  for (let i = 0, n = 58; i < n; i++) { // Kugeln in goldener Spirale
    const y = 1.35 + Math.pow(i / n, 1.25) * (BH - 2.7), w = i * 2.39996, R = radiusBei(y) * 0.99, s = 0.2 - (y / BH) * 0.07 + r() * 0.03;
    kugeln.push([BX + Math.cos(w) * R, y - 0.24, BZ + Math.sin(w) * R, s, [0xb01e22, 0xd3a03a, 0xb01e22, 0xe8dcc4, 0x8c1a2a][i % 5]]);
  }
  for (let i = 0, n = hoch ? 120 : 84; i < n; i++) {
    const q = i / n, y = 1.2 + Math.pow(q, 1.2) * (BH - 2.1), w = q * Math.PI * 2 * 11, R = radiusBei(y) * 1.03 + 0.03;
    lichter.push([BX + Math.cos(w) * R, y - 0.05, BZ + Math.sin(w) * R, 1]);
  }

  // --- Girlande mit Lichterkette am Schrankgesims
  const kabel = [], bogen = 4, y0 = SCHRANK.oben - 0.12, zv = -3.72, Bb = 16.1 / bogen;
  for (let b = 0; b < bogen; b++) {
    const pkt = (t) => [-8.05 + (b + t) * Bb, y0 - 0.52 * 4 * t * (1 - t), zv + 0.04 * Math.sin(t * 9)];
    kabel.push(schlauch([0, 0.25, 0.5, 0.75, 1].map(pkt), () => 0.035, { laengs: 16, rund: 5, farbe: 0x24402a }));
    const n = hoch ? 22 : 15;
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, p = pkt(t);
      zweig(p[0], p[1], p[2], r() * 6, (r() - 0.5) * 0.5 + (i % 2 ? Math.PI : 0), -(0.5 - t) * (i % 2 ? -0.5 : 0.5) + (r() - 0.5) * 0.7, 0.58 + r() * 0.16, 0.85 + r() * 0.4);
      if (i % 3 === 1) lichter.push([p[0], p[1] - 0.08, p[2] + 0.13, 0.95]);
    }
    if (b) { // rote Schleife an den Aufhängepunkten
      const x = -8.05 + b * Bb;
      for (const s of [-1, 1]) {
        kabel.push(faerbe(setze(new THREE.TorusGeometry(0.17, 0.055, 7, 16).scale(1.35, 0.85, 1), x + s * 0.21, y0 + 0.03, zv + 0.2, 0, s * 0.4, s * 0.35), 0xa81e22));
        kabel.push(setze(kiste(0.12, 0.62, 0.03, 0.01, { farbe: 0xa81e22 }), x + s * 0.12, y0 - 0.34, zv + 0.2, 0, 0, s * 0.24));
      }
      kabel.push(faerbe(setze(new THREE.SphereGeometry(0.085, 10, 8), x, y0 + 0.03, zv + 0.25), 0xc4282c));
    } else kugeln.push([-8.05, y0 - 0.1, zv + 0.1, 0.14, 0xd3a03a], [8.05, y0 - 0.1, zv + 0.1, 0.14, 0xd3a03a]);
    kugeln.push([-8.05 + (b + 0.5) * Bb, y0 - 0.78, zv + 0.12, 0.15, b % 2 ? 0xb01e22 : 0xd3a03a]);
  }
  fest.push(...kabel);

  // --- Kranz an der Wand
  const KX = 5.35, KY = 8.75, KZ = wandZ + 0.22;
  for (let i = 0; i < 84; i++) {
    const w = (i / 84) * Math.PI * 2, q = 0.8 + ((i % 3) - 1) * 0.13;
    zweig(KX + Math.cos(w) * q, KY + Math.sin(w) * q, KZ, r() * 6, 0, w + Math.PI / 2 + ((i % 3) - 1) * -0.42, 0.6, 0.85 + r() * 0.4);
    if (i % 9 === 0) kugeln.push([KX + Math.cos(w) * 0.82, KY + Math.sin(w) * 0.82, KZ + 0.24, 0.12, i % 2 ? 0xd3a03a : 0xb01e22]);
    if (i % 11 === 3) lichter.push([KX + Math.cos(w) * 0.88, KY + Math.sin(w) * 0.88, KZ + 0.26, 0.8]);
  }
  for (const s of [-1, 1]) {
    fest.push(faerbe(setze(new THREE.TorusGeometry(0.2, 0.07, 8, 18).scale(1.4, 0.9, 1), KX + s * 0.27, KY - 0.8, KZ + 0.32, 0, s * 0.35, s * 0.3), 0xa81e22));
    fest.push(setze(kiste(0.17, 0.85, 0.04, 0.015, { farbe: 0xa81e22 }), KX + s * 0.17, KY - 1.28, KZ + 0.3, 0, 0, s * 0.2));
  }
  fest.push(faerbe(setze(new THREE.SphereGeometry(0.12, 12, 8), KX, KY - 0.8, KZ + 0.38), 0xc4282c));

  // --- Schwibbogen aus dem Erzgebirge auf dem Schrank
  const SX = -0.95, SY = SCHRANK.oben + 0.02, SZ = -5.1, hell = 0xd2a266, dkl = 0xa97845;
  {
    const a = new THREE.Shape();
    a.absarc(0, 0.3, 1.75, 0, Math.PI, false); a.lineTo(-1.55, 0.3); a.absarc(0, 0.3, 1.55, Math.PI, 0, true); a.closePath();
    fest.push(faerbe(setze(new THREE.ExtrudeGeometry(a, { depth: 0.16, bevelEnabled: false, curveSegments: 28 }), SX, SY, SZ - 0.08), hell));
    fest.push(kiste(3.9, 0.3, 0.62, 0.04, { x: SX, y: SY + 0.15, z: SZ, farbe: hell, kante: dkl }));
    const flach = (form, x, y, f, z = 0) => fest.push(faerbe(setze(new THREE.ExtrudeGeometry(form, { depth: 0.07, bevelEnabled: false }), SX + x, SY + y, SZ - 0.035 + z), f));
    const tanne = (h) => { const t = new THREE.Shape(); t.moveTo(-0.04, 0); t.lineTo(-0.04, h * 0.14);
      for (let i = 0; i < 3; i++) { t.lineTo(-h * (0.32 - i * 0.08), h * (0.14 + i * 0.27)); t.lineTo(-h * (0.1 - i * 0.03), h * (0.41 + i * 0.27)); }
      t.lineTo(0, h * 1.08);
      for (let i = 2; i >= 0; i--) { t.lineTo(h * (0.1 - i * 0.03), h * (0.41 + i * 0.27)); t.lineTo(h * (0.32 - i * 0.08), h * (0.14 + i * 0.27)); }
      t.lineTo(0.04, h * 0.14); t.lineTo(0.04, 0); return t; };
    flach(tanne(0.85), -1.05, 0.3, 0x47663a); flach(tanne(1.1), -0.62, 0.3, 0x3c5a33, -0.1); flach(tanne(0.75), 1.08, 0.3, 0x47663a);
    const haus = new THREE.Shape([[-0.3, 0], [-0.3, 0.5], [-0.38, 0.5], [0, 0.88], [0.38, 0.5], [0.3, 0.5], [0.3, 0]].map((p) => new THREE.Vector2(...p)));
    haus.holes.push(new THREE.Path([[-0.18, 0.18], [-0.04, 0.18], [-0.04, 0.4], [-0.18, 0.4]].map((p) => new THREE.Vector2(...p))), new THREE.Path([[0.05, 0], [0.2, 0], [0.2, 0.36], [0.05, 0.36]].map((p) => new THREE.Vector2(...p))));
    flach(haus, 0.5, 0.3, dkl);
    // Hund und Mensch als kleine Holzfiguren
    fest.push(setze(drehkoerper([[0, 0, 0x8c2a24], [0.13, 0, 0x8c2a24], [0.1, 0.34, 0x8c2a24], [0.05, 0.4, 0xe8c79c], [0.09, 0.48, 0xe8c79c], [0.05, 0.57, 0x2f3a55], [0, 0.66, 0x2f3a55]], 12), SX - 0.2, SY + 0.3, SZ + 0.05));
    fest.push(kiste(0.24, 0.1, 0.07, 0.03, { x: SX + 0.07, y: SY + 0.44, z: SZ + 0.05, farbe: 0xf1ede2 }), kiste(0.1, 0.1, 0.07, 0.03, { x: SX + 0.19, y: SY + 0.53, z: SZ + 0.05, farbe: 0x2b2320 }));
    for (const x of [-0.02, 0.15]) fest.push(kiste(0.03, 0.1, 0.05, 0, { x: SX + x, y: SY + 0.35, z: SZ + 0.05, farbe: 0xf1ede2 }));
    for (let i = 0; i < 7; i++) {
      const w = Math.PI * (0.06 + (i / 6) * 0.88), x = SX + Math.cos(w) * 1.68, y = SY + 0.3 + Math.sin(w) * 1.68;
      fest.push(faerbe(setze(new THREE.CylinderGeometry(0.1, 0.07, 0.08, 10), x, y + 0.06, SZ), dkl), faerbe(setze(new THREE.CylinderGeometry(0.045, 0.045, 0.3, 8), x, y + 0.24, SZ), 0xf4ead2));
      lichter.push([x, y + 0.45, SZ, 1.05]);
    }
  }

  // --- Geschenke (alle links von x = −6, freie Fläche bleibt frei)
  const pakete = [];
  const paket = (x, z, b, h, t, w, f, band, y = 0) => {
    const g = [kiste(b, h, t, 0.03, { farbe: f, kachel: 1.4 }), kiste(b + 0.025, h + 0.025, 0.2, 0.01, { farbe: band, kachel: 90 }), kiste(0.2, h + 0.025, t + 0.025, 0.01, { farbe: band, kachel: 90 })];
    for (const s of [-1, 1]) for (const q of [0, 1]) g.push(faerbe(setze(new THREE.TorusGeometry(0.17, 0.045, 6, 16).scale(1.3, 0.8, 1.5), s * 0.17 * (q ? 0.5 : 1), h / 2 + 0.13, q ? s * 0.16 : 0, 0.5 * q, q ? Math.PI / 2 : 0, s * 0.45), band));
    g.forEach((q) => { const u = q.attributes.uv; if (q.type === 'TorusGeometry') for (let i = 0; i < u.count; i++) u.setXY(i, 0.02, 0.02); });
    const m = verschmelze(g); pakete.push(setze(m, x, y + h / 2, z, 0, w, 0));
  };
  paket(-7.6, 0.55, 1.7, 1.05, 1.3, 0.35, 0xa3242a, 0xe0b653);
  paket(-9.5, 1.15, 1.9, 1.35, 1.45, -0.2, 0x2f5a3c, 0xe9e0cc);
  paket(-7.5, 0.5, 1.05, 0.62, 0.85, -0.25, 0xe9dcc0, 0xa3242a, 1.06);
  paket(-7.15, 2.35, 1.1, 0.8, 1.0, -0.5, 0x35507d, 0xe9e0cc);
  paket(-8.6, 2.75, 1.35, 0.6, 1.0, 0.25, 0xd6a640, 0xa3242a);
  const [pc, pg] = leinwand(256, 256); pg.fillStyle = '#fff'; pg.fillRect(0, 0, 256, 256);
  const pr = zufall(8);
  for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { // Schneeflockenpapier
    const x = i * 64 + 32 + (j % 2) * 16 - 8, y = j * 64 + 32, l = 11 + pr() * 7;
    pg.strokeStyle = 'rgba(60,40,30,.33)'; pg.lineWidth = 3;
    for (let k = 0; k < 3; k++) { const w = k * 1.047; pg.beginPath(); pg.moveTo(x - Math.cos(w) * l, y - Math.sin(w) * l); pg.lineTo(x + Math.cos(w) * l, y + Math.sin(w) * l); pg.stroke(); }
  }
  const pm = new THREE.Mesh(verschmelze(pakete), new THREE.MeshStandardMaterial({ map: textur(pc, { wdh: [1, 1] }), vertexColors: true, roughness: 0.42 }));
  pm.castShadow = pm.receiveShadow = true;

  const fm = new THREE.Mesh(verschmelze(fest), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }));
  fm.castShadow = true;

  // --- Instanzen
  const zm = new THREE.InstancedMesh(zweigForm(), new THREE.MeshStandardMaterial({ map: zweigTextur(), alphaTest: 0.38, side: THREE.DoubleSide, roughness: 0.85 }), zweige.length);
  zweige.forEach(([m, f], i) => { zm.setMatrixAt(i, m); zm.setColorAt(i, F.setRGB(f, f, f * 0.94)); });
  zm.receiveShadow = true;
  const km = new THREE.InstancedMesh(new THREE.SphereGeometry(1, hoch ? 20 : 14, hoch ? 14 : 9), new THREE.MeshStandardMaterial({ metalness: 0.55, roughness: 0.2, envMapIntensity: 1.5 }), kugeln.length);
  kugeln.forEach(([x, y, z, s, f], i) => { km.setMatrixAt(i, o.matrix.makeScale(s, s, s).setPosition(x, y, z)); km.setColorAt(i, F.set(f)); });
  const lm = new THREE.InstancedMesh(new THREE.SphereGeometry(0.055, 8, 6).scale(1, 1.5, 1), new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.75, 0.85) }), lichter.length);
  lichter.forEach(([x, y, z, s], i) => lm.setMatrixAt(i, o.matrix.makeScale(s, s, s).setPosition(x, y, z)));
  for (const m of [zm, km, lm]) m.computeBoundingSphere();

  // --- Lichthöfe als Punkte, funkeln im Shader
  const pg3 = new THREE.BufferGeometry();
  pg3.setAttribute('position', new THREE.Float32BufferAttribute(lichter.flatMap(([x, y, z]) => [x, y, z + 0.08]), 3));
  pg3.setAttribute('aPhase', new THREE.Float32BufferAttribute(lichter.map(() => r() * 6.283), 1));
  const u = { uT: { value: 0 }, uH: { value: 800 }, uStark: { value: 1 }, uBild: { value: fleckTextur() } };
  const glimm = new THREE.Points(pg3, new THREE.ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `uniform float uT, uH; attribute float aPhase; varying float vA;
      void main(){ vec4 p = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * p;
        vA = 0.8 + 0.2 * sin(uT * 1.6 + aPhase) * sin(uT * 0.7 + aPhase * 3.0);
        gl_PointSize = 0.8 * projectionMatrix[1][1] * uH * 0.5 / -p.z; }`,
    fragmentShader: `uniform sampler2D uBild; uniform float uStark; varying float vA;
      void main(){ float a = texture2D(uBild, gl_PointCoord).a; gl_FragColor = vec4(vec3(1.0, 0.56, 0.2) * a * a * vA * uStark, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  const gr = new THREE.Vector2();
  glimm.onBeforeRender = () => { const z = renderer.getRenderTarget(); u.uH.value = z ? z.height : renderer.getDrawingBufferSize(gr).y; };
  glimm.renderOrder = 5;

  // --- Baumspitze und Herrnhuter Stern im Fenster
  const leucht = [faerbe(setze(stern5(0.55, 0.24, 0.1), BX, BH + 0.12, BZ), 0xffc95a)];
  const HX = fenster.x + 0.85, HY = fenster.y + 0.95, HZ = wandZ + 0.35, ri = new THREE.Vector3(), auf = new THREE.Vector3(0, 1, 0), qu = new THREE.Quaternion();
  for (let i = 0; i < 26; i++) {
    const y = 1 - ((i + 0.5) / 26) * 2, w = i * 2.39996, q = Math.sqrt(1 - y * y);
    ri.set(Math.cos(w) * q, y, Math.sin(w) * q);
    leucht.push(faerbe(new THREE.ConeGeometry(0.115, 0.6, 4, 1, true).translate(0, 0.46, 0).applyQuaternion(qu.setFromUnitVectors(auf, ri)).translate(HX, HY, HZ), i % 2 ? 0xffd98a : 0xf0562a));
  }
  leucht.push(faerbe(setze(new THREE.CylinderGeometry(0.012, 0.012, 1.9, 5), HX, HY + 0.95, HZ), 0x6a5a40));
  const sm = new THREE.Mesh(verschmelze(leucht), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, flatShading: true }));
  sm.material.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor.rgb * 0.85;'); };
  sm.material.customProgramCacheKey = () => 'leuchtstern';

  gruppe.add(bodenFleck(6.4, BX, BZ), bodenFleck(5.4, -8.2, 1.4), fm, pm, zm, km, lm, glimm, sm);
  return { gruppe, u, licht: new THREE.Vector3(BX + 2.2, 4.6, BZ + 3.0) };
}

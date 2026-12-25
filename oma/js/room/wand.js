// Stubenwand, Fenster mit Winterlandschaft, Vorhang, Wandlampe, Foto, Vase und Zimmerpflanze.
import * as THREE from 'three';
import { SCHRANK } from './schrank.js';
import { zufall, rauschen, leinwand, textur, kiste, verschmelze, drehkoerper, faerbe, setze, schlauch, fleckTextur, misch, glatt } from './util.js';

const WZ = -8.4, OBEN = 13.4;
const F = { x: 11.05, y: 6.35, b: 3.7, h: 5.6 }; // Fensteröffnung

function tapete(hoch, aniso) {
  const N = hoch ? 512 : 256, [c, g] = leinwand(N, N), r = zufall(222), k = N / 512;
  g.fillStyle = '#d9bd92'; g.fillRect(0, 0, N, N);
  g.scale(k, k);
  for (let i = 0; i < 4; i++) { g.fillStyle = i % 2 ? 'rgba(255,240,205,.13)' : 'rgba(150,105,60,.05)'; g.fillRect(i * 128, 0, 128, 512); }
  const ornament = (x, y) => {
    for (const s of [-1, 1]) {
      g.save(); g.translate(x, y); g.scale(s, 1);
      g.strokeStyle = 'rgba(158,108,68,.30)'; g.fillStyle = 'rgba(158,108,68,.24)'; g.lineWidth = 3;
      g.beginPath(); g.moveTo(0, 62); g.bezierCurveTo(46, 40, 50, -2, 22, -14); g.bezierCurveTo(2, -20, 4, 8, 20, 4); g.stroke();
      for (const [a, b, w] of [[34, 30, 0.7], [40, 6, 1.3], [16, 48, 0.4]]) { g.beginPath(); g.ellipse(a, b, 13, 5, w, 0, 7); g.fill(); }
      g.restore();
    }
    g.fillStyle = 'rgba(158,96,70,.26)';
    for (let i = 0; i < 6; i++) { const w = (i / 6) * 6.283; g.beginPath(); g.ellipse(x + Math.cos(w) * 10, y - 34 + Math.sin(w) * 10, 8, 5.5, w, 0, 7); g.fill(); }
  };
  for (const [x, y] of [[64, 128], [320, 128], [192, 384], [448, 384]]) ornament(x, y);
  for (let i = 0; i < 5000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,245,220,.06)' : 'rgba(90,60,30,.05)'; g.fillRect(r() * 512, r() * 512, 2, 2); }
  return textur(c, { wdh: [1, 1], aniso });
}

function baueWand(hoch, aniso) {
  const f = new THREE.Shape([[-23, -0.1], [23, -0.1], [23, OBEN], [-23, OBEN]].map((p) => new THREE.Vector2(...p)));
  const l = [[-1, -1], [-1, 1], [1, 1], [1, -1]].map(([a, b]) => new THREE.Vector2(F.x + (a * F.b) / 2, F.y + (b * F.h) / 2));
  f.holes.push(new THREE.Path(l));
  const hinten = new THREE.ShapeGeometry(f).translate(0, 0, WZ);
  const seiten = [-1, 1].map((s) => {
    const g = new THREE.PlaneGeometry(40, OBEN + 0.1), u = g.attributes.uv;
    for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) * 40, u.getY(i) * OBEN);
    return setze(g, s * 23, OBEN / 2, WZ + 20, 0, -s * Math.PI / 2, 0);
  });
  const g = verschmelze([hinten, ...seiten]), u = g.attributes.uv;
  for (let i = 0; i < u.count; i++) u.setXY(i, u.getX(i) / 5, u.getY(i) / 5);
  const wand = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tapete(hoch, aniso), roughness: 0.95 }));
  wand.receiveShadow = true;
  // Fußleiste, Stuck und Decke
  const w = 0xe9e3d6, t = [
    kiste(46, 1.05, 0.2, 0.06, { y: 0.45, z: WZ + 0.1, farbe: w }), kiste(46, 0.16, 0.28, 0.06, { y: 0.98, z: WZ + 0.12, farbe: w }),
    kiste(46, 0.3, 0.3, 0.1, { y: 12.6, z: WZ + 0.12, farbe: w }), kiste(46, 0.5, 0.7, 0.2, { y: 13.2, z: WZ + 0.3, farbe: w }),
    kiste(46, 0.2, 40, 0, { y: OBEN + 0.1, z: WZ + 20, farbe: w }),
  ];
  const leisten = new THREE.Mesh(verschmelze(t), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7 }));
  leisten.receiveShadow = true;
  return [wand, leisten];
}

function landschaft() {
  const W = 512, H = 768, [c, g] = leinwand(W, H), r = zufall(24);
  const huegel = (y0, a, f, s, f2) => {
    const v = g.createLinearGradient(0, y0 - a, 0, y0 + 190); v.addColorStop(0, f); v.addColorStop(1, f2);
    g.fillStyle = v; g.beginPath(); g.moveTo(0, H);
    for (let x = 0; x <= W; x += 4) g.lineTo(x, y0 - a * rauschen(x / 130 + s, s, 3) - a * 0.3 * rauschen(x / 42, s, 4));
    g.lineTo(W, H); g.fill();
  };
  const tanne = (x, y, h) => {
    for (let e = 0; e < 7; e++) {
      const q = e / 7, b = h * (0.06 + q * 0.27), yy = y - h * (1 - q * 0.86);
      for (const [d, f] of [[0, '#30473f'], [-h * 0.035, '#dfe8ee']]) {
        g.fillStyle = f; g.beginPath(); g.moveTo(x, yy + d - h * 0.02);
        g.lineTo(x + b, yy + h * 0.17 + d); g.quadraticCurveTo(x, yy + h * (d ? 0.06 : 0.2), x - b, yy + h * 0.17 + d); g.fill();
      }
    }
  };
  huegel(470, 120, '#b9c9d6', 2, '#d7e1e8');
  for (let i = 0; i < 34; i++) { const x = r() * W; tanne(x, 452 + r() * 18, 26 + r() * 22); }
  huegel(520, 70, '#d5e0e8', 7, '#eef3f6');
  // Häuschen mit warmen Fenstern (Fenster werden nachts im Shader erhellt)
  g.fillStyle = '#8d6a50'; g.fillRect(150, 452, 104, 62);
  g.fillStyle = '#f3f7fa'; g.beginPath(); g.moveTo(136, 456); g.lineTo(202, 406); g.lineTo(268, 456); g.lineTo(256, 462); g.lineTo(202, 424); g.lineTo(148, 462); g.fill();
  g.fillStyle = '#6d5140'; g.beginPath(); g.moveTo(152, 456); g.lineTo(202, 422); g.lineTo(252, 456); g.fill();
  g.fillStyle = '#ffd040'; for (const [x, y] of [[166, 470], [192, 470], [220, 470], [194, 438]]) g.fillRect(x, y, 16, 17);
  for (const [x, y, h] of [[60, 560, 170], [330, 540, 120], [400, 580, 235], [480, 560, 150]]) tanne(x, y, h);
  huegel(600, 46, '#eef3f7', 12, '#ffffff');
  return textur(c);
}

/** Himmel, Landschaft und fallender Schnee in einem einzigen kleinen Shader. */
function baueAussicht() {
  const u = {
    uBild: { value: landschaft() }, uT: { value: 0 }, uNacht: { value: 0 },
    uOben: { value: new THREE.Color() }, uUnten: { value: new THREE.Color() }, uLand: { value: new THREE.Color() },
  };
  const m = new THREE.ShaderMaterial({
    uniforms: u,
    vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      uniform sampler2D uBild; uniform float uT, uNacht; uniform vec3 uOben, uUnten, uLand; varying vec2 vU;
      float h1(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 9173.7); }
      void main(){
        vec3 c = mix(uUnten, uOben, smoothstep(0.32, 0.95, vU.y));
        vec4 b = texture2D(uBild, vU);
        float fenster = step(0.8, b.r) * step(b.b, 0.2);
        vec3 l = b.rgb * uLand;
        l = mix(l, vec3(1.9, 1.1, 0.35), fenster * uNacht);
        c = mix(c, l, b.a);
        for (int i = 0; i < 4; i++) {
          float k = float(i), g = 7.0 + k * 4.5;
          vec2 p = vU * vec2(g, g * 1.45);
          p.y += uT * (1.15 + 0.25 * k);
          p.x += sin(uT * 0.45 + k * 2.0 + vU.y * 3.0) * 0.4;
          vec2 z = floor(p), f = fract(p) - 0.5;
          float r = h1(z + k * 17.0);
          vec2 o = vec2(h1(z + 3.1), h1(z + 7.7)) * 0.6 - 0.3;
          float d = length(f - o);
          c = mix(c, uLand * 1.08 + 0.05, smoothstep(0.15, 0.05, d) * step(0.42, r) * (0.92 - 0.13 * k));
        }
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const p = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 9.6), m);
  p.position.set(F.x + 0.55, F.y, WZ - 1.6);
  return { mesh: p, u };
}

function baueRahmen() {
  const t = [], w = 0xf1ede3, k = (b, h, d, x, y, z) => t.push(kiste(b, h, d, 0.04, { x: F.x + x, y: F.y + y, z: WZ + z, farbe: w, kante: 0xded6c6 }));
  const b = F.b / 2, h = F.h / 2;
  for (const s of [-1, 1]) {
    k(0.3, F.h + 0.6, 0.24, s * (b + 0.12), 0, 0.08); k(F.b + 0.54, 0.3, 0.24, 0, s * (h + 0.12), 0.08);
    k(0.12, F.h, 0.7, s * b, 0, -0.3); k(F.b, 0.12, 0.7, 0, s * h, -0.3);
    k(0.17, F.h, 0.16, s * (b - 0.12), 0, -0.4); k(F.b, 0.17, 0.16, 0, s * (h - 0.12), -0.4);
  }
  k(0.26, F.h, 0.18, 0, 0, -0.4); k(F.b, 0.1, 0.1, 0, 0.95, -0.4);
  k(F.b + 1.0, 0.18, 0.95, 0, -h - 0.02, 0.36);
  // Schnee auf dem Außensims und in den Ecken
  const s = new THREE.SphereGeometry(1, 20, 10), sg = [];
  for (let i = 0; i < 6; i++) sg.push(setze(s.clone().scale(0.55, 0.2 + (i % 3) * 0.05, 0.22), F.x - b + 0.3 + i * 0.62, F.y - h + 0.1, WZ - 0.65));
  for (const q of [-1, 1]) sg.push(setze(s.clone().scale(0.4, 0.13, 0.1), F.x + q * 0.42, F.y + 1.0, WZ - 0.5));
  s.dispose();
  sg.forEach((g) => faerbe(g, 0xf4f8fc));
  t.push(...sg);
  // Gardinenstange
  t.push(faerbe(setze(new THREE.CylinderGeometry(0.075, 0.075, 6.3, 12), F.x, F.y + h + 0.72, WZ + 0.62, 0, 0, Math.PI / 2), 0x6d4526));
  for (const q of [-1, 1]) t.push(faerbe(setze(new THREE.SphereGeometry(0.16, 14, 10), F.x + q * 3.2, F.y + h + 0.72, WZ + 0.62), 0x6d4526));
  const m = new THREE.Mesh(verschmelze(t), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  m.receiveShadow = true;
  return m;
}

function baueVorhang(hoch) {
  const [c, g] = leinwand(256, 256), r = zufall(88);
  g.fillStyle = '#e6d6bc'; g.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 256; i += 2) { g.fillStyle = `rgba(120,90,60,${0.03 + r() * 0.05})`; g.fillRect(i, 0, 1, 256); g.fillRect(0, i, 256, 1); }
  for (const [x, y] of [[64, 64], [192, 192]]) {
    g.strokeStyle = '#8b9468'; g.lineWidth = 3; g.beginPath(); g.moveTo(x - 20, y + 42); g.quadraticCurveTo(x - 14, y + 14, x, y); g.stroke();
    for (const q of [-1, 1]) { g.fillStyle = '#8b9468'; g.beginPath(); g.ellipse(x - 14 + q * 11, y + 26 - q * 5, 11, 5, -0.6 * q, 0, 7); g.fill(); }
    for (let i = 0; i < 6; i++) { const w = i * 1.047; g.fillStyle = i % 2 ? '#b3665a' : '#c27e70'; g.beginPath(); g.ellipse(x + Math.cos(w) * 12, y + Math.sin(w) * 12, 12, 8, w, 0, 7); g.fill(); }
    g.fillStyle = '#e9c46d'; g.beginPath(); g.arc(x, y, 6, 0, 7); g.fill();
  }
  const teile = [], H = 9.2, sx = hoch ? 72 : 48, sy = 14;
  for (const s of [-1, 1]) {
    const p = new THREE.PlaneGeometry(1, H, sx, sy), a = p.attributes.position, uv = p.attributes.uv;
    for (let i = 0; i < a.count; i++) {
      const u = a.getX(i) + 0.5, v = uv.getY(i); // v: 0 unten, 1 oben
      const raff = 1 - 0.52 * Math.exp(-Math.pow((v - 0.36) / 0.2, 2)); // Raffhalter
      const br = 1.75 * raff, aussen = F.x + s * 2.98, w = u * Math.PI * 2 * 5.5;
      a.setXYZ(i, aussen - s * u * br, F.y + F.h / 2 + 0.66 - (1 - v) * H, WZ + 0.62 + Math.sin(w) * 0.15 * misch(0.75, 1.25, 1 - v) + 0.06 * Math.sin(w * 0.5 + v * 4));
      uv.setXY(i, u * 1.6, v * 4.4);
    }
    if (s > 0) p.index.array.reverse();
    p.computeVertexNormals();
    teile.push(faerbe(p, (x, y, z) => new THREE.Color(0xffffff).multiplyScalar(0.62 + 0.38 * glatt(WZ + 0.44, WZ + 0.72, z))));
  }
  const m = new THREE.Mesh(verschmelze(teile), new THREE.MeshStandardMaterial({ map: textur(c, { wdh: [1, 1] }), vertexColors: true, roughness: 0.95, side: THREE.DoubleSide }));
  m.receiveShadow = true;
  return m;
}

function baueLampe() {
  const g = new THREE.Group(), x = -3.9, y = 8.7, mess = 0x8e6a34;
  const arm = new THREE.Mesh(verschmelze([
    setze(drehkoerper([[0, 0.12, mess], [0.2, 0.1, mess], [0.32, 0.03, mess], [0.34, 0, mess]].reverse(), 24), 0, -0.55, 0, Math.PI / 2),
    schlauch([[0, -0.55, 0.08], [0, -0.85, 0.5], [0, -0.7, 0.9], [0, -0.3, 0.95]], () => 0.05, { laengs: 18, rund: 8, farbe: mess }),
    setze(new THREE.SphereGeometry(0.1, 12, 8), 0, -0.3, 0.95).deleteAttribute('uv'),
  ].map((q) => (q.attributes.color ? q : faerbe(q, mess)))), new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.75, roughness: 0.35 }));
  const sg = new THREE.CylinderGeometry(0.52, 0.86, 1.15, 40, 1, true);
  // Plissee
  const p = sg.attributes.position;
  for (let i = 0; i < p.count; i++) { const q = i % 2 ? 0.975 : 1.0; p.setX(i, p.getX(i) * q); p.setZ(i, p.getZ(i) * q); }
  const [c, z] = leinwand(8, 128), v = z.createLinearGradient(0, 0, 0, 128);
  v.addColorStop(0, '#c98a4e'); v.addColorStop(0.55, '#ffdda6'); v.addColorStop(1, '#e2a868'); z.fillStyle = v; z.fillRect(0, 0, 8, 128);
  const schirm = new THREE.Mesh(sg, new THREE.MeshStandardMaterial({ color: 0xd8c4a0, emissive: 0xffffff, emissiveMap: textur(c), roughness: 0.9, side: THREE.DoubleSide }));
  schirm.position.set(0, 0.22, 0.95);
  const schein = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), new THREE.MeshBasicMaterial({ map: fleckTextur(), color: 0xff9a45, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  schein.position.set(0, 0.3, 0.06);
  g.add(arm, schirm, schein);
  g.position.set(x, y, WZ);
  return { gruppe: g, schirm: schirm.material, schein: schein.material, ort: new THREE.Vector3(x, y + 0.2, WZ + 1.5) };
}

function baueFoto() {
  const b = 1.95, h = 2.42, holz = 0x6f4726, gold = 0xc09a55;
  const t = [];
  for (const s of [-1, 1]) {
    t.push(kiste(b + 0.44, 0.24, 0.17, 0.05, { y: s * (h / 2 + 0.1), farbe: holz, kante: 0x8d6036 }), kiste(0.24, h + 0.44, 0.17, 0.05, { x: s * (b / 2 + 0.1), farbe: holz, kante: 0x8d6036 }));
    t.push(kiste(b + 0.02, 0.05, 0.2, 0.015, { y: s * (h / 2 - 0.01), farbe: gold }), kiste(0.05, h + 0.02, 0.2, 0.015, { x: s * (b / 2 - 0.01), farbe: gold }));
  }
  t.push(kiste(b, h, 0.06, 0, { z: -0.05, farbe: 0x3a2a1c }));
  t.push(kiste(0.5, 2.1, 0.05, 0, { z: -0.38, y: -0.32, farbe: 0x3a2a1c }).applyMatrix4(new THREE.Matrix4().makeRotationX(0.22)));
  const rahmen = verschmelze(t), bild = faerbe(new THREE.PlaneGeometry(b, h).translate(0, 0, 0.01), 0xffffff);
  const n1 = rahmen.index.count, n2 = bild.index.count;
  const g = verschmelze([rahmen, bild]);
  g.addGroup(0, n1, 0); g.addGroup(n1, n2, 1);
  // Bis das Foto da ist: ruhiger Karton. Gleiches Shaderprogramm, daher kein Ruckeln beim Tausch.
  const [c, z] = leinwand(8, 8); z.fillStyle = '#b9a88e'; z.fillRect(0, 0, 8, 8);
  const platz = textur(c);
  const bm = new THREE.MeshStandardMaterial({ map: platz, roughness: 0.5, emissive: 0xffffff, emissiveMap: platz, emissiveIntensity: 0.16 });
  new THREE.TextureLoader().load('img/foto.jpg', (f) => {
    f.colorSpace = THREE.SRGBColorSpace; f.anisotropy = 4;
    bm.map = f; bm.emissiveMap = f; platz.dispose();
  }, undefined, () => console.warn('Zimmer: img/foto.jpg konnte nicht geladen werden, der Rahmen bleibt leer.'));
  const m = new THREE.Mesh(g, [new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45 }), bm]);
  m.name = 'foto';
  m.position.set(2.35, SCHRANK.oben + 0.01 + h / 2 + 0.19, -5.35);
  m.rotation.set(-0.1, -0.1, 0, 'YXZ');
  m.castShadow = true;
  return m;
}

function baueVase() {
  const t = [], r = zufall(41), W = 0xf0ede4, B = 0x3f5f8f;
  t.push(drehkoerper([[0, 0, W], [0.3, 0, W], [0.34, 0.05, W], [0.36, 0.06, B], [0.4, 0.12, B], [0.55, 0.42, W], [0.58, 0.6, W], [0.56, 0.62, B], [0.52, 0.8, B], [0.5, 0.82, W], [0.3, 1.1, W], [0.28, 1.2, W], [0.36, 1.35, W], [0.3, 1.34, W], [0.2, 1.1, 0x333333]], 32));
  for (let i = 0; i < 15; i++) {
    const w = i * 2.4, a = 0.15 + 0.62 * Math.sqrt(i / 15), h = 2.35 - a * 0.75 + r() * 0.25, x = Math.cos(w) * a, z = Math.sin(w) * a * 0.7;
    t.push(schlauch([[x * 0.15, 1.1, z * 0.15], [x * 0.5, 1.6, z * 0.5], [x, h, z]], () => 0.018, { laengs: 5, rund: 4, farbe: 0x5d6d3c }));
    const f = [0xb8574f, 0xd9948a, 0xe8d3a0, 0xc06a58][i % 4], s = 0.2 + r() * 0.06;
    for (let q = 0; q < 11; q++) { // Blüte aus zwei Kränzen Blütenblätter
      const v = q * 2.4, k = q < 6 ? 0.72 : 0.3;
      t.push(faerbe(setze(new THREE.SphereGeometry(1, 6, 4).scale(0.5, 0.2, 0.42), x + Math.cos(v) * s * k, h + (q < 6 ? 0 : 0.4) * s, z + Math.sin(v) * s * k, 0, -v, q < 6 ? 0.55 : 1.0, s), new THREE.Color(f).multiplyScalar(q < 6 ? 1 : 0.8)));
    }
    t.push(faerbe(setze(new THREE.SphereGeometry(1, 7, 5).scale(0.24, 0.035, 0.1), x * 0.7, 1.75 + r() * 0.2, z * 0.7, 0, -w, 0.5), 0x66783f));
  }
  const m = new THREE.Mesh(verschmelze(t), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55 }));
  return m;
}

function bauePflanze(bodenFleck) {
  const t = [], r = zufall(63);
  t.push(drehkoerper([[0, 0, 0xa9774a], [0.85, 0, 0xa9774a], [1.05, 0.7, 0xb8895a], [1.08, 1.5, 0xa9774a], [1.14, 1.55, 0xc79c69], [1.14, 1.7, 0xc79c69], [1.0, 1.7, 0x8a5c36], [0.98, 1.5, 0x2e2018], [0, 1.52, 0x2e2018]], 32));
  for (let i = 0; i < 3; i++) {
    const w = i * 2.1, k = [[Math.cos(w) * 0.2, 1.4, Math.sin(w) * 0.2], [Math.cos(w) * 0.35, 3.2, Math.sin(w) * 0.35], [Math.cos(w) * 0.6, 5.4 + i * 0.7, Math.sin(w) * 0.5]];
    t.push(schlauch(k, (q) => 0.08 - q * 0.04, { laengs: 8, rund: 6, farbe: 0x5a4226 }));
    const kurve = new THREE.CatmullRomCurve3(k.map((p) => new THREE.Vector3(...p)));
    for (let j = 0; j < 12; j++) { // Gummibaumblätter
      const p = kurve.getPointAt(0.22 + (j / 11) * 0.78), a = j * 2.4 + i, l = 1.25 - j * 0.03, neig = 0.8 - (j / 11) * 0.45;
      const g = new THREE.PlaneGeometry(1, 1, 6, 2), q = g.attributes.position;
      for (let n = 0; n < q.count; n++) { const u = q.getX(n) + 0.5, v = q.getY(n); q.setXYZ(n, u * l, -0.3 * u * u * l + Math.abs(v) * 0.16, v * 0.62 * Math.pow(Math.sin(Math.PI * Math.min(1, u * 0.93 + 0.05)), 0.75) * l); }
      g.rotateZ(-neig).rotateY(a).translate(p.x, p.y, p.z); g.computeVertexNormals();
      g.attributes.normal.array.forEach((v, n, f) => { f[n] = -v; }); // nach oben zeigen lassen
      const blatt = faerbe(g, new THREE.Color(0x3f6034).lerp(new THREE.Color(0x6a8a48), r())), unten = blatt.clone();
      unten.index.array.reverse(); // Unterseite mit derselben Normale, sonst wirkt sie schwarz
      t.push(blatt, unten);
    }
  }
  const m = new THREE.Mesh(verschmelze(t), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42 }));
  m.position.set(-9.9, -0.07, -4.6);
  m.add(bodenFleck(4.6, 0, 0));
  return m;
}

export function baueStube({ hoch, aniso, bodenFleck }) {
  const gruppe = new THREE.Group();
  gruppe.name = 'stube';
  const aussicht = baueAussicht(), lampe = baueLampe(), foto = baueFoto(), vase = baueVase(), pflanze = bauePflanze(bodenFleck);
  gruppe.add(...baueWand(hoch, aniso), aussicht.mesh, baueRahmen(), baueVorhang(hoch), lampe.gruppe, foto, vase, pflanze);
  return { gruppe, aussicht, lampe, foto, vase, pflanze, fenster: F, wandZ: WZ };
}

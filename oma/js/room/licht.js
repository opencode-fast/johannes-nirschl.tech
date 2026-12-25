// Beleuchtung nach Uhrzeit: ein Schattenlicht, Halbkugellicht, Umgebungskarte, zwei schattenlose Punktlichter.
import * as THREE from 'three';

// Stunde, Hauptlicht[Farbe, Stärke], Himmel, Boden, Halbkugel, Umgebung, Lampe, Himmel oben/unten, Landschaft, Nacht
const TAFEL = [
  [0.0, 0xffbc84, 1.4, 0xf0c8a2, 0x744732, 0.46, 0.2, 1.0, 0x070d22, 0x1b2748, 0x2c3b60, 1],
  [5.8, 0xffbc84, 1.4, 0xf0c8a2, 0x744732, 0.46, 0.2, 1.0, 0x0a1230, 0x2a3558, 0x33436a, 1],
  [7.6, 0xffc592, 1.6, 0xf3dccb, 0x80563d, 0.8, 0.4, 0.72, 0x5b78a8, 0xf0b18c, 0x9a98ac, 0.45],
  [9.3, 0xffe3c0, 2.5, 0xeaeef2, 0x8a654a, 0.76, 0.46, 0.25, 0x86a9cf, 0xf2dcc6, 0xd8d9de, 0],
  [12.0, 0xfff0da, 2.75, 0xeef2f5, 0x90694c, 0.8, 0.5, 0.12, 0x8fb2d6, 0xdde8f0, 0xf4f6f8, 0],
  [14.8, 0xffe6c4, 2.6, 0xf0eeea, 0x8d664a, 0.78, 0.48, 0.2, 0x8aabd0, 0xeee3d4, 0xeceae8, 0],
  [16.6, 0xffc080, 1.65, 0xf3d0b4, 0x7d5138, 0.66, 0.33, 0.8, 0x54699c, 0xf29a66, 0xa78f9c, 0.5],
  [18.2, 0xffbe86, 1.45, 0xf2ccaa, 0x764a34, 0.5, 0.23, 1.0, 0x131b3e, 0x3f4470, 0x3c4a74, 1],
  [24.0, 0xffbc84, 1.4, 0xf0c8a2, 0x744732, 0.46, 0.2, 1.0, 0x070d22, 0x1b2748, 0x2c3b60, 1],
];
const FARBE = [0, 1, 0, 1, 1, 0, 0, 0, 1, 1, 1, 0]; // welche Spalten Farben sind

function tafel() {
  const c = new THREE.Color();
  return TAFEL.map((z) => {
    const w = [];
    z.forEach((v, i) => { if (!i) return; if (FARBE[i]) { c.set(v); w.push(c.r, c.g, c.b); } else w.push(v); });
    return { h: z[0], w: Float32Array.from(w) };
  });
}

/** Kleine gemalte Stube als Umgebungskarte: gibt Glasur, Kugeln und Hundeaugen etwas zu spiegeln. */
function umgebung(renderer) {
  const s = new THREE.Scene(), g = new THREE.BoxGeometry(1, 1, 1), sph = new THREE.SphereGeometry(1, 16, 12), mats = [];
  const teil = (geo, f, k, x, y, z, a, b, c, side = THREE.FrontSide) => {
    const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(f).multiplyScalar(k), side });
    mats.push(m); const q = new THREE.Mesh(geo, m); q.position.set(x, y, z); q.scale.set(a, b, c); s.add(q);
  };
  teil(g, 0xcdb596, 0.75, 0, 4, 0, 24, 13, 24, THREE.BackSide);
  teil(g, 0x7a4c34, 0.55, 0, -2.3, 0, 23, 0.2, 23);
  teil(g, 0xf4ede0, 0.95, 0, 10.2, 0, 23, 0.2, 23);
  teil(g, 0xeaf2ff, 5.5, 8, 5, 11.6, 5, 6, 0.2);
  teil(g, 0xeaf2ff, 3.5, 11.6, 5, -5, 0.2, 5, 4);
  teil(sph, 0xffc27a, 9, -6, 7, -7, 1, 1, 1);
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0.035);
  p.dispose(); g.dispose(); sph.dispose(); mats.forEach((m) => m.dispose());
  return rt.texture;
}

export function baueLicht({ scene, renderer, hoch, stube }) {
  const T = tafel(), n = T[0].w.length, ziel = new Float32Array(n), ist = new Float32Array(n);
  const haupt = new THREE.DirectionalLight(0xffffff, 2);
  haupt.position.set(7.5, 15, 13);
  haupt.target.position.set(0, 0.5, 1.5);
  haupt.castShadow = true;
  haupt.shadow.mapSize.setScalar(hoch ? 2048 : 1024);
  haupt.shadow.radius = hoch ? 5 : 3;
  haupt.shadow.bias = -0.0004;
  haupt.shadow.normalBias = 0.035;
  haupt.shadow.intensity = 0.85;
  // Schattenkamera eng um die Bühne x ∈ [−7, 7], z ∈ [−4, 9], y ∈ [0, 7] legen
  {
    const k = haupt.shadow.camera, m = new THREE.Matrix4().lookAt(haupt.position, haupt.target.position, new THREE.Vector3(0, 1, 0)), v = new THREE.Vector3(), box = new THREE.Box3();
    m.setPosition(haupt.position).invert();
    for (const x of [-7, 7]) for (const y of [0, 6.8]) for (const z of [-4, 9]) box.expandByPoint(v.set(x, y, z).applyMatrix4(m));
    k.left = box.min.x; k.right = box.max.x; k.bottom = box.min.y; k.top = box.max.y; k.near = Math.max(0.5, -box.max.z - 7); k.far = -box.min.z + 2;
    k.updateProjectionMatrix();
  }
  const halb = new THREE.HemisphereLight(0xffffff, 0x806050, 1);
  const lampe = new THREE.PointLight(0xffa85c, 0, 26, 1.6); lampe.position.copy(stube.lampe.ort);
  const baum = new THREE.PointLight(0xff9d4c, 0, 17, 1.6);
  scene.add(haupt, haupt.target, halb, lampe, baum);
  scene.environment = umgebung(renderer);
  let erst = true, fest = 0, xmas = null;

  function anwenden() {
    const w = ist, a = stube.aussicht.u, l = w[13];
    haupt.color.setRGB(w[0], w[1], w[2]); haupt.intensity = w[3];
    halb.color.setRGB(w[4], w[5], w[6]); halb.groundColor.setRGB(w[7], w[8], w[9]); halb.intensity = w[10];
    scene.environmentIntensity = w[11];
    lampe.intensity = 44 * w[12];
    stube.lampe.schirm.emissiveIntensity = 0.12 + 1.05 * w[12];
    stube.lampe.schein.opacity = 0.42 * w[12];
    a.uOben.value.setRGB(l, w[14], w[15]); a.uUnten.value.setRGB(w[16], w[17], w[18]); a.uLand.value.setRGB(w[19], w[20], w[21]);
    a.uNacht.value = w[22];
    baum.intensity = fest * (7 + 21 * w[22]);
    if (xmas) xmas.u.uStark.value = 0.14 + 0.5 * w[22];
  }
  return {
    haupt,
    verbinde(x) { xmas = x; baum.position.copy(x.licht); },
    setzeStunde(h) {
      let i = 0;
      while (i < T.length - 2 && T[i + 1].h <= h) i++;
      const a = T[i], b = T[i + 1], q = (h - a.h) / (b.h - a.h), t = q * q * (3 - 2 * q);
      for (let k = 0; k < n; k++) ziel[k] = a.w[k] + (b.w[k] - a.w[k]) * t;
      if (erst) ist.set(ziel); // bis zum ersten Bild sofort, danach weich
      anwenden();
    },
    setzeFest(an) { fest = an ? 1 : 0; anwenden(); },
    update(dt) {
      erst = false;
      let d = 0;
      const f = 1 - Math.exp(-dt * 2.2);
      for (let k = 0; k < n; k++) { const e = ziel[k] - ist[k]; d += Math.abs(e); ist[k] += e * f; }
      if (d > 1e-4) anwenden();
    },
  };
}

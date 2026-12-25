// Weiches Gewebe: Wo sich Unterschenkel, Unterarme oder Pfoten in den Körper drücken, gibt die Haut nach, statt
// hindurchzustechen. Jeder Hautpunkt kennt seinen Kern (die Knochenlinie darunter). Trifft die Strecke Kern → Haut
// auf eine Beinkapsel, bleibt der Punkt davor liegen. rechnen() ist dieselbe Rechnung für tools/clip-test.js.
import { kapseln } from './schatten.js';

export const BEINKAPSELN = [6, 7, 9, 10, 12, 13, 15, 16];          // Plätze in kapseln: je Seite Unterarm, Vorderpfote, Unterschenkel, Mittelfuß
const LUFT = .012, INNEN = .22;                                    // Abstand zur Kapsel; so viel vom Weg zum Kern bleibt immer stehen

/** Kern und eigenes Bein je Eckpunkt: aKern (Ruhelage), aBein (Nummer des Beins 0..3, Anteil des Unterbeins). */
export function kerneBerechnen(THREE, fell, ruhe) {
  const g = fell.geometry, p = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, namen = fell.skeleton.bones.map((b) => b.name), n = p.count;
  const V = (a, s = 1) => new THREE.Vector3(a[0] * s, a[1], a[2]), linie = {}, bein = {};
  const rumpf = [V([0, 3.12, -2.0]), V([0, 3.08, .9])], hals = [V([0, 3.35, 1.1]), V([0, 4.15, 1.75])], kopf = [V([0, 4.42, 1.95]), V([0, 4.24, 3.1])];
  for (const k of ['becken', 'ruecken1', 'ruecken2', 'brust']) linie[k] = rumpf;
  for (const k of ['hals1', 'hals2']) linie[k] = hals;
  for (const k of ['kopf', 'kiefer', 'zunge']) linie[k] = kopf;
  for (const [s, f, nr] of [['L', 1, 0], ['R', -1, 1]]) {
    const v = [V(ruhe.oberarm, f), V(ruhe.unterarm, f)], h = [V(ruhe.schenkel, f), V(ruhe.unterschenkel, f)];
    linie['schulter' + s] = [V(ruhe.schulter, f), V(ruhe.oberarm, f)]; linie['oberarm' + s] = v; linie['schenkel' + s] = h;
    linie['unterarm' + s] = [v[1], V(ruhe.pfoteV, f)]; linie['pfoteV' + s] = linie['zehenV' + s] = [V(ruhe.pfoteV, f), V(ruhe.zehenV, f)];
    linie['unterschenkel' + s] = [h[1], V(ruhe.mittelfuss, f)]; linie['mittelfuss' + s] = linie['zehenH' + s] = [V(ruhe.mittelfuss, f), V(ruhe.zehenH, f)];
    for (const k of ['unterarm', 'pfoteV', 'zehenV']) bein[k + s] = nr; for (const k of ['unterschenkel', 'mittelfuss', 'zehenH']) bein[k + s] = 2 + nr;
  }
  const kern = new Float32Array(n * 3), eigen = new Float32Array(n * 2), a = new THREE.Vector3(), d = new THREE.Vector3(), q = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let x = 0, y = 0, z = 0, sum = 0, nr = -1, unten = 0; a.fromBufferAttribute(p, i);
    for (let c = 0; c < 4; c++) {
      const w = W.getComponent(i, c), k = namen[J.getComponent(i, c)]; if (!w) continue; if (k in bein) { nr = bein[k]; unten += w; }
      const l = linie[k]; if (!l) continue; d.copy(l[1]).sub(l[0]); q.copy(l[0]).addScaledVector(d, Math.min(1, Math.max(0, a.clone().sub(l[0]).dot(d) / d.lengthSq()))); x += w * q.x; y += w * q.y; z += w * q.z; sum += w;
    }
    if (sum < .6) { x = a.x; y = a.y; z = a.z; sum = 1; }          // Rute und Ohren bewegen sich frei
    kern[i * 3] = x / sum; kern[i * 3 + 1] = y / sum; kern[i * 3 + 2] = z / sum; eigen[i * 2] = nr; eigen[i * 2 + 1] = unten;
  }
  g.setAttribute('aKern', new THREE.BufferAttribute(kern, 3)); g.setAttribute('aBein', new THREE.BufferAttribute(eigen, 2));
}

/** Beinkapsel aus der Haut messen: Mittellinie und Dicke an beiden Enden, in Ruhelage. */
export function kapselMessen(THREE, fell, name, a, b) {
  const g = fell.geometry, p = g.attributes.position, J = g.attributes.skinIndex, W = g.attributes.skinWeight, nr = fell.skeleton.bones.findIndex((k) => k.name === name), A = new THREE.Vector3(...a), d = new THREE.Vector3(...b).sub(A), l2 = d.lengthSq(), q = new THREE.Vector3();
  const teile = [new THREE.Box3(), new THREE.Box3()], punkte = [];
  for (let i = 0; i < p.count; i++) { let w = 0; for (let c = 0; c < 4; c++) if (J.getComponent(i, c) === nr) w += W.getComponent(i, c); if (w < .6) continue; q.fromBufferAttribute(p, i); const h = q.clone().sub(A).dot(d) / l2; if (h < -.05 || h > 1.05) continue; punkte.push([h, q.clone()]); const e = q.clone().addScaledVector(d, -h); if (h < .4) teile[0].expandByPoint(e); if (h > .6) teile[1].expandByPoint(e); }
  if (teile.some((t) => t.isEmpty())) return { a: A, b: A.clone().add(d), ra: .13, rb: .13 };
  const m0 = teile[0].getCenter(new THREE.Vector3()), m1 = teile[1].getCenter(new THREE.Vector3()), na = m0.clone().addScaledVector(m1.clone().sub(m0), -.25), nb = m0.clone().addScaledVector(m1.clone().sub(m0), 1.25).add(d), nd = nb.clone().sub(na);
  const dick = (von, bis) => { const l = punkte.filter(([h]) => h >= von && h <= bis).map(([, r]) => { const h = r.clone().sub(na).dot(nd) / nd.lengthSq(); return r.distanceTo(na.clone().addScaledVector(nd, h)); }).sort((x, y) => x - y); return l[Math.floor(l.length * .8)] || .13; };
  return { a: na, b: nb, ra: dick(-.05, .45), rb: dick(.55, 1.05) };
}

export const FLEISCH_KOPF = `
attribute vec3 aKern; attribute vec2 aBein; uniform vec4 uKapA[17]; uniform vec4 uKapB[17];
vec3 nachgeben(vec3 v, vec3 k) {                                   // v Haut, k Kern, beide in Weltlage
  vec3 u = v - k; float len = length(u), neu = len; if (len < .05) return v; u /= len;
  for (int i = 0; i < 8; i++) {
    int nr = i / 4 + 2 * ((i / 2) % 2), j = 6 + (i / 4) * 6 + ((i / 2) % 2) * 3 + i % 2; float frei = nr == int(aBein.x + .5) && aBein.x > -.5 ? 1. - smoothstep(.0, .55, aBein.y) : 1.; if (frei < .01) continue;
    vec4 A = uKapA[j], B = uKapB[j]; if (A.w <= 0.) continue; vec3 ax = B.xyz - A.xyz, w = k - A.xyz; float L = length(ax); ax /= L;
    float c = dot(u, ax), s2 = max(1. - c * c, .02), h = clamp((dot(ax, w) - c * dot(u, w)) / s2, 0., L); vec3 q = A.xyz + ax * h; float t = dot(q - k, u); if (t <= 0.) continue;
    float d = length(k + u * t - q), r = mix(A.w, B.w, h / L) + ${LUFT.toFixed(3)}; if (d >= r) continue;
    float ein = t - sqrt(r * r - d * d) / max(sqrt(s2), .45); if (ein < len) neu = min(neu, mix(len, max(ein, len * ${INNEN.toFixed(2)}), frei * smoothstep(1., .82, d / r) * (i % 2 == 0 ? smoothstep(.0, (i / 2) % 2 == 0 ? .34 : .12, h / L) : 1.)));
  }
  return k + u * neu;
}`;
export const FLEISCH = `
#ifdef USE_SKINNING
{ mat3 dreh = mat3(modelMatrix); vec3 kern = (skinMatrix * vec4(aKern, 1.)).xyz, hier = (modelMatrix * vec4(transformed, 1.)).xyz;
  vec3 neu = nachgeben(hier, (modelMatrix * vec4(kern, 1.)).xyz); neu.y = max(neu.y, .006); transformed += transpose(dreh) * (neu - hier); }
#endif`;

/** Zwilling von nachgeben() für die Prüfung; v und k sind [x, y, z] in Weltlage, schreibt nach v. */
export function rechnen(v, k, nr, unten) {
  let ux = v[0] - k[0], uy = v[1] - k[1], uz = v[2] - k[2]; const len = Math.hypot(ux, uy, uz); let neu = len; if (len >= .05) {
    ux /= len; uy /= len; uz /= len; const st = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
    for (let i = 0; i < 8; i++) {
      const meins = (i >> 2) + 2 * ((i >> 1) % 2), j = BEINKAPSELN[i], frei = meins === nr ? 1 - st(0, .55, unten) : 1; if (frei < .01) continue;
      const A = kapseln.uKapA.value[j], B = kapseln.uKapB.value[j]; if (A.w <= 0) continue; let ax = B.x - A.x, ay = B.y - A.y, az = B.z - A.z; const L = Math.hypot(ax, ay, az); ax /= L; ay /= L; az /= L;
      const wx = k[0] - A.x, wy = k[1] - A.y, wz = k[2] - A.z, c = ux * ax + uy * ay + uz * az, s2 = Math.max(1 - c * c, .02), h = Math.min(L, Math.max(0, (ax * wx + ay * wy + az * wz - c * (ux * wx + uy * wy + uz * wz)) / s2));
      const qx = A.x + ax * h, qy = A.y + ay * h, qz = A.z + az * h, t = (qx - k[0]) * ux + (qy - k[1]) * uy + (qz - k[2]) * uz; if (t <= 0) continue;
      const d = Math.hypot(k[0] + ux * t - qx, k[1] + uy * t - qy, k[2] + uz * t - qz), r = A.w + (B.w - A.w) * h / L + LUFT; if (d >= r) continue;
      const ein = t - Math.sqrt(r * r - d * d) / Math.max(Math.sqrt(s2), .45); if (ein < len) { const m = frei * st(1, .82, d / r) * (i % 2 ? 1 : st(0, (i >> 1) % 2 ? .12 : .34, h / L)); neu = Math.min(neu, len + (Math.max(ein, len * INNEN) - len) * m); }
    }
    v[0] = k[0] + ux * neu; v[1] = k[1] + uy * neu; v[2] = k[2] + uz * neu;
  }
  v[1] = Math.max(v[1], .006); return v;
}

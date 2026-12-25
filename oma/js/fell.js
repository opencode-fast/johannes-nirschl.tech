// Fell: mehrere hauchdünne Schalen über der Haut, jede zeigt nur noch die Haare, die so lang sind.
import { nahSchattenAn, kapseln } from './schatten.js';
import { FLEISCH_KOPF, FLEISCH } from './fleisch.js';

// Eine kleine 3D-Rauschtextur liefert Haarhöhe (R), Haarkennung (G) und weiche Flecken (B).

function haarTextur(THREE, n = 64, zellen = 16) {
  let s = 1234567;
  const rnd = () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  const pts = new Float32Array(zellen ** 3 * 5);
  for (let i = 0; i < pts.length; i++) pts[i] = rnd();
  const data = new Uint8Array(n ** 3 * 4), f = zellen / n;
  for (let z = 0, k = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++, k += 4) {
    const px = (x + .5) * f, py = (y + .5) * f, pz = (z + .5) * f;
    const cx = Math.floor(px), cy = Math.floor(py), cz = Math.floor(pz);
    let best = 9, id = 0, lang = 1;
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) {
      const ix = cx + a, iy = cy + b, iz = cz + c, m = zellen;
      const j = (((iz + m) % m * m + (iy + m) % m) * m + (ix + m) % m) * 5;
      const dx = ix + pts[j] - px, dy = iy + pts[j + 1] - py, dz = iz + pts[j + 2] - pz;
      const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (d < best) { best = d; id = pts[j + 3]; lang = pts[j + 4]; }
    }
    data[k] = 255 * Math.max(0, 1 - best / .82) * (.62 + .38 * lang);
    data[k + 1] = 255 * id; data[k + 2] = 255 * lang; data[k + 3] = 255;
  }
  const t = new THREE.Data3DTexture(data, n, n, n);
  t.format = THREE.RGBAFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}

const VERT_KOPF = `
attribute vec4 _fur;
uniform float uShell; uniform float uAtem;
varying vec2 vFellUv; varying vec3 vRest; varying float vLang; varying float vAo; varying vec3 vStrich; varying float vSenk;
#include <common>
${FLEISCH_KOPF}`;
const VERT_POS = `
vec3 transformed = position;
vFellUv = uv; vRest = position; vLang = max(_fur.w, 0.) * .1;
float kl = length(_fur.xyz); vAo = clamp((kl - .42) / .55, 0., 1.);
vec3 strich = _fur.xyz / max(kl, .001); vSenk = abs(strich.y);
transformed += (normal * uShell * .62 + strich * uShell * (.55 + uShell) * .95) * vLang;   // kurzes, anliegendes Haar
float rippe = smoothstep(-1.5, .1, position.z) * smoothstep(1.7, .7, position.z) * smoothstep(3.7, 3.1, position.y) * smoothstep(1.9, 2.3, position.y);
transformed += normal * uAtem * rippe;`;
const VERT_STRICH = `
#include <skinnormal_vertex>
#ifdef USE_SKINNING
  vStrich = normalize(normalMatrix * (skinMatrix * vec4(strichR, 0.)).xyz);
#else
  vStrich = normalize(normalMatrix * strichR);
#endif`;
const FRAG_KOPF = `
uniform float uShell; uniform highp sampler3D uHaar; uniform float uDichte;
uniform sampler2D uFarbe; uniform sampler2D uMaske; uniform sampler2D uTon;
varying vec2 vFellUv; varying vec3 vRest; varying float vLang; varying float vAo; varying vec3 vStrich; varying float vSenk;
float nackt = 0., kurz = 0., faden = .5, weit = 0.;
#include <common>`;
const FRAG_FARBE = `
vec3 maske = texture(uMaske, vFellUv).rgb;                       // Anteil dunkler Haare, Haarlänge, nackte Haut
vec4 vCoat = vec4(texture(uFarbe, vFellUv).rgb, maske.r); nackt = smoothstep(.25, .75, maske.b);
vec3 ton = texture(uTon, vFellUv).rgb;                           // Farbe der hellen Haare samt durchscheinender Haut
float lang = min(vLang, maske.g * .1);
vec3 hp = vRest * uDichte + .013 * sin(vRest.yzx * 23.);
vec4 haar = texture(uHaar, hp);
vec4 grob = texture(uHaar, vRest * .65);
// Strähnen entlang des Strichs: am Rumpf nach hinten, an Hals und Beinen nach unten
float senk = smoothstep(.45, .8, vSenk);
vec4 lagen = mix(texture(uHaar, vRest * vec3(5.6, 5.2, .55)), texture(uHaar, vRest * vec3(5.6, .55, 5.2)), senk);
vec4 zug = mix(texture(uHaar, vRest * vec3(1.5, 1.2, .26)), texture(uHaar, vRest * vec3(1.5, .26, 1.2)), senk);
kurz = smoothstep(.0, .010, lang) * (1. - nackt);
weit = smoothstep(.05, .22, length(fwidth(hp)));   // einzelne Haare sind nicht mehr auflösbar
faden = mix(haar.g, lagen.g, .5);
#ifdef SCHALE
  if (lang < .003 || nackt > .5) discard;
  float schwelle = mix(.05, .80, uShell);
  float kante = max(fwidth(haar.r) * .9, .06);
  float deck = smoothstep(schwelle - kante, schwelle + kante, haar.r + (lagen.r - .40) * .30 + (grob.r - .35) * .12);
  if (deck < .06) discard;
  diffuseColor.a = deck;
#endif
float fein = smoothstep(.040, .026, maske.g * .1);                // im Gesicht sind die Stichelhaare viel feiner
vec4 stichel = texture(uHaar, vRest * vec3(12.5, 12.5, 6.4) + .02 * sin(vRest.zxy * 31.));
float kenn = clamp(mix(haar.g, stichel.g, fein) * .90 + grob.g * .10, 0., 1.);
float dunkel = mix(vCoat.a, smoothstep(kenn - .30, kenn + .30, vCoat.a * 1.60 - .30), kurz);
vec3 hell = ton * (.93 + .10 * haar.b) * (.89 + .17 * lagen.r + .08 * zug.r);
vec3 dunkelF = vCoat.rgb * (.70 + .45 * haar.b * kurz + .40 * lagen.r * kurz);
vec3 fellF = mix(hell, dunkelF, dunkel);
float wurzel = mix(1., mix(mix(.80, .72, dunkel), 1.05, uShell), kurz); wurzel = mix(wurzel, 1., weit * .8);
diffuseColor.rgb = fellF * wurzel * mix(vec3(.74, .695, .665), vec3(1.), vAo * kurz + (1. - kurz));`;
const FRAG_NORMAL = `
{ // jede Strähne kippt ein wenig um ihre Längsachse: bricht das Licht wie echtes Haar statt wie Ton
  vec3 quer = normalize(cross(normal, vStrich) + 1e-5); float k = kurz * mix(1., .45, weit);
  normal = normalize(normal + quer * ((lagen.g - .5) * .34 + (zug.g - .5) * .20 + (haar.g - .5) * .20) * k + vStrich * (lagen.b - .5) * .06 * k);
  normal = normalize(normal + .09 * nackt * sin(vRest.yzx * 210.) * sin(vRest.zxy * 170.));
}`;
const FRAG_LICHT = `
#include <lights_fragment_end>
{
  vec3 zumAuge = normalize(vViewPosition); float hin = clamp(dot(normal, zumAuge), 0., 1.), flaum = pow(1. - hin, 2.5) * kurz;
  float albedo = max(dot(diffuseColor.rgb, vec3(.333)), .012), licht = dot(reflectedLight.directDiffuse, vec3(.333)) / albedo, umher = dot(reflectedLight.indirectDiffuse, vec3(.333)) / albedo;
  #if NUM_DIR_LIGHTS > 0
    vec3 halb = normalize(directionalLights[0].direction + zumAuge), t = normalize(vStrich + normal * (faden - .5) * .5); float th = dot(t, halb), glanz = sqrt(max(1. - th * th, 0.));
    reflectedLight.directSpecular += directionalLights[0].color / max(dot(directionalLights[0].color, vec3(.333)), .01) * licht * kurz * (pow(glanz, 70.) * .020 + pow(glanz, 14.) * .010) * (.5 + faden);
  #endif
  reflectedLight.indirectDiffuse += diffuseColor.rgb * umher * flaum * .55 + vec3(.05, .046, .042) * umher * flaum * .35;   // Flaum am Umriss fängt Licht
}`;

export function baueFell(THREE, quelle, { schalen, uAtem, farbe, maske, ton, schatten = true }) {
  const uHaar = { value: haarTextur(THREE) }, uDichte = { value: 4.7 }, uFarbe = { value: farbe }, uMaske = { value: maske }, uTon = { value: ton };
  const gruppe = [];
  for (let i = 0; i <= schalen; i++) {
    const shell = i / schalen;
    const mat = new THREE.MeshStandardMaterial({ roughness: i ? 1 : .86, metalness: 0, transparent: i > 0, depthWrite: true });
    if (i) mat.defines = { ...mat.defines, SCHALE: 1 };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, kapseln, { uShell: { value: shell }, uAtem, uHaar, uDichte, uFarbe, uMaske, uTon });
      s.vertexShader = s.vertexShader.replace('#include <common>', VERT_KOPF).replace('#include <begin_vertex>', VERT_POS)
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvec3 strichR = _fur.xyz / max(length(_fur.xyz), .001);').replace('#include <skinnormal_vertex>', VERT_STRICH).replace('#include <skinning_vertex>', `#include <skinning_vertex>${FLEISCH}`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_KOPF).replace('#include <color_fragment>', FRAG_FARBE)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .36, nackt);')
        .replace('#include <normal_fragment_maps>', FRAG_NORMAL).replace('#include <lights_fragment_end>', FRAG_LICHT);
    };
    mat.customProgramCacheKey = () => (i ? 'fell-schale' : 'fell-haut'); nahSchattenAn(mat, { direkt: .45 });
    const m = i ? new THREE.SkinnedMesh(quelle.geometry, mat) : quelle;
    if (i) { m.bind(quelle.skeleton, quelle.bindMatrix); quelle.parent.add(m); } else m.material = mat;
    m.castShadow = schatten && i === 0; m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = i;
    gruppe.push(m);
  }
  return gruppe;
}

/** Tasthaare an Lefzen, Kinn und Brauen: dünne, gebogene Dreikantröhrchen fest am Kopf. */
export function baueTasthaare(THREE, fell, kopf) {
  const p = fell.geometry.attributes.position, n = fell.geometry.attributes.normal, B = fell.skeleton, ursprung = new THREE.Vector3().setFromMatrixPosition(B.boneInverses[B.bones.indexOf(kopf)].clone().invert());
  const haare = [];
  for (const s of [-1, 1]) {
    for (let r = 0; r < 3; r++) for (let i = 0; i < 4; i++) haare.push([[s * .23, 4.27 - r * .055, 3.08 - i * .085 - r * .02], [s * 1, .10 - r * .20, .20 - i * .30], .34 + i * .075, .0034]);
    for (let i = 0; i < 2; i++) haare.push([[s * .20, 4.72 + i * .02, 2.52 - i * .05], [s * .55, 1, .35 - i * .3], .24, .0034]);
    haare.push([[s * .08, 3.96, 3.04], [s * .3, -1, .1], .16, .0034]);
  }
  const pos = [], nor = [], idx = [], P = new THREE.Vector3(), D = new THREE.Vector3(), U = new THREE.Vector3(), W = new THREE.Vector3(), Q = new THREE.Vector3(), N = new THREE.Vector3(), GL = 7;
  haare.forEach(([ort, zu, l, dick], h) => {
    let best = 9, j = 0; for (let i = 0; i < p.count; i++) { const e = (p.getX(i) - ort[0]) ** 2 + (p.getY(i) - ort[1]) ** 2 + (p.getZ(i) - ort[2]) ** 2; if (e < best) { best = e; j = i; } }
    P.fromBufferAttribute(p, j); N.fromBufferAttribute(n, j); P.addScaledVector(N, -.01); D.set(...zu).normalize().addScaledVector(N, .5).normalize(); l *= .85 + .3 * ((h * 37 % 11) / 11);
    U.set(0, 1, 0).cross(D).normalize(); W.crossVectors(D, U);
    for (let g = 0; g <= GL; g++) { const u = g / GL; Q.copy(P).addScaledVector(D, l * u); Q.y -= .16 * l * u * u; Q.z -= .22 * l * u * u; for (let k = 0; k < 3; k++) { const w = k * 2.094, c = Math.cos(w), d = Math.sin(w), r = dick * (1 - u * .85); pos.push(Q.x + (U.x * c + W.x * d) * r - ursprung.x, Q.y + (U.y * c + W.y * d) * r - ursprung.y, Q.z + (U.z * c + W.z * d) * r - ursprung.z); nor.push(U.x * c + W.x * d, U.y * c + W.y * d, U.z * c + W.z * d); } }
    const o = h * (GL + 1) * 3; for (let g = 0; g < GL; g++) for (let k = 0; k < 3; k++) { const a = o + g * 3 + k, b = o + g * 3 + (k + 1) % 3; idx.push(a, b, a + 3, b, b + 3, a + 3); }
  });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: 0xe9e3d8, roughness: .55, transparent: true, opacity: .5, side: THREE.DoubleSide })); m.name = 'tasthaare'; m.renderOrder = 40; m.frustumCulled = false; kopf.add(m);
  // Dünner als ein halber Bildpunkt zerfallen sie in Striche: dann blasser werden statt flimmern
  const groesse = new THREE.Vector2(), hier = new THREE.Vector3(), da = new THREE.Vector3();
  m.onBeforeRender = (r, s, c) => { r.getDrawingBufferSize(groesse); const weit = hier.setFromMatrixPosition(m.matrixWorld).distanceTo(da.setFromMatrixPosition(c.matrixWorld)), px = .0068 * groesse.y * c.projectionMatrix.elements[5] / (2 * weit); m.material.opacity = .55 * Math.min(1, Math.max(.22, px / .7)); };
  return m;
}

export function baueGlatt(THREE, mesh) {   // Nase, Krallen, Zunge: glänzend, Glanzgrad steckt in _coat.a
  const mat = new THREE.MeshStandardMaterial({ roughness: .4, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec4 _coat; varying vec4 vCoat;varying vec3 vRest;\n#include <common>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvCoat = vec4(pow(_coat.rgb, vec3(2.2)), _coat.a); vRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'varying vec4 vCoat; varying vec3 vRest;\n#include <common>')
      .replace('#include <color_fragment>', 'diffuseColor.rgb = vCoat.rgb;')
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vCoat.a;')
      .replace('#include <normal_fragment_maps>', 'vec3 nk = sin(vRest.yzx * 210.) * sin(vRest.zxy * 170.); normal = normalize(normal + .10 * nk);');
  };
  mesh.material = mat; mesh.castShadow = false; mesh.receiveShadow = true; mesh.frustumCulled = false;
}

export function baueAuge(THREE, mesh) {    // _coat.a = Winkel zur Blickachse; feuchter Glanz mit Fensterreflex
  const mat = new THREE.MeshStandardMaterial({ roughness: .12, metalness: 0 });
  mat.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', 'attribute vec4 _coat; varying float vBlick;\n#include <common>')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvBlick = _coat.a;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', 'varying float vBlick;\n#include <common>')
      .replace('#include <color_fragment>', `
        float w = acos(clamp(vBlick * 2. - 1., -1., 1.));
        vec3 iris = mix(vec3(.026, .010, .0045), vec3(.006, .003, .002), smoothstep(.50, .80, w));
        diffuseColor.rgb = mix(mix(vec3(.002), iris, smoothstep(.46, .56, w)), vec3(.05, .035, .03), smoothstep(1.0, 1.15, w));`)
      .replace('#include <emissivemap_fragment>', `
        vec3 r = reflect(-normalize(vViewPosition), normal);
        vec2 f = r.xy / max(r.z + 1.2, .2) - vec2(-.15, .17);
        float fenster = smoothstep(.085, .06, abs(f.x)) * smoothstep(.10, .075, abs(f.y));
        float klein = smoothstep(.07, .03, length(r.xy / max(r.z + 1.2, .2) - vec2(.20, -.16)));
        totalEmissiveRadiance += vec3(1., .97, .92) * (fenster * .95 + klein * .22) * step(-.3, r.z);`);
  };
  mesh.material = mat; mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
}

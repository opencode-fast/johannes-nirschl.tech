// Fell: mehrere hauchdünne Schalen über der Haut, jede zeigt nur noch die Haare, die so lang sind.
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
varying vec2 vFellUv; varying vec3 vRest; varying float vLang; varying float vAo;
#include <common>`;
const VERT_POS = `
vec3 transformed = position;
vFellUv = uv; vRest = position; vLang = max(_fur.w, 0.) * .1;
float kl = length(_fur.xyz); vAo = clamp((kl - .42) / .55, 0., 1.);
vec3 strich = _fur.xyz / max(kl, .001);
transformed += (normal * uShell * .8 + strich * uShell * uShell * 1.35) * vLang;
float rippe = smoothstep(-1.5, .1, position.z) * smoothstep(1.7, .7, position.z) * smoothstep(3.7, 3.1, position.y) * smoothstep(1.9, 2.3, position.y);
transformed += normal * uAtem * rippe;`;
const FRAG_KOPF = `
uniform float uShell; uniform highp sampler3D uHaar; uniform vec3 uHell; uniform float uDichte;
uniform sampler2D uFarbe; uniform sampler2D uMaske;
varying vec2 vFellUv; varying vec3 vRest; varying float vLang; varying float vAo;
float nackt = 0.;
#include <common>`;
const FRAG_FARBE = `
vec3 maske = texture(uMaske, vFellUv).rgb;                       // Anteil dunkler Haare, Haarlänge, nackte Haut
vec4 vCoat = vec4(texture(uFarbe, vFellUv).rgb, maske.r); nackt = smoothstep(.25, .75, maske.b);
float lang = min(vLang, maske.g * .1);
vec4 haar = texture(uHaar, vRest * uDichte + .013 * sin(vRest.yzx * 23.));
vec4 grob = texture(uHaar, vRest * uDichte * .19);
float straehne = texture(uHaar, vRest * vec3(1.15, .62, .34) * uDichte * .42).r;
float kurz = smoothstep(.0, .012, lang) * (1. - nackt);
#ifdef SCHALE
  if (lang < .004 || nackt > .5) discard;
  float schwelle = mix(.06, .80, uShell);
  float kante = max(fwidth(haar.r) * .9, .05);
  float deck = smoothstep(schwelle - kante, schwelle + kante, haar.r + (grob.r - .35) * .22);
  if (deck < .06) discard;
  diffuseColor.a = deck;
#endif
float fein = smoothstep(.062, .045, maske.g * .1);                 // im Gesicht sind die Stichelhaare viel feiner
vec4 stichel = texture(uHaar, vRest * uDichte * vec3(2.9, 2.9, 1.7) + .02 * sin(vRest.zxy * 31.));
float kenn = clamp(mix(haar.g, stichel.g, fein) * .86 + grob.g * .14, 0., 1.);
float dunkel = mix(vCoat.a, smoothstep(kenn - .26, kenn + .26, vCoat.a * 1.56 - .28), kurz);
vec3 hell = uHell * (.90 + .15 * haar.b) * (.90 + .22 * straehne) * mix(vec3(1.), vec3(1.02, .985, .94), grob.b);
vec3 dunkelF = vCoat.rgb * (.82 + .45 * haar.b * kurz);
vec3 fellF = mix(hell, dunkelF, dunkel);
float wurzel = mix(1., mix(mix(.80, .70, dunkel), 1.04, uShell), kurz);
wurzel = mix(wurzel, 1., smoothstep(.10, .40, fwidth(haar.r)));
diffuseColor.rgb = fellF * wurzel * mix(vec3(.80, .765, .74), vec3(1.), vAo * kurz + (1. - kurz));`;

export function baueFell(THREE, quelle, { schalen, uAtem, farbe, maske, schatten = true }) {
  const uHaar = { value: haarTextur(THREE) }, uHell = { value: new THREE.Color(.95, .925, .875) }, uDichte = { value: 3.4 }, uFarbe = { value: farbe }, uMaske = { value: maske };
  const gruppe = [];
  for (let i = 0; i <= schalen; i++) {
    const shell = i / schalen;
    const mat = new THREE.MeshStandardMaterial({ roughness: i ? 1 : .82, metalness: 0, transparent: i > 0, depthWrite: true });
    if (i) mat.defines = { ...mat.defines, SCHALE: 1 };
    mat.onBeforeCompile = (s) => {
      Object.assign(s.uniforms, { uShell: { value: shell }, uAtem, uHaar, uHell, uDichte, uFarbe, uMaske });
      s.vertexShader = s.vertexShader.replace('#include <common>', VERT_KOPF).replace('#include <begin_vertex>', VERT_POS);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', FRAG_KOPF).replace('#include <color_fragment>', FRAG_FARBE)
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(roughness, .34, nackt);')
        .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + .09 * nackt * sin(vRest.yzx * 210.) * sin(vRest.zxy * 170.));');
    };
    mat.customProgramCacheKey = () => (i ? 'fell-schale' : 'fell-haut');
    const m = i ? new THREE.SkinnedMesh(quelle.geometry, mat) : quelle;
    if (i) { m.bind(quelle.skeleton, quelle.bindMatrix); quelle.parent.add(m); } else m.material = mat;
    m.castShadow = schatten && i === 0; m.receiveShadow = true; m.frustumCulled = false; m.renderOrder = i;
    gruppe.push(m);
  }
  return gruppe;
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
        vec3 iris = mix(vec3(.040, .015, .006), vec3(.010, .004, .003), smoothstep(.55, .88, w));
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

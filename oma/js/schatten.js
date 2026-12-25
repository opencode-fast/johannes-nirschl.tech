// Nahschatten: Der Hund besteht hier aus 17 Kapseln. Was ihnen nahe kommt (Teppich, Decke, sein eigener Bauch),
// bekommt weniger Umgebungslicht. Das ergibt weiche Aufstandsschatten ohne teure Bildschirmrechnung.
import { Vector4 } from 'three';

export const ANZAHL = 17;
const leer = () => Array.from({ length: ANZAHL }, () => new Vector4(0, 0, 0, 0));
export const kapseln = { uKapA: { value: leer() }, uKapB: { value: leer() } };   // A = Anfang und Radius, B = Ende
export function kapselnLeeren() { kapseln.uKapA.value.forEach((k) => { k.w = 0; }); }

const RECHNUNG = `
uniform vec4 uKapA[${ANZAHL}]; uniform vec4 uKapB[${ANZAHL}];
float nahSchatten(vec3 p, vec3 n) {
  float f = 1.;
  for (int i = 0; i < ${ANZAHL}; i++) {
    vec4 a = uKapA[i]; if (a.w <= 0.) continue;
    vec3 ba = uKapB[i].xyz - a.xyz, d = a.xyz + ba * clamp(dot(p - a.xyz, ba) / max(dot(ba, ba), 1e-5), 0., 1.) - p;
    float l2 = max(dot(d, d), 1e-5); f *= 1. - .82 * clamp(dot(n, d) / sqrt(l2), 0., 1.) * min(1., a.w * a.w / l2);
  }
  return f;
}`;

/** Material nachrüsten. proPunkt: je Bildpunkt rechnen (große, glatte Flächen), sonst je Eckpunkt (dichte Netze). */
export function nahSchattenAn(mat, { proPunkt = false, direkt = .3 } = {}) {
  const vorher = mat.onBeforeCompile, schluessel = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (s, r) => {
    vorher?.call(mat, s, r); Object.assign(s.uniforms, kapseln);
    const kopf = proPunkt ? 'varying vec3 vKapP; varying vec3 vKapN;' : 'varying float vNah;';
    const deklariert = s.vertexShader.includes('uniform vec4 uKapA');
    s.vertexShader = s.vertexShader.replace('void main() {', `${kopf}${proPunkt ? '' : deklariert ? RECHNUNG.replace(/uniform[^\n]*\n/, '') : RECHNUNG}\nvoid main() {`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec3 kapP = (modelMatrix * vec4(transformed, 1.)).xyz, kapN = normalize(inverseTransformDirection(transformedNormal, viewMatrix));
        ${proPunkt ? 'vKapP = kapP; vKapN = kapN;' : 'vNah = nahSchatten(kapP, kapN);'}`);
    s.fragmentShader = s.fragmentShader.replace('void main() {', `${kopf}${proPunkt ? RECHNUNG : ''}\nvoid main() {`)
      .replace('#include <aomap_fragment>', `#include <aomap_fragment>
        float nah = ${proPunkt ? 'nahSchatten(vKapP, normalize(vKapN))' : 'vNah'};
        reflectedLight.indirectDiffuse *= nah; reflectedLight.indirectSpecular *= nah; reflectedLight.directDiffuse *= mix(1., nah, ${direkt.toFixed(2)});`);
  };
  mat.customProgramCacheKey = () => `${schluessel ? schluessel() : ''}|nah${proPunkt ? 'P' : 'E'}${direkt}`;
  return mat;
}

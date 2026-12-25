// Kameraoptik: Szene in ein HDR-Ziel zeichnen, danach ein Vollbildschritt mit
// Schärfentiefe, Tonwertkurve, Randabdunklung und Filmkorn.
// Fällt irgendetwas davon aus, wird wie ohne Optik direkt auf den Bildschirm gezeichnet.
const SCHARF = 3; // Einheiten vor und hinter dem Fokus, die ganz scharf bleiben
const RADIUS = 0.006; // größte Unschärfe als Anteil der Bildhöhe
const FOLGEN = 0.25; // Sekunden, mit denen der Fokus nachzieht

const VERT = 'varying vec2 vU; void main(){ vU = position.xy * 0.5 + 0.5; gl_Position = vec4(position.xy, 0.0, 1.0); }';
const FRAG = `
uniform sampler2D uBild; uniform highp sampler2D uTiefe;
uniform vec2 uPixel; uniform float uNah, uFern, uFokus, uRadius, uZeit;
varying vec2 vU;

float tiefe(vec2 p) { return uNah * uFern / (uFern - textureLod(uTiefe, p, 0.0).r * (uFern - uNah)); }
// Radius des Zerstreuungskreises in Pixeln
float kreis(float z) {
  float a = z - uFokus;
  return uRadius * (a > 0.0 ? smoothstep(${SCHARF.toFixed(1)}, 14.0, a) : 0.25 * smoothstep(${SCHARF.toFixed(1)}, 10.0, -a));
}
vec3 licht(vec2 p, float stufe) { return clamp(textureLod(uBild, p, stufe).rgb, 0.0, 12.0); }
float streu(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * 0.1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}

// Geglättete Kanten und Schnurrhaare tragen oft schon die Tiefe des Hintergrunds. Grenzt so ein Pixel an
// etwas Scharfes, wird dessen Anteil geschätzt und über den unscharfen Hintergrund gelegt.
vec3 kante(vec3 c, vec3 weich, float z) {
  vec2 o = vec2(uPixel.x, 0.0), nah = o;
  float n = tiefe(vU + o), m = tiefe(vU - o);
  if (m < n) { n = m; nah = -o; }
  o = vec2(0.0, uPixel.y);
  m = tiefe(vU + o); if (m < n) { n = m; nah = o; }
  m = tiefe(vU - o); if (m < n) { n = m; nah = -o; }
  if (n > z - 1.0 || kreis(n) > 0.5) return weich;
  vec3 zum = licht(vU + nah, 0.0) - weich;
  return weich + zum * clamp(dot(c - weich, zum) / max(dot(zum, zum), 1e-4), 0.0, 1.0);
}

void main() {
  vec3 c = textureLod(uBild, vU, 0.0).rgb;
  float z = tiefe(vU), r = kreis(z);
  if (r > 0.5) {
    vec3 summe = licht(vU, 0.0);
    float gewicht = 1.0;
    float stufe = clamp(log2(r * 0.4), 0.0, 2.0); // gröbere Bildstufe füllt die Lücken zwischen den Punkten
    float w = 6.2831853 * fract(52.9829189 * fract(dot(floor(gl_FragCoord.xy), vec2(0.06711056, 0.00583715))));
    vec2 richtung = vec2(cos(w), sin(w));
    const mat2 GOLD = mat2(-0.7373688, 0.6754903, -0.6754903, -0.7373688);
    for (int i = 0; i < PUNKTE; i++) {
      float weit = sqrt((float(i) + 0.5) / float(PUNKTE)) * r;
      vec2 p = vU + richtung * weit * uPixel;
      float zp = tiefe(p), k = kreis(zp);
      // Was näher liegt, zählt nur, wenn es selbst so unscharf ist, dass es bis hierher reicht
      float g = zp >= z ? 1.0 : k > 0.5 ? smoothstep(weit - 1.0, weit, k) : 0.0;
      summe += licht(p, stufe) * g;
      gewicht += g;
      richtung = GOLD * richtung;
    }
    c = mix(c, kante(c, summe / gewicht, z), smoothstep(0.5, 1.5, r));
  }
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  vec2 m = vU * 2.0 - 1.0;
  gl_FragColor.rgb *= 1.0 - 0.11 * smoothstep(0.5, 2.0, dot(m, m));
  gl_FragColor.rgb += (streu(gl_FragCoord.xy + uZeit) - 0.5) * 0.02;
}`;

export function createOptik({ THREE, renderer, quality }) {
  const gl = renderer.getContext();
  const fokus = new THREE.Vector3();
  const blick = new THREE.Vector3();
  const u = {
    uBild: { value: null }, uTiefe: { value: null }, uPixel: { value: new THREE.Vector2(1, 1) },
    uNah: { value: 0.5 }, uFern: { value: 140 }, uFokus: { value: 20 }, uRadius: { value: 0 }, uZeit: { value: 0 },
  };
  let ziel = null;
  let flaeche = null; // das große Dreieck
  let szene = null;
  let linse = null;
  let breite = 1;
  let hoehe = 1;
  let glatt = 4; // Kantenglättung: auf feinen Bildschirmen reichen zwei Proben je Pixel
  let an = quality !== 'niedrig';
  let erstes = true; // Fokus beim ersten Bild sofort setzen
  let geprueft = false; // Rendertarget und Shader schon einmal erfolgreich benutzt

  function freigeben() {
    ziel?.depthTexture?.dispose();
    ziel?.dispose();
    flaeche?.geometry.dispose();
    flaeche?.material.dispose();
    ziel = flaeche = szene = linse = null;
    u.uBild.value = u.uTiefe.value = null;
    geprueft = false;
  }

  function aufgeben(grund) {
    console.warn('Optik abgeschaltet:', grund);
    an = false;
    try { freigeben(); } catch (e) { console.warn(e); }
  }

  function anlegen() {
    const ext = renderer.extensions;
    if (!ext.has('EXT_color_buffer_float') && !ext.has('EXT_color_buffer_half_float')) throw new Error('kein HDR-Rendertarget möglich');
    const stufen = gl.getInternalformatParameter(gl.RENDERBUFFER, gl.RGBA16F, gl.SAMPLES);
    ziel = new THREE.WebGLRenderTarget(breite, hoehe, {
      type: THREE.HalfFloatType, samples: Math.min(glatt, stufen?.[0] || 0), generateMipmaps: quality !== 'niedrig',
      minFilter: quality !== 'niedrig' ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter, magFilter: THREE.LinearFilter,
      depthTexture: new THREE.DepthTexture(breite, hoehe),
    });
    u.uBild.value = ziel.texture;
    u.uTiefe.value = ziel.depthTexture;
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
    flaeche = new THREE.Mesh(g, new THREE.ShaderMaterial({
      uniforms: u, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false,
      defines: { PUNKTE: quality === 'niedrig' ? 10 : 20 },
    }));
    flaeche.frustumCulled = false;
    szene = new THREE.Scene();
    szene.add(flaeche);
    linse = new THREE.Camera();
  }

  // Sind beide Bildspeicher (mit und ohne Kantenglättung) vollständig?
  function zielPruefen() {
    renderer.setRenderTarget(ziel);
    let ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    const roh = renderer.properties.get(ziel).__webglFramebuffer;
    if (ok && roh) {
      renderer.state.bindFramebuffer(gl.FRAMEBUFFER, roh);
      ok = gl.checkFramebufferStatus(gl.FRAMEBUFFER) === gl.FRAMEBUFFER_COMPLETE;
    }
    renderer.setRenderTarget(null);
    if (!ok && !gl.isContextLost()) throw new Error('Rendertarget unvollständig');
  }

  function entwickeln() {
    const { info } = renderer;
    const auto = info.autoReset;
    info.autoReset = false; // die Zählung der Szene behalten
    try { renderer.render(szene, linse); } finally { info.autoReset = auto; }
    if (geprueft || gl.isContextLost()) return;
    const programm = renderer.properties.get(flaeche.material).currentProgram;
    if (!programm || programm.diagnostics?.runnable === false) throw new Error('Shader läuft nicht');
    geprueft = true;
  }

  // Nach einem Kontextverlust legt three alles neu an, also auch neu prüfen
  const wiederDa = () => { geprueft = false; };
  renderer.domElement.addEventListener('webglcontextrestored', wiederDa);

  return {
    render(scene, camera, punkt, dt) {
      if (erstes) fokus.copy(punkt);
      else fokus.lerp(punkt, 1 - Math.exp(-dt / FOLGEN));
      erstes = false;

      if (an) {
        try {
          if (!ziel) anlegen();
          if (!geprueft) zielPruefen();
        } catch (e) {
          renderer.setRenderTarget(null);
          aufgeben(e);
        }
      }
      if (!an) { renderer.render(scene, camera); return; }

      // Fehler der Szene selbst gehen an den Aufrufer, sie sind kein Mangel der Optik
      renderer.setRenderTarget(ziel);
      try { renderer.render(scene, camera); } finally { renderer.setRenderTarget(null); }

      u.uFokus.value = -blick.copy(fokus).applyMatrix4(camera.matrixWorldInverse).z;
      u.uNah.value = camera.near;
      u.uFern.value = camera.far;
      u.uPixel.value.set(1 / breite, 1 / hoehe);
      u.uRadius.value = RADIUS * hoehe;
      u.uZeit.value = (u.uZeit.value + 17.31) % 997;
      try { entwickeln(); } catch (e) {
        aufgeben(e);
        renderer.render(scene, camera);
      }
    },
    setSize(b, h, pixelRatio) {
      const nb = Math.max(1, Math.floor(b * pixelRatio));
      const nh = Math.max(1, Math.floor(h * pixelRatio));
      const neu = pixelRatio > 1.75 ? 2 : 4;
      if (nb === breite && nh === hoehe && neu === glatt) return;
      if (neu !== glatt) { glatt = neu; freigeben(); }
      breite = nb;
      hoehe = nh;
      geprueft = false;
      ziel?.setSize(breite, hoehe);
    },
    get an() { return an; },
    set an(wert) {
      an = !!wert;
      if (!an) freigeben();
    },
    dispose() {
      renderer.domElement.removeEventListener('webglcontextrestored', wiederDa);
      an = false;
      freigeben();
    },
  };
}

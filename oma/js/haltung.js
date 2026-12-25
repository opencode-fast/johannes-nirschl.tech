// Haltungen des Hundes als Zahlenlisten. Winkel in Bogenmaß; Kippen > 0 = Nase nach unten.
// Beine: Ziel des Pfotenballens [x, y, z], Kippung Mittelfuß, Kippung Zehen, Anbindung (0 = Boden, 1 = Körper), Knickrichtung [x, y, z]
import { Euler, Quaternion } from 'three';

export const KANAL = { bp: 3, br: 3, r1: 3, r2: 3, ch: 3, h1: 3, h2: 3, k: 3, blick: 2, ru: 4, oh: 4, lid: 1, ki: 2, sb: 2, vl: 9, vr: 9, hl: 9, hr: 9 };
export const LAGE = {}; let summe = 0;
for (const [n, l] of Object.entries(KANAL)) { LAGE[n] = summe; summe += l; }
export const GROESSE = summe;

export const RUHE = {                       // Gelenke in Ruhestellung, identisch mit tools/build_dog.py
  becken: [0, 3.2, -1.55], ruecken1: [0, 3.22, -1.1], ruecken2: [0, 3.22, -.45], brust: [0, 3.2, .2],
  schulter: [.28, 3.4, .95], oberarm: [.39, 2.62, 1.3], unterarm: [.44, 2, .8], pfoteV: [.42, .66, .95], zehenV: [.42, .16, 1.1],
  schenkel: [.36, 2.95, -1.62], unterschenkel: [.46, 2.1, -1.12], mittelfuss: [.45, .98, -2.04], zehenH: [.45, .16, -1.88],
};

/** Rumpf in der Seitenebene so legen, dass Schultergelenk und Hüfthöhe stimmen. */
function rumpf({ schulter: [sy, sz], huefte, bieg: [a, b, c] }) {
  const dreh = (w, y, z) => [y * Math.cos(w) - z * Math.sin(w), y * Math.sin(w) + z * Math.cos(w)];
  const R = RUHE, seg = [[R.becken, R.ruecken1, 0], [R.ruecken1, R.ruecken2, a], [R.ruecken2, R.brust, a + b], [R.brust, R.oberarm, a + b + c]];
  const schulterVon = (w) => seg.reduce(([y, z], [p, q, d]) => { const v = dreh(w + d, q[1] - p[1], q[2] - p[2]); return [y + v[0], z + v[1]]; }, [0, 0]);
  const hueft = (w) => dreh(w, R.schenkel[1] - R.becken[1], R.schenkel[2] - R.becken[2]);
  let lo = -1.6, hi = .8;                   // Kippen des Beckens per Bisektion
  for (let i = 0; i < 40; i++) { const m = (lo + hi) / 2; (sy - schulterVon(m)[0] + hueft(m)[0] < huefte) ? lo = m : hi = m; }
  const w = (lo + hi) / 2, s = schulterVon(w), h = hueft(w);
  return { bp: [0, sy - s[0], sz - s[1]], br: [w, 0, 0], r1: [a, 0, 0], r2: [b, 0, 0], ch: [c, 0, 0], hz: sz - s[1] + h[1] };
}

const bein = (x, y, z, fuss = 0, zeh = 0, an = 0, px = 0, py = 0, pz = -1) => [x, y, z, fuss, zeh, an, px, py, pz];
const spiegel = (b) => b.map((v, i) => (i === 0 || i === 6 ? -v : v));
const beide = (v, h) => ({ vl: v, vr: spiegel(v), hl: h, hr: spiegel(h) });

function pose(teile, basis) {
  const f = basis ? Float64Array.from(basis) : new Float64Array(GROESSE);
  for (const [n, v] of Object.entries(teile)) if (n in LAGE) v.forEach((x, i) => { f[LAGE[n] + i] = x; });
  return f;
}

/** Wirbelsäule aus absoluten Lagen [Richtung, Kippung, Rolle] je Knochen, ergibt die lokalen Winkel. */
function wirbel(lagen) {
  const o = {}; let elter = new Quaternion();
  for (const n of ['br', 'r1', 'r2', 'ch', 'h1', 'h2', 'k']) {
    const [y, x, z] = lagen[n], q = new Quaternion().setFromEuler(new Euler(x, y, z, 'YXZ')), e = new Euler().setFromQuaternion(elter.clone().invert().multiply(q), 'YXZ');
    o[n] = [e.x, e.y, e.z]; elter = q;
  }
  return o;
}

const steh = pose({
  ...rumpf({ schulter: [2.55, 1.3], huefte: 2.86, bieg: [.02, .02, 0] }), h1: [.16, 0, 0], h2: [.10, 0, 0], k: [-.18, 0, 0],
  blick: [1, 0], ru: [.05, .02, 0, .18], oh: [0, 0, 0, 0], lid: [1], ki: [0, 0], sb: [0, 0],
  ...beide(bein(.42, .16, 1.1), bein(.45, .16, -1.88, 0, 0, 0, .1, 0, 1)),
});

const s = rumpf({ schulter: [2.5, 1.12], huefte: .84, bieg: [.16, .2, .16] });
const sitz = pose({
  ...s, h1: [.10, 0, 0], h2: [.10, 0, 0], k: [.3, 0, 0], ru: [.62, -.12, .25, .25],
  ...beide(bein(.36, .16, 1.12, .02), bein(.84, .15, s.hz + .82, -1.42, 0, 0, 1.05, .3, 1)),
}, steh);

const p = rumpf({ schulter: [1.02, 1.35], huefte: .66, bieg: [.05, .06, .02] });
const platz = pose({
  ...p, h1: [-.10, 0, 0], h2: [0, 0, 0], k: [.15, 0, 0], ru: [-.12, -.16, .2, .25],
  ...beide(bein(.46, .15, 3.12, -1.42, 0, 0, .25, -.2, -1), bein(.98, .15, p.hz + .54, -1.45, 0, 0, 1.3, .1, 1)),
}, steh);

const pfote = pose({ vr: bein(-.42, 1.95, 2.42, -1.02, .35, 0, -.2, -.3, -1), ch: [.16, -.04, .07], k: [.3, 0, .14], oh: [.12, 0, .12, 0], ru: [.62, -.12, 0, .55] }, sitz);

const verbeug = pose({                      // Vorderkörpertiefstellung: "Spiel mit mir!"
  ...rumpf({ schulter: [1.12, 1.5], huefte: 2.7, bieg: [0, -.05, -.05] }), h1: [-.4, 0, 0], h2: [-.2, 0, 0], k: [0, 0, 0], ru: [.5, .15, 0, .8], ki: [.18, 0],
  ...beide(bein(.55, .15, 3.1, -1.4, 0, 0, .3, -.2, -1), bein(.5, .16, -1.75, 0, 0, 0, .1, 0, 1)),
}, steh);

const seite = pose({                        // Zwischenschritt beim Rollen
  bp: [-.225, .84, -1.126], br: [0, 0, 1.674], r1: [0, 0, 0], r2: [0, 0, 0], ch: [0, 0, .1], h1: [.55, 0, 0], h2: [.15, 0, 0], k: [-.3, 0, 0], blick: [.35, 0], ru: [.1, 0, 0, .3],
  vl: bein(.44, 1.35, 2.1, .5, .5, 1, 0, -.2, -1), vr: spiegel(bein(.44, 1.35, 2.1, .5, .5, 1, 0, -.2, -1)),
  hl: bein(.183, .936, -1.211, -.222, .331, 1, .409, .497, .934), hr: bein(-.414, 1.3, -1.476, -.492, .011, 1, -.074, .135, .618),
}, steh);

const bauch = pose({
  bp: [0, .53, -1.35], br: [.03, 0, 3.0], r1: [.02, .06, 0], r2: [0, .06, 0], ch: [-.03, .05, .06], h1: [.80, .1, 0], h2: [.42, .15, 0], k: [-.95, .28, 0], blick: [0, 0],
  ru: [-.25, -.05, .3, .5], oh: [-.25, .1, -.25, .1], lid: [.8], ki: [.2, .2],
  ...beide(bein(.42, 1.75, 1.95, 1.35, 1.1, 1, .25, -.2, -1), bein(.80, 1.18, -1.85, -.15, .35, 1, .5, 0, 1)),
}, steh);

const schlaf = pose({                       // eingerollt wie auf dem Foto: Rücken hinten, Nase zurück zu den Pfoten; Beine und Hals mit tools/clip-test.js entflochten
  bp: [-.75, .66, -.95], ...wirbel({ br: [-.45, -.08, 1.0], r1: [-.05, -.08, .95], r2: [.42, -.04, .88], ch: [.9, 0, .78], h1: [1.45, .95, .42], h2: [2.0, 1.08, .25], k: [2.55, .16, .22] }),
  h1: [.905, -.417, -.982], h2: [.012, .195, -.449], k: [-.484, .915, -.458],
  blick: [0, 0], ru: [-.3, -.12, .5, 0], oh: [-.12, 0, -.12, 0], lid: [0], ki: [0, 0],
  vl: bein(.42, 1.794, 1.896, .545, .201, 1, .134, -.604, -1.196), vr: bein(-.034, 2.178, 2.18, .364, 0, 1, -.11, -.258, -.721),
  hl: bein(.788, 1.552, -1.271, -1.203, -.018, 1, .641, .119, .942), hr: bein(.302, 1.542, -1.569, -1.603, .35, 1, -.01, .551, 2.247),
}, steh);

const runter = pose({                       // Schnauze zum Boden (aufheben)
  ...rumpf({ schulter: [2.12, 1.45], huefte: 2.8, bieg: [.04, .06, .06] }), h1: [.95, 0, 0], h2: [.55, 0, 0], k: [-.55, 0, 0], blick: [0, 0], ru: [.1, .05, 0, .5], oh: [.15, 0, .15, 0],
}, steh);

export const POSE = { steh, sitz, platz, pfote, verbeug, seite, bauch, schlaf, runter };
// Umweg in der Mitte eines Übergangs (gilt in beide Richtungen): Beim Einrollen gehen die Vorderbeine außen um die Brust herum statt durch sie hindurch
export const BOGEN = {
  'platz schlaf': pose({ bp: [-.451, .787, -1.22], br: [-.202, -.184, .681], vl: bein(.818, 1.179, 2.91, -.412, -.092, .583, .215, -.526, -.979), vr: bein(.046, 1.34, 2.336, -.687, .113, .583, -.1, -1.389, .171) }, Float64Array.from(platz, (x, i) => (x + schlaf[i]) / 2)),
};
// erlaubte Übergänge mit Dauer in Sekunden
export const WEGE = {
  steh: { sitz: .85, platz: 1.15, verbeug: .6, runter: .55 }, sitz: { steh: .7, platz: .95, pfote: .55 }, pfote: { sitz: .5 },
  platz: { steh: .95, sitz: .9, seite: .75, schlaf: 1.5 }, seite: { platz: .8, bauch: .6 }, bauch: { seite: .6 }, schlaf: { platz: 1.3 },
  verbeug: { steh: .5 }, runter: { steh: .6 },
};

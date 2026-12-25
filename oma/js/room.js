// Omas Stube – Zusammenbau und Schnittstelle laut VERTRAG.md
import { baueBett, bettHoehe } from './room/bett.js';
import { baueBoden } from './room/boden.js';
import { baueSchrank, SCHRANK } from './room/schrank.js';
import { baueGiraffe } from './room/giraffe.js';
import { baueStube } from './room/wand.js';
import { baueWeihnachten } from './room/weihnachten.js';
import { baueLicht } from './room/licht.js';
import { fleckTextur, setzeFeinheit } from './room/util.js';

/** Weiche Bodenschatten, wo Möbel aufstehen (ersetzt teure Umgebungsverdeckung). */
function schattenFlecken(THREE) {
  const mat = new THREE.MeshBasicMaterial({ map: fleckTextur(0.35), color: 0x1a0d06, transparent: true, opacity: 0.62, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2 });
  const schwach = mat.clone();
  schwach.opacity = 0.26;
  const fleck = (b, t, x, z, y = 0.012) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b, t).rotateX(-Math.PI / 2), mat);
    m.position.set(x, y, z);
    return m;
  };
  const amSchrank = new THREE.Mesh(new THREE.PlaneGeometry(12.5, 4.2), schwach);
  amSchrank.position.set(0, 0.95, SCHRANK.vorn + 0.075);
  return { fest: [fleck(13.4, 10.2, 0, -0.8), fleck(26, 5.5, 0, -4.4, 0.01), amSchrank], rund: (d, x, z) => fleck(d, d, x, z, 0.014) };
}

export function createRoom({ THREE, scene, renderer, quality = 'hoch' } = {}) {
  if (!THREE || !scene?.isScene || !renderer) throw new Error('createRoom braucht { THREE, scene, renderer }');
  const hoch = quality !== 'niedrig';
  const aniso = Math.min(hoch ? 8 : 4, renderer.capabilities?.getMaxAnisotropy?.() ?? 1);
  setzeFeinheit(hoch ? 1 : 0.6);
  const flecken = schattenFlecken(THREE);
  const o = { hoch, aniso, renderer, bodenFleck: flecken.rund };

  const gruppe = new THREE.Group();
  gruppe.name = 'zimmer';
  scene.add(gruppe);
  if (!scene.background) scene.background = new THREE.Color(0x2a1c14);

  const bett = baueBett(o), stube = baueStube(o);
  gruppe.add(baueBoden(o), bett.gruppe, baueSchrank(o), stube.gruppe, ...flecken.fest);

  const toy = baueGiraffe(o);
  const TX = -2.95, TZ = -0.4;
  const toyHome = {
    position: new THREE.Vector3(TX, bettHoehe(TX, TZ) + 0.22, TZ),
    // auf der Seite: Kopf nach hinten, Beine nach rechts, Flanke leicht zum Betrachter gekippt
    quaternion: new THREE.Quaternion().setFromEuler(new THREE.Euler(0.2, 1.75, 0.08, 'XYZ')),
  };
  toy.position.copy(toyHome.position);
  toy.quaternion.copy(toyHome.quaternion);
  scene.add(toy);

  const licht = baueLicht({ scene, renderer, hoch, stube });
  const xmas = baueWeihnachten({ ...o, fenster: stube.fenster, wandZ: stube.wandZ });
  gruppe.add(xmas.gruppe);
  licht.verbinde(xmas);

  const room = {
    object: gruppe,
    groundHeight: bettHoehe,
    bed: bett.bed,
    toy,
    toyHome,
    photo: stube.foto,
    /** Uhrzeit 0..24 (auch 14.5); Werte außerhalb laufen im Kreis. */
    setDaylight(stunde) {
      const h = Number(stunde);
      if (!Number.isFinite(h)) { console.warn('setDaylight: ungültige Stunde', stunde); return; }
      licht.setzeStunde(((h % 24) + 24) % 24);
    },
    setChristmas(an) {
      const ja = Boolean(an);
      xmas.gruppe.visible = ja;
      stube.pflanze.visible = !ja; // der Baum steht zu Weihnachten an ihrem Platz
      stube.vase.position.set(ja ? 7.0 : -0.8, SCHRANK.oben, -5.6);
      licht.setzeFest(ja);
    },
    update(dt, t) {
      const d = dt > 0 ? Math.min(dt, 0.1) : 0;
      licht.update(d);
      stube.aussicht.u.uT.value = t;
      xmas.u.uT.value = t;
    },
  };
  room.setChristmas(false);
  const jetzt = new Date();
  room.setDaylight(jetzt.getHours() + jetzt.getMinutes() / 60);

  // Ruhende Teile brauchen keine Matrixberechnung pro Bild
  gruppe.updateMatrixWorld(true);
  gruppe.traverse((k) => { k.matrixAutoUpdate = false; });
  stube.vase.matrixAutoUpdate = true;
  return room;
}

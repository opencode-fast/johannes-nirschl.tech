// Kamera: Rahmung um die Leisten herum, sanftes Folgen, begrenztes Drehen.
const GRAD = Math.PI / 180;
const FOV = 32;
const TAN = Math.tan((FOV / 2) * GRAD);
// Rahmung je Haltung: Versatz des Ziels in der Höhe, Faktor für den Abstand
const LAGE = { schlaf: [-0.7, 0.84], bauch: [-1.1, 1], platz: [-0.4, 1], tanz: [-0.4, 1.06], giraffe: [-0.2, 1.05] };
const NORMAL = [0, 1];

export function createKamera({ THREE, OrbitControls, element, ruhig }) {
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.5, 140);
  const controls = new OrbitControls(camera, element);
  controls.enablePan = false;
  controls.enableDamping = true;
  controls.dampingFactor = 0.07;
  controls.rotateSpeed = 0.55;
  controls.zoomSpeed = 0.6;
  controls.minAzimuthAngle = -65 * GRAD;
  controls.maxAzimuthAngle = 65 * GRAD;
  controls.minPolarAngle = 64 * GRAD;
  controls.maxPolarAngle = 87 * GRAD;

  // Ohne Kamerafahrten muss ein festes Bild für alle Haltungen reichen
  const mitte = new THREE.Vector3(0, ruhig ? 1.9 : 2.6, 1.5);
  const wunsch = new THREE.Vector3();
  const schritt = new THREE.Vector3();
  const versatz = new THREE.Vector3();
  let basis = 20.7;
  let faktor = ruhig ? 1.08 : 1.16;
  let massstab = 0;
  let lage = NORMAL;

  controls.target.copy(mitte);
  camera.position.set(0, mitte.y + 2.6, 22);

  function abstandSetzen() {
    const neu = basis * faktor;
    versatz.copy(camera.position).sub(controls.target);
    versatz.multiplyScalar(massstab ? neu / massstab : neu / versatz.length());
    camera.position.copy(controls.target).add(versatz);
    massstab = neu;
    controls.minDistance = neu * 0.6;
    controls.maxDistance = neu * 1.12;
  }

  return {
    camera,
    controls,
    /** Setzt den Bildausschnitt so, dass die Szene in der freien Fläche zwischen den Leisten sitzt. */
    layout(w, h, oben, unten) {
      const frei = Math.max(h - oben - unten, h * 0.35);
      camera.aspect = w / h;
      camera.setViewOffset(w, h, 0, (unten - oben) / 2, w, h);
      // 9,2 Einheiten Höhe und 7,8 Einheiten Breite sollen immer hineinpassen
      const hoch = 9.2 / (2 * TAN * (frei / h));
      const breit = 7.8 / (2 * TAN * (w / h));
      basis = Math.min(Math.max(hoch, breit, 17), 36);
      abstandSetzen();
      camera.updateProjectionMatrix();
    },
    setHaltung(name) { lage = LAGE[name] || NORMAL; },
    update(dt, dog, offen) {
      wunsch.copy(mitte);
      let zielFaktor = ruhig ? 1.08 : 1.16;
      if (dog && !ruhig) {
        const p = dog.object.position;
        wunsch.x += p.x * 0.4;
        wunsch.z += (p.z - 4.6) * 0.16;
        if (offen) {
          // Ans Körbchen erst heran, wenn der Hund schläft; im Hochformat kaum, sonst passt das Bett nicht
          const l = lage === LAGE.schlaf && !dog.state.asleep ? NORMAL : lage;
          wunsch.y += l[0];
          zielFaktor = camera.aspect < 1 ? Math.max(l[1], 0.95) : l[1];
        }
      }
      const s = 1 - Math.exp(-dt * 1.5);
      schritt.copy(wunsch).sub(controls.target).multiplyScalar(s);
      controls.target.add(schritt);
      camera.position.add(schritt);
      faktor += (zielFaktor - faktor) * s;
      abstandSetzen();
      controls.update(dt);
    },
  };
}

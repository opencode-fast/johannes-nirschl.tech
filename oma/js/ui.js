// Bedienoberfläche: Schilder, Karte, Foto, Meldungen, Herzen.
import { SYMBOLE, ZEICHEN, PFOTE_VOLL, HERZ } from './icons.js';

export const KOMMANDOS = [
  { name: 'sitz', text: 'Sitz', satz: 'sitzt brav.' },
  { name: 'platz', text: 'Platz', satz: 'macht Platz.' },
  { name: 'pfote', text: 'Pfote', satz: 'gibt die Pfote.' },
  { name: 'steh', text: 'Steh', satz: 'steht da und schaut.' },
  { name: 'bauch', text: 'Bauch kraulen', satz: 'lässt sich den Bauch kraulen.' },
  { name: 'tanz', text: 'Tanz', satz: 'tanzt.' },
  { name: 'gibLaut', text: 'Gib Laut', satz: 'bellt: Wuff!' },
  { name: 'leckerli', text: 'Leckerli', satz: 'bekommt ein Leckerli.' },
  { name: 'giraffe', text: 'Hol die Giraffe', satz: 'holt die Giraffe.', breit: true },
  { name: 'schlaf', text: 'Ab ins Körbchen', satz: 'geht ins Körbchen.', breit: true },
];

const $ = (id) => document.getElementById(id);
const gross = (t) => t[0].toUpperCase() + t.slice(1);

export function createUI({ name, weihnachten, ruhig }) {
  const satz = (verb) => (name ? `${name} ${verb}` : gross(verb));
  const knoepfe = new Map();
  const leiste = $('leiste');

  KOMMANDOS.forEach((k, i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = k.breit ? 'schild schild-breit' : 'schild';
    b.dataset.tu = k.name;
    b.setAttribute('aria-pressed', 'false');
    b.setAttribute('aria-keyshortcuts', String((i + 1) % 10));
    b.innerHTML = `${SYMBOLE[k.name]}<span>${k.text}</span>`;
    leiste.append(b);
    knoepfe.set(k.name, b);
  });

  $('hinweis').insertAdjacentHTML('afterbegin', ZEICHEN.hand);
  $('spur').innerHTML = Array.from({ length: 9 }, () => `<i>${PFOTE_VOLL}</i>`).join('');
  $('foto-zu').insertAdjacentHTML('afterbegin', ZEICHEN.zu);

  // Texte je nach Jahreszeit und Name
  $('gruss').textContent = weihnachten ? 'Frohe Weihnachten, liebe Oma!' : 'Schön, dass du da bist, liebe Oma!';
  $('widmung').textContent = `Damit du ${name || 'deinen Liebling'} immer bei dir hast, auch wenn du unterwegs bist.`;
  $('los').textContent = name ? `Zu ${name}` : 'Zum Hund';
  $('foto-titel').textContent = name ? `${name} im Körbchen` : 'Dein Liebling im Körbchen';
  if (name) $('buehne').setAttribute('aria-label', `${name} als 3D-Modell in der Stube`);

  // Karte
  const karte = $('karte');
  const spur = [...$('spur').children];
  let offen = false;

  // Herzen: fester Vorrat, damit beim Streicheln nichts neu angelegt wird
  const herzen = Array.from({ length: ruhig ? 2 : 14 }, () => {
    const el = document.createElement('span');
    el.className = 'herz';
    el.innerHTML = HERZ;
    $('herzen').append(el);
    return el;
  });
  let hinweisUhr = 0;
  let herzNr = 0;
  let herzZeit = 0;

  // Foto
  const dialog = $('foto');
  dialog.addEventListener('click', (e) => {
    if (e.target === dialog || e.target.closest('#foto-zu')) dialog.close();
  });

  const schalter = { ton: $('s-ton'), licht: $('s-licht'), deko: $('s-deko'), foto: $('s-foto') };
  const schalterSetzen = (el, zeichen, text, titel, an) => {
    el.innerHTML = `${ZEICHEN[zeichen]}<span>${text}</span>`;
    el.title = titel;
    if (an !== undefined) el.setAttribute('aria-pressed', String(an));
  };
  schalterSetzen(schalter.foto, 'bild', 'Foto', 'Das echte Foto ansehen');

  return {
    knoepfe,
    schalter,
    satz,
    get offen() { return offen; },
    get dialogOffen() { return dialog.open; },

    fortschritt(p) {
      const v = Math.min(Math.max(Number(p) || 0, 0), 1);
      const pz = Math.round(v * 100);
      spur.forEach((el, i) => el.classList.toggle('da', v * spur.length >= i + 0.99));
      $('spur').setAttribute('aria-valuenow', String(pz));
      $('stand').textContent = `${name || 'Der Hund'} ist unterwegs: ${pz} %`;
    },
    hundDa() {
      this.fortschritt(1);
      $('stand').textContent = `${name || 'Der Hund'} ist da.`;
      $('los').disabled = false;
      if (!offen) $('los').focus({ preventScroll: true });
    },
    karteZurueck() {
      $('los').disabled = true;
      this.fortschritt(0);
    },
    oeffnen(sofort) {
      if (offen) return;
      offen = true;
      document.body.classList.add('offen');
      $('seite').inert = false;
      if (sofort || ruhig) {
        karte.hidden = true;
      } else {
        karte.classList.add('weg');
        setTimeout(() => { karte.hidden = true; }, 750);
      }
    },

    aktiv(n) {
      knoepfe.forEach((b, k) => b.setAttribute('aria-pressed', String(k === n)));
      const k = KOMMANDOS.find((x) => x.name === n);
      if (k) this.sagen(satz(k.satz));
    },
    sagen(t) {
      const z = $('zeile');
      if (z.textContent !== t) z.textContent = t;
    },
    /** Verschwindet nach einigen Sekunden von selbst, damit er den Hund nicht verdeckt */
    hinweis(an) {
      clearTimeout(hinweisUhr);
      $('hinweis').hidden = !an;
      if (an) hinweisUhr = setTimeout(() => { $('hinweis').hidden = true; }, 8000);
    },

    herz(x, y) {
      const jetzt = performance.now();
      if (jetzt - herzZeit < (ruhig ? 1500 : 210)) return;
      herzZeit = jetzt;
      const el = herzen[herzNr++ % herzen.length];
      const seite = (Math.random() - 0.5) * 46;
      const mass = 0.75 + Math.random() * 0.5;
      el.getAnimations().forEach((a) => a.cancel());
      const ort = (dx, dy, m) => `translate(${x + dx - 13}px, ${y + dy - 30}px) scale(${m})`;
      el.animate(
        ruhig
          ? [{ opacity: 0, transform: ort(0, 0, 1) }, { opacity: 1, transform: ort(0, 0, 1) }, { opacity: 0, transform: ort(0, 0, 1) }]
          : [
              { opacity: 0, transform: ort(0, 0, 0.3) },
              { opacity: 1, transform: ort(seite * 0.3, -26, mass), offset: 0.22 },
              { opacity: 0, transform: ort(seite, -120, mass * 0.9) },
            ],
        { duration: 1500, easing: 'cubic-bezier(.2,.6,.4,1)' },
      );
    },

    fotoZeigen() {
      if (!dialog.open) dialog.showModal();
    },

    tonZeigen(an) { schalterSetzen(schalter.ton, an ? 'tonAn' : 'tonAus', 'Ton', an ? 'Ton ausschalten' : 'Ton einschalten', an); },
    lichtZeigen(nacht, eigen) {
      schalterSetzen(schalter.licht, nacht ? 'mond' : 'sonne', 'Licht', eigen ? 'Licht wieder nach der Uhr' : nacht ? 'Tag machen' : 'Nacht machen', eigen);
    },
    dekoZeigen(an) { schalterSetzen(schalter.deko, an ? 'baum' : 'baumAus', 'Deko', an ? 'Weihnachtsdeko wegräumen' : 'Weihnachtsdeko aufhängen', an); },

    fehler(text, nochmal) {
      const f = $('fehler');
      $('fehler-text').textContent = text;
      f.hidden = false;
      karte.hidden = true;
      const b = $('nochmal');
      b.onclick = () => { f.hidden = true; if (!offen) karte.hidden = false; nochmal(); };
      b.focus({ preventScroll: true });
    },
    pause(an) { $('pause').hidden = !an; },

    /** Höhe der Leisten in px, damit die Kamera drumherum rahmt */
    raender() {
      const u = $('unten').offsetHeight;
      return { oben: $('oben').offsetHeight, unten: u };
    },
  };
}

// Three phases: cover -> film -> reveal. The film needs a tap because iOS blocks sound otherwise.
// After the reveal Knister walks out of the picture into the app: walk.js.
import * as walk from './walk.js';

const body = document.body;
const film = document.getElementById('film');
const reveal = document.getElementById('reveal');
const skip = document.getElementById('skip');
let skipTimer;

function phase(name) {
  walk.reset();
  body.dataset.phase = name;
  reveal.hidden = name !== 'reveal';
  document.getElementById('qr').hidden = name !== 'reveal';
  clearTimeout(skipTimer);
  skip.hidden = true;
  if (name === 'film') skipTimer = setTimeout(() => { skip.hidden = false; }, 6000);
  if (name === 'reveal') {
    document.getElementById('reveal-title').focus({ preventScroll: true });
    walk.show();
  }
}

async function start() {
  phase('film');
  window.scrollTo(0, 0);
  film.currentTime = 0;
  try {
    await film.play();
  } catch {
    showReveal(); // never leave him on a dead screen
  }
}

function showReveal() {
  film.pause();
  // Hold the last calm close-up behind the text.
  if (Number.isFinite(film.duration) && !film.ended) film.currentTime = Math.max(0, film.duration - 0.05);
  phase('reveal');
}

// The film has priority: the walk is loaded once enough of it is there, at the latest after 12 seconds.
function loadAhead() {
  const { buffered, currentTime, duration } = film;
  const end = buffered.length ? buffered.end(buffered.length - 1) : 0;
  if (currentTime < 1 || (currentTime < 12 && end < Math.min(duration, currentTime + 10))) return;
  film.removeEventListener('timeupdate', loadAhead);
  walk.load();
}

document.getElementById('play').addEventListener('click', start);
document.getElementById('again').addEventListener('click', start);
document.getElementById('wake').addEventListener('click', (e) => {
  if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // new tab and the like stay a normal link
  e.preventDefault();
  walk.go();
});
skip.addEventListener('click', showReveal);
film.addEventListener('ended', showReveal);
film.addEventListener('timeupdate', loadAhead);
film.querySelector('source').addEventListener('error', () => { if (body.dataset.phase === 'film') showReveal(); });
// Back from the app: Safari shows the page as it was left, so tidy up.
window.addEventListener('pageshow', (e) => { if (e.persisted && 'walk' in document.documentElement.dataset) phase('reveal'); });

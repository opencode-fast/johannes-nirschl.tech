// Three phases: cover -> film -> reveal. The film needs a tap because iOS blocks sound otherwise.
const body = document.body;
const film = document.getElementById('film');
const reveal = document.getElementById('reveal');
const skip = document.getElementById('skip');
let skipTimer;

function phase(name) {
  body.dataset.phase = name;
  reveal.hidden = name !== 'reveal';
  document.getElementById('qr').hidden = name !== 'reveal';
  clearTimeout(skipTimer);
  skip.hidden = true;
  if (name === 'film') skipTimer = setTimeout(() => { skip.hidden = false; }, 6000);
  if (name === 'reveal') document.getElementById('reveal-title').focus({ preventScroll: true });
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

document.getElementById('play').addEventListener('click', start);
document.getElementById('again').addEventListener('click', start);
skip.addEventListener('click', showReveal);
film.addEventListener('ended', showReveal);
film.querySelector('source').addEventListener('error', () => { if (body.dataset.phase === 'film') showReveal(); });

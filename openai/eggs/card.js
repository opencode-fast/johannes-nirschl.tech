// Quote cards and easter-egg toasts. Self-contained: injects its own stylesheet and layer.
const link = document.createElement('link')
link.rel = 'stylesheet'
link.href = new URL('./eggs.css', import.meta.url).href
document.head.append(link)

const layer = document.createElement('div')
layer.id = 'eggs'
layer.setAttribute('aria-live', 'polite')
document.body.append(layer)

let quoteCard = null,
  quoteTimer = 0

// A real quote, always with name, occasion and a link to the report. Returns a handle the
// voice uses to embed the official recording (`slot`) and to switch the card to the exact
// words of that recording once it plays (`real`).
export function showQuote(q, { seconds = 7, label = 'ON THE RECORD' } = {}) {
  clearTimeout(quoteTimer)
  quoteCard?.remove()
  const card = document.createElement('figure')
  card.className = 'quote-card'
  card.innerHTML =
    '<small></small><blockquote></blockquote><div class="clip-slot"></div><figcaption><b></b><span></span> <a target="_blank" rel="noopener noreferrer">source</a></figcaption>'
  const $ = (selector) => card.querySelector(selector)
  $('small').textContent = label
  $('blockquote').textContent = '“' + q.text + '”'
  $('b').textContent = q.who
  $('span').textContent = ' · ' + q.when
  $('a').href = q.source
  layer.append(card)
  quoteCard = card
  const clip = q.clip
  const hold = clip ? Math.max(seconds, clip.end - clip.start + 8) : seconds
  quoteTimer = setTimeout(() => dismiss(card), hold * 1000)
  return {
    slot: $('.clip-slot'),
    real() {
      if (!clip) return
      card.classList.add('is-real')
      $('small').textContent = '● REAL RECORDING  ·  ' + label
      $('blockquote').textContent = '“' + clip.said + '”'
      $('span').textContent = ' · ' + clip.when
      $('a').textContent = 'watch on ' + clip.channel
      $('a').href = `https://www.youtube.com/watch?v=${clip.video}&t=${Math.floor(clip.start)}s`
    },
    done() {
      if (quoteCard !== card) return
      clearTimeout(quoteTimer)
      quoteTimer = setTimeout(() => dismiss(card), 1500)
    },
  }
}

// A joke or egg unlock: clearly the game talking, never attributed to a real person.
export function toast(title, line = '', seconds = 3.6) {
  const el = document.createElement('div')
  el.className = 'egg-toast'
  el.innerHTML = '<b></b><span></span>'
  el.querySelector('b').textContent = title
  el.querySelector('span').textContent = line
  layer.append(el)
  setTimeout(() => dismiss(el), seconds * 1000)
}

// Screen changes wipe old cards so they never cover a cut scene.
export function clearCards() {
  clearTimeout(quoteTimer)
  for (const el of layer.children) dismiss(el)
  quoteCard = null
}

function dismiss(el) {
  el.classList.add('out')
  setTimeout(() => el.remove(), 400)
}

export function flash(className, seconds = 4) {
  document.body.classList.add(className)
  setTimeout(() => document.body.classList.remove(className), seconds * 1000)
}

// The best closing price is kept in this browser only, like the settings.
const storageKey = 'ai-ceo.best.v1'

// Saves the price if it beats the stored best and returns the line for the results panel.
export function recordClose(price) {
  let best = null
  try {
    const saved = Number(localStorage.getItem(storageKey))
    if (saved > 0) best = saved
    if (best === null || price > best) localStorage.setItem(storageKey, String(price))
  } catch {
    return ''
  }
  if (best === null) return ''
  return price > best ? 'New best close' : 'Best close $' + best.toFixed(2)
}

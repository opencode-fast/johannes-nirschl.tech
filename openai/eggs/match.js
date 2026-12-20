// Recognises typed words and key sequences. Pure, so it runs under node:test.
const KONAMI = ['arrowup', 'arrowup', 'arrowdown', 'arrowdown', 'arrowleft', 'arrowright', 'arrowleft', 'arrowright', 'b', 'a']

export function createMatcher(words) {
  const longest = Math.max(KONAMI.length, ...words.map((w) => w.length))
  let keys = []
  return function press(key) {
    keys.push(key.toLowerCase())
    if (keys.length > longest) keys = keys.slice(-longest)
    if (keys.slice(-KONAMI.length).join() === KONAMI.join()) {
      keys = []
      return 'konami'
    }
    const typed = keys.filter((k) => k.length === 1).join('')
    const hit = words.find((w) => typed.endsWith(w))
    if (hit) keys = []
    return hit ?? null
  }
}

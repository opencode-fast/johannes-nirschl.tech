const defaults = { intro: true, classicCar: false, music: true, voice: true, sensitivity: 1 }
const storageKey = 'ai-ceo.settings.v1'
export const settings = { ...defaults }
try {
  const saved = JSON.parse(localStorage.getItem(storageKey))
  for (const key of Object.keys(defaults)) {
    if (typeof saved?.[key] === typeof defaults[key]) settings[key] = saved[key]
  }
  settings.sensitivity = Math.max(0.5, Math.min(1.5, settings.sensitivity))
} catch {
  // Browser storage is optional.
}

export function mountSettings() {
  const dialog = document.querySelector('#preferences')
  const form = dialog.querySelector('form')
  document.querySelector('#settings').onclick = () => dialog.showModal()
  for (const [key, value] of Object.entries(settings)) {
    const input = form.elements.namedItem(key)
    const toggle = input.type === 'checkbox'
    if (toggle) input.checked = value
    else input.value = value
    input.oninput = () => {
      settings[key] = toggle ? input.checked : input.valueAsNumber
      try {
        localStorage.setItem(storageKey, JSON.stringify(settings))
      } catch {}
    }
  }
}

const cues = {
  pose: [
    'Keynote rehearsal',
    'Strike the pose before the wall hits.',
    'M4 10l5-6 3 3 3-3 5 6-2 2-2-2v10H8V10l-2 2zM12 7v13',
  ],
  ram: [
    'Memory shortage',
    'Run in place to catch the RAM couriers.',
    'M7.5 9.5C7 6.2 9.2 3.8 12.2 3.8c2.8 0 4.8 2 4.5 5.2M8.2 7.2c1.4-1.4 3.5-1.6 5.4-.6 1.2.6 2.1.3 2.7-.4M8 9.5v2.3a4 4 0 0 0 8 0V9.5M4.5 21c.6-3.6 3.5-5.5 7.5-5.5s6.9 1.9 7.5 5.5M10.3 10.7h.01M13.7 10.7h.01',
  ],
  audit: [
    'Alignment Tightrope',
    'Can you ship fast and keep your safety promises?',
    'M12 1v22M1 12h22M4 4l16 16M20 4 4 20M2 8l20 8M16 2 8 22M8 2l8 20M2 16l20-8',
  ],
}
const tag = document.querySelector('#gate')
const caption = document.querySelector('#briefing')
const label = document.createElement('span')
const icon = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
icon.setAttribute('viewBox', '0 0 24 24')
Object.assign(icon.style, {
  width: '22px',
  height: '22px',
  verticalAlign: '-4px',
  marginRight: '8px',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: '2',
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
})
const path = document.createElementNS(icon.namespaceURI, 'path')
icon.append(path)
tag.append(icon, label)
export function gateLabel(gate, distance) {
  const cue = cues[gate?.id]
  path.setAttribute('d', cue?.[2] ?? 'M5 22V2h15l-4 5 4 5H5')
  if (gate?.id === 'audit') {
    const pulse = 0.5 + 0.5 * Math.sin(performance.now() * 0.012)
    const neon = pulse > 0.5 ? '#fc76ff' : '#ff7a3d'
    icon.style.color = neon
    icon.style.filter = `drop-shadow(0 0 ${4 + pulse * 8}px ${neon})`
    icon.style.transform = `scale(${1 + pulse * 0.14})`
  } else {
    icon.style.color = ''
    icon.style.filter = ''
    icon.style.transform = ''
  }
  label.textContent = (gate?.name ?? 'Finish') + '  ·  ' + Math.ceil(distance) + ' m'
}
export function brief(gate) {
  const [chapter, objective] = cues[gate.id]
  caption.innerHTML = '<small></small><h2></h2><p></p>'
  caption.querySelector('small').textContent = chapter
  caption.querySelector('small').style.color = gate.color
  caption.querySelector('h2').textContent = gate.name
  caption.querySelector('p').textContent = objective
}

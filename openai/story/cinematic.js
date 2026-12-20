import { intro, INTRO_END } from './script.js'

const clamp = (x) => Math.min(1, Math.max(0, x))
const smooth = (x) => clamp(x) ** 2 * (3 - 2 * clamp(x))
const byId = (id) => document.getElementById(id)
const at = Object.fromEntries(intro.map((c) => [c.id, c.time]))

export function titles() {
  const news = document.createElement('div')
  news.id = 'news'
  news.innerHTML = `
    <div id="quote">
      <small>NVDA &nbsp; / &nbsp; INTRADAY</small>
      <b id="quoteValue"></b>
      <svg viewBox="0 0 800 200" preserveAspectRatio="none" aria-hidden="true">
        <path stroke-dasharray="3 7" d="M0 50H800M0 100H800M0 150H800"/>
        <polyline id="plunge" pathLength="1" stroke-dasharray="1" stroke-width="5"/>
      </svg>
    </div>
    <article id="paper">
      <div>The Silicon Times</div>
      <small>EXTRA EDITION &nbsp; ✦ &nbsp; MARKETS IN FREE FALL</small>
      <b>Jacket turns down CEO job</b>
      <p>Jensen’s jacket cites “a lack of pockets deep enough.”</p>
      <div class="columns">The board voted unanimously to give the jacket full control. Its only comment came through a dry cleaner. Shares briefly rallied on news that a human had also applied.</div>
    </article>
    <div id="call"><small>● LIVE</small><strong>Board Chair</strong></div>
    <div id="eyelids"></div>
    <div id="destination">NEXT STOP &nbsp; ▸ &nbsp; NVDA</div>`
  byId('intro').prepend(news)
  const prices = [
    194, 192, 196, 188, 191, 184, 189, 180, 185, 183, 187, 172, 168, 173, 136, 149, 134, 126, 133, 109,
    113, 102, 100,
  ]
  const line = byId('plunge')
  const points = prices.map((v, i) => [(i * 800) / (prices.length - 1), 200 - (v - 95) * 1.9])
  line.setAttribute('points', points.map((p) => p.join(',')).join(' '))
  const lengths = points.map(([x, y], i) =>
    i ? Math.hypot(x - points[i - 1][0], y - points[i - 1][1]) : 0,
  )
  const total = lengths.reduce((sum, n) => sum + n)
  return (time, index) => {
    const cue = intro[index]
    const t = time - cue.time
    if (news.dataset.shot !== cue.id) {
      news.dataset.shot = cue.id
      byId('stamp').textContent = cue.label
      byId('line').textContent = cue.text
      document.body.classList.toggle('awake', time >= at.wake)
    }
    if (cue.id === 'crash') {
      const f = clamp(t / 4.15) * (prices.length - 1)
      const i = Math.min(prices.length - 2, Math.floor(f))
      const value = prices[i] + (prices[i + 1] - prices[i]) * (f - i)
      line.style.strokeDashoffset =
        1 - (lengths.slice(0, i + 1).reduce((a, b) => a + b) + (f - i) * lengths[i + 1]) / total
      byId('quoteValue').textContent =
        '$' + value.toFixed(2) + '   ' + ((100 * value) / prices[0] - 100).toFixed(2) + '%'
    }
    if (cue.id === 'paper')
      byId('paper').style.transform =
        'scale(' + (0.8 + 0.18 * smooth(t / 0.35) + t * 0.014) + ') rotate(' + (-6 + t * 0.9) + 'deg)'
    if (cue.id === 'wake') {
      const open = smooth(t / 1.6) * (1 - 0.96 * Math.exp(-((t - 0.97) ** 2) / 0.022))
      byId('eyelids').style.setProperty('--open', open * 65 + '%')
    }
    byId('intro').style.opacity = clamp((INTRO_END - time) / 0.7)
  }
}

export function createDirector({
  camera,
  scene,
  bus,
  car,
  road,
  city,
  chart,
  update,
  chair,
  cabin,
  room,
  stand,
  pose,
}) {
  camera.add(cabin)
  scene.add(camera)
  return {
    shoot(time, run) {
      const narrow = camera.aspect < 0.9
      cabin.visible = time >= at.wake && time < at.flight
      bus.visible = time >= at.flight
      chart.visible = time < at.paper || cabin.visible
      road.visible = time >= at.flight
      car.visible = time >= at.drop
      city.position.set(0, 0, time * 0.9)
      chart.position.y = -1
      room.visible = time >= at.paper && time < at.wake
      if (time >= at.paper && time < at.call) {
        const t = time - at.paper
        stand.visible = true
        stand.rotation.y = 0.33
        const zoom = (narrow ? 2.03 : 1.51) - 0.21 * smooth(t / 4.8)
        stand.position.x = narrow ? 0 : -0.214 * camera.aspect * zoom
        camera.position.set(0.15 - 0.06 * t, narrow ? 1.13 : 1.28, zoom)
        camera.lookAt(0, narrow ? 1.13 : 1.22, 0)
      } else if (time >= at.call && time < at.wake) {
        const t = time - at.call
        pose(t, true)
        chair.visible = true
        chair.rotation.y = -0.12
        chair.position.set(0, 0, 0)
        camera.position.set(0.13 - 0.04 * t, 1.57, 1.48 - 0.13 * t)
        camera.lookAt(0, 1.51, 0)
      } else if (time < at.wake) {
        camera.position.set(0, 1, 16 - time)
        camera.rotation.set(0.05 - time * 0.022, -0.15 + time * 0.028, -0.07 + time * 0.015)
      } else if (cabin.visible) {
        const t = time - at.wake
        cabin.position.y = -0.024 * Math.cos(2 * t)
        cabin.rotation.x = 0.18 * (1 - smooth(t / 2.3))
        camera.position.set(0, 6, 16 - t * 4)
        camera.rotation.set(
          0.18 - 0.35 * smooth(t / 2),
          Math.sin(t * 2) * 0.036,
          0.15 * (1 - smooth(t / 2)) + 0.012 * Math.sin(7 * t),
        )
        city.position.y = 3 + t * 2
      } else {
        const t = time - at.flight
        const descend = smooth(t / 5.15)
        const launch = smooth((time - at.drop) / 2.8)
        const impact = Math.max(0, t - 5.15)
        const bounce = 0.38 * Math.sin(impact * 11) * Math.exp(-impact * 3)
        update(run, time)
        road.rotation.x = 0
        bus.scale.setScalar(1)
        bus.rotation.set(
          0.08 * (1 - descend) - launch * 0.24,
          Math.PI - 0.3 * (1 - descend),
          0.12 * (1 - descend) + launch * 0.14,
        )
        bus.position.set(
          5 * (1 - descend) - launch * 14,
          5.87 + 10 * (1 - descend) + bounce + launch * 16,
          -8 + 9 * (1 - descend) - launch * 33,
        )
        const side = smooth(t / 5.9)
        const angle = 2.19 * (1 - side) + 0.49 * (1 - launch)
        const radius = (narrow ? 32 : 23) - launch * (narrow ? 21.2 : 12.2)
        camera.position.set(
          Math.sin(angle) * radius,
          6.1 + 10 * (1 - descend) + bounce,
          Math.cos(angle) * radius - 6 * (1 - launch),
        )
        const focus = 5.2 + 9.5 * (1 - descend)
        camera.lookAt(
          bus.position.x * (1 - launch),
          focus * (1 - launch) + launch * (2.5 + 1.97 * smooth((time - 24.8) / 1)),
          bus.position.z * (1 - launch) ** 4,
        )
        car.rotation.set(0, 0, 0)
        car.position.set(
          0,
          0.04 + Math.max(0, 1 - (time - at.drop) * 4),
          -2 * (1 - smooth((time - at.drop) / 0.9)),
        )
        city.position.y = -5
      }
    },
  }
}

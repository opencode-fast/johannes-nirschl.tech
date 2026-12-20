import { challenge } from '../game/challenges.js'

export function mountChallenge(root, id) {
  const game = challenge(id)
  const { task } = game
  root.innerHTML = `
    <div class="quest">
      <small></small>
      <h2></h2>
      <p class="hint"></p>
      <canvas width="600" height="228"></canvas>
      <div class="countdown"></div>
      <strong class="status"></strong>
      <p class="prompt"></p>
      <div class="answers"></div>
    </div>`
  const get = (selector) => root.querySelector(selector)
  const ctx = get('canvas').getContext('2d')
  get('small').textContent = task.host
  get('h2').textContent = task.title
  get('.hint').textContent = task.hint
  task.choices.forEach((text, i) => {
    const choice = document.createElement('button')
    choice.textContent = i + 1 + ' · ' + text
    choice.onclick = () => game.input(i)
    get('.answers').append(choice)
  })
  return {
    input: game.input,
    tick(dt, frame, time) {
      const done = game.update(dt, frame)
      if (done !== null) return done
      ctx.clearRect(0, 0, 600, 228)
      ctx.save()
      task.draw(ctx, time, game.ratio)
      ctx.restore()
      get('.countdown').style.transform = 'scaleX(' + game.ratio + ')'
      const f = game.feedback
      get('.status').textContent = task.score
      get('.prompt').textContent = f
        ? (f.ok ? '✓  ' : '✗  ') + (f.reason ?? (f.ok ? 'Cleared!' : 'Missed!'))
        : task.prompt
      get('.prompt').style.color = f ? (f.ok ? '#deff40' : '#ff8293') : ''
      for (const button of get('.answers').children) button.disabled = !!f
      return null
    },
  }
}

import { wall } from '../quests/wall/index.js'
import { ram } from '../quests/ram/index.js'
import { audit } from '../quests/audit/index.js'

const factories = { pose: wall, ram, audit }

// The same state machine handles gestures, button clicks, timeouts and feedback.
export function challenge(id) {
  const task = factories[id]()
  let left = task.limit,
    feedback = null,
    delay = 0
  function evaluate(result) {
    if (!result) return
    if (result.ok) task.correct = (task.correct ?? 0) + 1
    feedback = result
    delay = id === 'audit' ? 1.75 : 0.8
  }
  return {
    task,
    get feedback() {
      return feedback
    },
    get ratio() {
      return Math.max(0, left / task.limit)
    },
    input(index) {
      if (!feedback && index >= 0 && index < task.choices.length) evaluate(task.input(index))
    },
    update(dt, frame) {
      if (feedback) {
        delay -= dt
        if (delay <= 0) {
          left = task.limit
          feedback = null
          return task.advance()
        }
      } else {
        left -= dt
        evaluate(left <= 0 ? { ok: false, reason: 'Time’s up!' } : task.sense(frame, dt))
      }
      return null
    },
  }
}

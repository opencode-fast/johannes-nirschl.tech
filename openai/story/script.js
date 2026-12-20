export const intro = [
  {
    time: 0,
    id: 'crash',
    label: '09:30:00  /  OPENING BELL',
    text: 'At nine thirty, every AI on Earth sold NVIDIA at once.',
  },
  {
    time: 4.8,
    id: 'paper',
    label: '09:30:05  /  EMERGENCY SUCCESSION',
    text: 'The board offered the job to a leather jacket. It declined.',
  },
  {
    time: 9.6,
    id: 'call',
    label: 'UNKNOWN CALLER  /  HUMAN RESOURCES',
    text: 'You applied for the position of CEO. Fight for your survival!',
  },
  {
    time: 13.8,
    id: 'wake',
    label: '30,000 FT  /  EXECUTIVE SHUTTLE',
    text: 'Wake up. You missed orientation.',
  },
  {
    time: 17,
    id: 'flight',
    label: 'FINAL INTERVIEW  /  NVDA',
    text: 'Catch the gold tokens. Win the gates. Get us back to a hundred dollars.',
  },
  {
    time: 22.7,
    id: 'drop',
    label: 'COMPANY VEHICLE  /  APPROVED',
    text: 'We had to cut the car budget.',
  },
]
export const INTRO_END = 25.8
export function ending(run) {
  const wins = run.outcomes.filter((o) => o === 'won').length
  if (run.price >= 100)
    return ['You’re hired.', 'You saved the stock. HR has approved a second wheel for your desk.']
  if (wins || run.count >= 20)
    return ['Acting CEO', 'The board liked your speed. Your compensation is entirely in tokens.']
  return ['Back to intern.', 'The board went with a spreadsheet. Your ride home leaves in five minutes.']
}

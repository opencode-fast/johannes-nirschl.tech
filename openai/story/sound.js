// Facade kept for main.js. The music, effects, voice, quotes and easter eggs live in
// ../audio/ (engine, music, sfx, voice, director) and ../eggs/. All audio is synthesised
// in the browser; nothing is streamed or sampled.
export { beep, narrate, soundtrack, toggleMute } from '../audio/director.js'

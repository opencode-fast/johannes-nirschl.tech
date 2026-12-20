// Plays a quote from its official recording: the speaker's or organiser's own YouTube
// upload, embedded with the IFrame API from the start to the end second of the quote.
// Nothing is downloaded or re-hosted. YouTube's terms require the player to stay visible
// (at least 200 × 200 px), so it sits inside the quote card while it plays.
// Offline, blocked, embedding refused or an ad first: onFail runs and the narrator reads it.
// `waitFor` (a promise) holds playback: the player loads meanwhile, so it starts quickly.
const API = 'https://www.youtube.com/iframe_api'
// Buffering a seek into a long video can take several seconds.
const START_TIMEOUT = 12000
let api = null

function loadApi() {
  if (window.YT?.Player) return Promise.resolve()
  api ??= new Promise((resolve, reject) => {
    const previous = window.onYouTubeIframeAPIReady
    window.onYouTubeIframeAPIReady = () => {
      previous?.()
      resolve()
    }
    const script = document.createElement('script')
    script.src = API
    script.async = true
    script.onerror = () => {
      api = null
      reject(new Error('YouTube API unavailable'))
    }
    document.head.append(script)
    setTimeout(() => reject(new Error('YouTube API timeout')), START_TIMEOUT)
  })
  return api
}

// Fetch the player script early (first click) so a quote starts on time.
export function warmOfficial() {
  if (navigator.onLine) loadApi().catch(() => {})
}

export const watchUrl = (clip) => `https://www.youtube.com/watch?v=${clip.video}&t=${Math.floor(clip.start)}s`

export function playOfficial(clip, slot, { waitFor, onStart = () => {}, onEnd = () => {}, onFail = () => {} } = {}) {
  let ready = null,
    go = false,
    player = null,
    started = false,
    finished = false,
    watch = 0,
    guard = 0
  const host = document.createElement('div')
  slot.append(host)

  function finish(ok) {
    if (finished) return
    finished = true
    clearInterval(watch)
    clearTimeout(guard)
    try {
      player?.destroy()
    } catch {}
    host.remove()
    ok ? onEnd() : onFail()
  }

  if (!navigator.onLine) {
    queueMicrotask(() => finish(false))
    return { stop: () => finish(true) }
  }

  loadApi()
    .then(() => {
      if (finished) return
      player = new window.YT.Player(host, {
        host: 'https://www.youtube-nocookie.com',
        width: 300,
        height: 200,
        videoId: clip.video,
        playerVars: {
          start: Math.floor(clip.start),
          end: Math.ceil(clip.end),
          autoplay: 0,
          controls: 0,
          disablekb: 1,
          fs: 0,
          rel: 0,
          playsinline: 1,
          iv_load_policy: 3,
          origin: location.origin,
        },
        events: {
          onReady: (e) => {
            ready = e.target
            if (go) start(ready)
            else {
              // Buffer silently while the narrator talks.
              ready.mute()
              ready.playVideo()
            }
          },
          onStateChange: (e) => {
            if (e.data === window.YT.PlayerState.ENDED && started) finish(true)
          },
          onError: () => finish(false),
        },
      })
      // Count it as started only once the quote itself is playing (not an ad).
      watch = setInterval(() => {
        if (!slot.isConnected) return finish(true)
        const t = player?.getCurrentTime?.() ?? 0
        const playing = player?.getPlayerState?.() === 1
        if (!go && playing && t >= clip.start - 0.6) {
          player.pauseVideo()
          player.seekTo(clip.start, true)
        }
        if (go && !started && playing && t >= clip.start - 0.6 && t < clip.end) {
          started = true
          onStart()
        }
        if (started && t >= clip.end) finish(true)
      }, 150)
    })
    .catch(() => finish(false))

  function start(p) {
    p.seekTo(clip.start, true)
    p.unMute()
    p.setVolume(100)
    p.playVideo()
  }
  // Go once whatever comes first (the narrator) is done; the start timeout counts from here.
  Promise.resolve(waitFor).then(() => {
    if (finished) return
    go = true
    if (ready) start(ready)
    guard = setTimeout(() => {
      if (!started) finish(false)
    }, START_TIMEOUT)
  })
  return { stop: () => finish(true), get playing() {
    return started && !finished
  } }
}

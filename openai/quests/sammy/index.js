import * as THREE from '../shared/vendor/three.module.min.js'
import { createStudio, createBurstSystem } from '../shared/studio.js'
import { buildCampus } from './campus.js'
import { createPlayer } from './player.js'
import { createRunners } from './runners.js'
import { createIntroCutscene } from './cutscene.js'
import { resetRamAssetCache } from './ram.js'

export const meta = {
  id: 'sammy',
  gateId: 'ram',
  title: 'DDR5 RAM RAID',
  subtitle: 'STARGATE PLAZA · SAMMY QUEST',
  color: '#ffaa3a',
  badgeUrl: new URL('./assets/badge.jpg', import.meta.url).href,
}

const DURATION = 35
const TUTORIAL_DURATION = 3.8
const TARGET_STICKS = 8
const GB_PER_STICK = 128
const PLAYER_RADIUS = 0.68
const BASE_SPEED = 11.2
const DASH_COOLDOWN = 1.65
const DASH_DURATION = 0.40
const DASH_SPEED = 24.5
const OVERCLOCK_DURATION = 1.75
const OVERCLOCK_BONUS = 8.6

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

function shortestAngle(a) {
  let d = a
  while (d > Math.PI) d -= Math.PI * 2
  while (d < -Math.PI) d += Math.PI * 2
  return d
}

const TUTORIAL_STYLE_ID = 'sammy-tutorial-styles'

function ensureTutorialStyles() {
  if (document.getElementById(TUTORIAL_STYLE_ID)) return
  const style = document.createElement('style')
  style.id = TUTORIAL_STYLE_ID
  style.textContent = `
    .sammy-tut-overlay {
      position: absolute;
      inset: 0;
      z-index: 26;
      display: flex;
      align-items: center;
      justify-content: center;
      padding: 18px;
      pointer-events: none;
      animation: sammyTutFadeIn 0.28s cubic-bezier(0.22, 1, 0.36, 1);
    }
    @keyframes sammyTutFadeIn {
      from { opacity: 0; transform: translateY(10px) scale(0.98); }
      to { opacity: 1; transform: translateY(0) scale(1); }
    }
    .sammy-tut-card {
      pointer-events: auto;
      width: min(460px, 92vw);
      margin-top: 12vh;
      padding: 18px 20px 16px;
      border-radius: 18px;
      background: linear-gradient(160deg, rgba(10, 14, 24, 0.78), rgba(14, 18, 30, 0.68));
      border: 1px solid rgba(255, 170, 58, 0.42);
      box-shadow: 0 22px 54px rgba(0, 0, 0, 0.48), inset 0 1px 0 rgba(255, 255, 255, 0.14);
      backdrop-filter: blur(16px);
      -webkit-backdrop-filter: blur(16px);
      color: #f4f7fb;
      font-family: 'QuestBarlow', system-ui, -apple-system, sans-serif;
    }
    .sammy-tut-title {
      margin: 0;
      font-family: 'QuestCondensed', 'QuestBarlow', system-ui, sans-serif;
      font-size: 20px;
      font-weight: 800;
      letter-spacing: 0.08em;
      text-transform: uppercase;
      color: #ffbd59;
      line-height: 1.1;
    }
    .sammy-tut-sub {
      margin: 5px 0 14px;
      font-size: 13.5px;
      line-height: 1.35;
      color: rgba(244, 247, 251, 0.88);
    }
    .sammy-tut-steps {
      display: flex;
      flex-direction: column;
      gap: 9px;
      margin-bottom: 14px;
    }
    .sammy-tut-step {
      display: flex;
      align-items: center;
      gap: 11px;
      padding: 8px 10px;
      border-radius: 12px;
      background: rgba(255, 255, 255, 0.06);
      border: 1px solid rgba(255, 255, 255, 0.09);
    }
    .sammy-tut-icon {
      flex: 0 0 34px;
      width: 34px;
      height: 34px;
      border-radius: 10px;
      display: grid;
      place-items: center;
      background: rgba(255, 170, 58, 0.16);
      border: 1px solid rgba(255, 170, 58, 0.35);
      color: #ffd080;
    }
    .sammy-tut-step-body {
      min-width: 0;
      font-size: 12.5px;
      line-height: 1.3;
      color: rgba(226, 232, 240, 0.9);
    }
    .sammy-tut-step-body strong {
      display: block;
      font-family: 'QuestCondensed', 'QuestBarlow', system-ui, sans-serif;
      font-size: 13.5px;
      font-weight: 800;
      letter-spacing: 0.06em;
      color: #ffffff;
      margin-bottom: 1px;
    }
    .sammy-tut-footer {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding-top: 10px;
      border-top: 1px solid rgba(255, 255, 255, 0.1);
    }
    .sammy-tut-kb {
      font-size: 11.5px;
      color: rgba(203, 213, 225, 0.85);
      line-height: 1.25;
    }
    .sammy-tut-btn {
      flex: 0 0 auto;
      appearance: none;
      border: 1px solid rgba(255, 225, 130, 0.65);
      border-radius: 999px;
      padding: 8px 16px;
      background: linear-gradient(135deg, #ff9d2e, #ffc14d);
      color: #161006;
      font-family: 'QuestCondensed', 'QuestBarlow', system-ui, sans-serif;
      font-size: 14px;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      cursor: pointer;
      box-shadow: 0 6px 18px rgba(255, 157, 46, 0.35);
      transition: transform 0.14s ease, filter 0.14s ease;
    }
    .sammy-tut-btn:hover {
      filter: brightness(1.07);
      transform: translateY(-1px);
    }
    .sammy-tut-btn:active {
      transform: translateY(0) scale(0.98);
    }
    .sammy-tut-btn:focus-visible {
      outline: 2px solid #00f0ff;
      outline-offset: 2px;
    }
    .sammy-tut-progress {
      height: 3px;
      width: 100%;
      margin-top: 11px;
      border-radius: 999px;
      background: rgba(255, 255, 255, 0.12);
      overflow: hidden;
    }
    .sammy-tut-progress-fill {
      height: 100%;
      width: 100%;
      background: linear-gradient(90deg, #ff8c24, #ffe169);
      transform-origin: left center;
    }
  `
  document.head.appendChild(style)
}

function createTutorialOverlay(parent, onStart) {
  ensureTutorialStyles()
  const overlay = document.createElement('div')
  overlay.className = 'sammy-tut-overlay'
  overlay.innerHTML = `
    <div class="sammy-tut-card" role="dialog" aria-label="How to chase camera controls">
      <h3 class="sammy-tut-title">HOW TO CHASE (CAMERA CONTROLS)</h3>
      <p class="sammy-tut-sub">You're Sam Altman and those kids have RAM. Go get it.</p>
      <div class="sammy-tut-steps">
        <div class="sammy-tut-step">
          <div class="sammy-tut-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <circle cx="13" cy="4" r="2"/>
              <path d="M7 21l3-5 4 2 2 3"/>
              <path d="M6 12l4-2 3 2 4-1"/>
            </svg>
          </div>
          <div class="sammy-tut-step-body">
            <strong>RUN / PUMP ARMS</strong>
            Auto-locks onto the nearest kid &amp; sprints faster!
          </div>
        </div>
        <div class="sammy-tut-step">
          <div class="sammy-tut-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M5 12h14"/>
              <path d="M9 8l-4 4 4 4"/>
              <path d="M15 8l4 4-4 4"/>
            </svg>
          </div>
          <div class="sammy-tut-step-body">
            <strong>LEAN / HANDS LEFT–RIGHT</strong>
            Curve left or right to switch targets (camera follows behind you).
          </div>
        </div>
        <div class="sammy-tut-step">
          <div class="sammy-tut-icon" aria-hidden="true">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M12 19V7"/>
              <path d="M7 11l5-5 5 5"/>
              <path d="M4 5l2-2"/>
              <path d="M20 5l-2-2"/>
            </svg>
          </div>
          <div class="sammy-tut-step-body">
            <strong>RAISE BOTH HANDS</strong>
            Magnetic Dive Snatch to steal their DDR5 RAM!
          </div>
        </div>
      </div>
      <div class="sammy-tut-footer">
        <span class="sammy-tut-kb">Keyboard WASD + Space also work anytime</span>
        <button type="button" class="sammy-tut-btn">GO GET IT! (4s)</button>
      </div>
      <div class="sammy-tut-progress">
        <div class="sammy-tut-progress-fill"></div>
      </div>
    </div>
  `
  const btn = overlay.querySelector('.sammy-tut-btn')
  const fill = overlay.querySelector('.sammy-tut-progress-fill')
  const handleClick = () => onStart()
  btn.addEventListener('click', handleClick)
  parent.appendChild(overlay)

  return {
    update(remaining) {
      const clamped = Math.max(0, remaining)
      const secs = Math.max(1, Math.ceil(clamped))
      btn.textContent = `GO GET IT! (${secs}s)`
      fill.style.transform = `scaleX(${clamp(clamped / TUTORIAL_DURATION, 0, 1)})`
    },
    destroy() {
      btn.removeEventListener('click', handleClick)
      overlay.remove()
    },
  }
}

function buildBottomMeters(container) {
  const wrap = document.createElement('div')
  wrap.className = 'quest-dual-meters'
  wrap.style.width = 'min(480px, 88vw)'
  wrap.innerHTML = `
    <div class="quest-meter">
      <div class="quest-meter-head">
        <span class="sammy-cad-label" style="color:#ffaa3a">Cadence (Q / E)</span>
        <span class="sammy-cad-pct">0%</span>
      </div>
      <div class="quest-meter-bar">
        <div class="quest-meter-fill sammy-cad-fill" style="width:0%;background:linear-gradient(90deg,#ff8c24,#ffe169)"></div>
      </div>
    </div>
    <div class="quest-meter">
      <div class="quest-meter-head">
        <span class="sammy-dash-label" style="color:#00f0ff">Dash Ready</span>
        <span class="sammy-dash-pct">100%</span>
      </div>
      <div class="quest-meter-bar">
        <div class="quest-meter-fill sammy-dash-fill" style="width:100%;background:linear-gradient(90deg,#00f0ff,#42ffad)"></div>
      </div>
    </div>
  `
  container.appendChild(wrap)
  return {
    cadLabel: wrap.querySelector('.sammy-cad-label'),
    cadFill: wrap.querySelector('.sammy-cad-fill'),
    cadPct: wrap.querySelector('.sammy-cad-pct'),
    dashLabel: wrap.querySelector('.sammy-dash-label'),
    dashPct: wrap.querySelector('.sammy-dash-pct'),
    dashFill: wrap.querySelector('.sammy-dash-fill'),
  }
}

export async function startQuest({ root, studioContainer, hud, input, audio, onFinish }) {
  // Golden-hour photorealistic courtyard studio
  const studio = await createStudio(studioContainer, {
    envMode: 'sunset',
    fov: 54,
    exposure: 1.12,
    fogColor: 0xdfb28f,
    fogDensity: 0.0046,
    shadowSize: 2048,
  })
  const { scene, camera } = studio

  const campus = buildCampus(studio)
  const burst = createBurstSystem(scene, { maxParticles: 340 })
  const player = createPlayer(scene)
  const runners = createRunners(scene, campus, burst)
  const intro = createIntroCutscene(hud)

  const meters = buildBottomMeters(hud.customBottom)
  hud.setHint('WASD / Arrows Move · Space / F Dive Snatch · Tap Q / E Sprint Boost · Cam Ready')

  // State
  let rafId = 0
  let disposed = false
  let finished = false
  let phase = 'cutscene' // 'cutscene' | 'tutorial' | 'play' | 'outro'
  let tutorialTimer = 0
  let tutorialElapsed = 0
  let tutorialUi = null
  let elapsed = 0
  let timeLeft = DURATION
  let effectiveDuration = DURATION
  let camBonusGranted = false
  let camAssistActive = false
  let outroTimer = 0

  let stolen = 0
  let combo = 0
  let bestCombo = 0
  let comboTimer = 0
  let score = 0
  let peakKmh = 0

  let px = 0
  let pz = 15.0
  let pHeading = Math.PI // Face north (-Z) toward plaza & dock
  let camYaw = Math.PI   // Behind-the-back chase camera yaw (north = PI)
  let pSpeed = 0
  let dashTimer = 0
  let dashCooldown = 0
  let dashDirX = 0
  let dashDirZ = -1
  let overclockTimer = 0
  let padCooldowns = campus.boostPads.map(() => 0)

  // Alternating Q/E sprint cadence boost
  let lastTapSide = null
  let lastTapAt = -10
  let keyCadence = 0

  const camForward = new THREE.Vector3()
  const camRight = new THREE.Vector3()
  const targetCamPos = new THREE.Vector3()
  const targetCamLook = new THREE.Vector3()
  const playerWorldPos = new THREE.Vector3()

  function updateScoreHud(kmh, target = TARGET_STICKS) {
    const gb = stolen * GB_PER_STICK
    const comboStr = combo > 1 ? ` · <strong>${combo}x</strong>` : ''
    hud.setScore(
      `<strong>${gb}</strong> / ${target * GB_PER_STICK} GB (${stolen}/${target})${comboStr} · ${Math.round(kmh)} KM/H`,
    )
  }

  function removeTutorialOverlay() {
    if (tutorialUi) {
      tutorialUi.destroy()
      tutorialUi = null
    }
  }

  function enterTutorial() {
    if (phase === 'tutorial' || phase === 'play' || disposed) return
    phase = 'tutorial'
    tutorialTimer = TUTORIAL_DURATION
    tutorialElapsed = 0
    hud.setPhase('play')
    runners.scatterForPlay()
    px = 0
    pz = 15.0
    pHeading = Math.PI
    camYaw = Math.PI
    player.reset(px, pz)
    studio.setCameraImmediate(
      new THREE.Vector3(px, 6.2, pz + 10.6),
      new THREE.Vector3(px, 1.65, pz - 5.0),
    )
    updateScoreHud(0, TARGET_STICKS)
    hud.setTimer(`${DURATION.toFixed(1)}s`, 1, false)
    removeTutorialOverlay()
    tutorialUi = createTutorialOverlay(root || studioContainer, enterPlay)
    tutorialUi.update(tutorialTimer)
  }

  function enterPlay() {
    if (phase === 'play' || disposed) return
    const fromTutorial = phase === 'tutorial'
    removeTutorialOverlay()
    phase = 'play'
    camBonusGranted = false
    effectiveDuration = DURATION
    camAssistActive = false
    hud.setPhase('play')
    if (!fromTutorial) {
      runners.scatterForPlay()
    }
    px = 0
    pz = 15.0
    pHeading = Math.PI
    camYaw = Math.PI
    player.reset(px, pz)
    studio.setCameraImmediate(
      new THREE.Vector3(px, 6.2, pz + 10.6),
      new THREE.Vector3(px, 1.65, pz - 5.0),
    )
    hud.callout('RAID THE PLAZA!', '#ffaa3a', 1100)
    updateScoreHud(0, TARGET_STICKS)
  }

  hud.onSkip(() => {
    if (phase === 'cutscene') {
      intro.skip()
      enterTutorial()
    } else if (phase === 'tutorial') {
      enterPlay()
    }
  })

  // Kick off cinematic drone intro
  player.reset(0, 15.0)
  runners.scatterForIntro()
  intro.start()
  updateScoreHud(0)
  hud.setTimer(`${DURATION.toFixed(1)}s`, 1, false)

  function finishRun(won) {
    if (finished || disposed) return
    finished = true
    const finishTarget = camAssistActive ? 5 : TARGET_STICKS
    const gb = stolen * GB_PER_STICK
    const targetGb = finishTarget * GB_PER_STICK
    const bonusTime = won ? Math.round(timeLeft * 45) : 0
    const finalScore = score + bonusTime
    onFinish({
      won,
      score: finalScore,
      title: won ? `${targetGb} GB SECURED!` : 'OUT OF MEMORY!',
      headline: won
        ? 'Your server backpack is blazing RGB. Stargate Cluster lives another epoch!'
        : `Only ${gb} / ${targetGb} GB recovered before the GPU cluster paged to swap.`,
      stats: [
        { label: 'GB Hoarded', value: `${gb} / ${targetGb} GB` },
        { label: 'Sticks', value: `${stolen} / ${finishTarget}` },
        { label: 'Best Combo', value: `${bestCombo}x` },
        { label: 'Top Speed', value: `${Math.round(peakKmh)} KM/H` },
      ],
    })
  }

  let prevMs = performance.now()
  let lastTurnRate = 0
  let lastCamHint = null

  function triggerDash(dirX, dirZ, cooldownDuration = DASH_COOLDOWN) {
    if (dashCooldown > 0 || dashTimer > 0) return
    const len = Math.hypot(dirX, dirZ)
    if (len > 0.05) {
      dashDirX = dirX / len
      dashDirZ = dirZ / len
    } else {
      dashDirX = Math.sin(pHeading)
      dashDirZ = Math.cos(pHeading)
    }
    pHeading = Math.atan2(dashDirX, dashDirZ)
    dashTimer = DASH_DURATION
    dashCooldown = cooldownDuration
    audio.sfxDash()
    studio.addCameraShake(0.28)
    hud.flash('#00f0ff', 0.16, 160)
    burst.spawn(new THREE.Vector3(px, 0.9, pz), { count: 22, color: 0x00f0ff, speed: 6.5, duration: 0.45 })
  }

  function step(nowMs) {
    if (disposed) return
    rafId = requestAnimationFrame(step)
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000))
    prevMs = nowMs
    elapsed += dt

    const st = input.state()
    const pressed = input.consumePressed()

    // ── Phase 1: Skippable 2.8s Aerial Drone Intro ─────────────────────────
    if (phase === 'cutscene') {
      if (pressed.has('Space') || pressed.has('Enter')) {
        intro.skip()
        enterTutorial()
      } else {
        runners.update(dt, elapsed, player.group.position, { chaseEnabled: false })
        campus.update(dt, elapsed)
        player.update(dt, elapsed, { speed: 0, maxSpeed: 20 })
        burst.update(dt)
        if (intro.update(dt, camera)) {
          enterTutorial()
        }
      }
      studio.render()
      return
    }

    // ── Phase 1.5: Compact Hands-Free Mini-Tutorial Overlay ────────────────
    if (phase === 'tutorial') {
      tutorialElapsed += dt
      tutorialTimer -= dt
      if (tutorialUi) tutorialUi.update(tutorialTimer)

      const raiseDismiss = tutorialElapsed >= 0.3 && Boolean(st.cameraDash)
      if (tutorialTimer <= 0 || pressed.has('Space') || pressed.has('Enter') || raiseDismiss) {
        enterPlay()
        studio.render()
        return
      }
      player.group.position.set(px, 0, pz)
      player.group.rotation.y = pHeading
      runners.update(dt * 0.25, elapsed, player.group.position, { chaseEnabled: false })
      campus.update(dt, elapsed)
      player.update(dt, elapsed, { speed: 0, maxSpeed: 20 })
      burst.update(dt)
      targetCamPos.set(px - Math.sin(camYaw) * 10.6, 6.2, pz - Math.cos(camYaw) * 10.6)
      targetCamLook.set(px + Math.sin(camYaw) * 5.0, 1.65, pz + Math.cos(camYaw) * 5.0)
      studio.dampCamera(targetCamPos, targetCamLook, dt, 7.2)
      studio.render()
      return
    }

    // ── Phase 2/3: Active Chase or Tiny Victory Outro Beat ─────────────────
    const isPlaying = phase === 'play'
    const camMode = isPlaying ? Boolean(st.hasCamera) : camAssistActive
    const activeTarget = camMode ? 5 : TARGET_STICKS
    const activeDashCooldown = camMode ? 1.0 : DASH_COOLDOWN
    let hasKeyMove = false

    if (isPlaying) {
      camAssistActive = camMode
      if (camMode && !camBonusGranted) {
        camBonusGranted = true
        timeLeft += 10
        effectiveDuration += 10
        hud.callout('CAM ASSIST · 5 STICKS +10S!', '#42ffad', 1200)
        if (stolen >= activeTarget) {
          phase = 'outro'
          outroTimer = 0
          hud.callout(`BACKPACK FULL · ${activeTarget * GB_PER_STICK} GB!`, '#42ffad', 1200)
          burst.spawn(new THREE.Vector3(px, 1.5, pz), { count: 60, color: 0x42ffad, speed: 10.5, duration: 1.0, upward: 4.8 })
        }
      }

      timeLeft = Math.max(0, timeLeft - dt)
      if (timeLeft <= 0 && phase === 'play') {
        finishRun(false)
        studio.render()
        return
      }

      // Alternating Q/E sprint cadence boost
      if (pressed.has('KeyQ') && lastTapSide !== 'Q') {
        const gap = elapsed - lastTapAt
        lastTapSide = 'Q'
        lastTapAt = elapsed
        keyCadence = Math.min(1, keyCadence + (gap < 0.55 ? 0.34 : 0.22))
      } else if (pressed.has('KeyE') && lastTapSide !== 'E') {
        const gap = elapsed - lastTapAt
        lastTapSide = 'E'
        lastTapAt = elapsed
        keyCadence = Math.min(1, keyCadence + (gap < 0.55 ? 0.34 : 0.22))
      }
      const sinceTap = elapsed - lastTapAt
      if (sinceTap > 0.32) {
        keyCadence = Math.max(0, keyCadence - dt * 0.95)
      }

      // Combo decay window
      if (comboTimer > 0) {
        comboTimer -= dt
        if (comboTimer <= 0) combo = 0
      }

      // Dash & Overclock timers
      dashCooldown = Math.max(0, dashCooldown - dt)
      dashTimer = Math.max(0, dashTimer - dt)
      overclockTimer = Math.max(0, overclockTimer - dt)
      for (let i = 0; i < padCooldowns.length; i++) {
        if (padCooldowns[i] > 0) padCooldowns[i] -= dt
      }

      // Camera-relative movement direction
      camera.getWorldDirection(camForward)
      camForward.y = 0
      if (camForward.lengthSq() < 0.001) camForward.set(0, 0, -1)
      camForward.normalize()
      camRight.set(-camForward.z, 0, camForward.x)

      hasKeyMove = st.isDown('KeyW') || st.isDown('ArrowUp') || st.isDown('KeyS') || st.isDown('ArrowDown') ||
        st.isDown('KeyA') || st.isDown('ArrowLeft') || st.isDown('KeyD') || st.isDown('ArrowRight')

      let moveX = 0
      let moveZ = 0
      let desiredSpeed = 0
      const prevHeading = pHeading

      const cadenceBoost = Math.max(keyCadence, st.runSpeed)
      const sprintBonus = st.sprintKey ? 3.2 : 0
      const ocBonus = overclockTimer > 0 ? OVERCLOCK_BONUS : 0

      if (hasKeyMove) {
        moveX = camRight.x * st.moveX - camForward.x * st.moveZ
        moveZ = camRight.z * st.moveX - camForward.z * st.moveZ
        const mLen = Math.hypot(moveX, moveZ)
        if (mLen > 0.01) {
          moveX /= mLen
          moveZ /= mLen
          desiredSpeed = BASE_SPEED + cadenceBoost * 5.8 + sprintBonus + ocBonus
        }
      } else if (st.tracked) {
        // Effortless Auto-Chase + Behind-the-Back Camera Control
        if (camMode && Math.abs(st.steer) < 0.24) {
          // Strong Smart Auto-Chase Homing toward the nearest active RAM courier
          const magnetTarget = runners.findNearest(px, pz)
          if (magnetTarget) {
            const targetAng = Math.atan2(magnetTarget.x - px, magnetTarget.z - pz)
            const dAng = shortestAngle(targetAng - pHeading)
            pHeading += dAng * Math.min(1, 3.8 * dt)
          }
        } else if (Math.abs(st.steer) >= 0.24) {
          // Gentle, controlled manual steer — never spins out!
          pHeading -= st.steer * 1.45 * dt
        }
        moveX = Math.sin(pHeading)
        moveZ = Math.cos(pHeading)
        if (st.runSpeed > 0.04) {
          desiredSpeed = 11.5 + st.runSpeed * 13.0 + ocBonus
        } else if (keyCadence > 0.12) {
          desiredSpeed = 8.5 + keyCadence * 10.0 + ocBonus
        } else {
          // Effortless forward cruise so you never stall
          desiredSpeed = 7.8 + ocBonus
        }
      } else if (keyCadence > 0.12) {
        // Tapping Q/E alone still rockets forward along current facing!
        moveX = Math.sin(pHeading)
        moveZ = Math.cos(pHeading)
        desiredSpeed = 7.5 + keyCadence * 10.5 + ocBonus
      }

      // Magnetic Dive Snatch / Turbo Dash input (Space, F, or Motion Lab cameraDash)
      if (pressed.has('Space') || pressed.has('KeyF') || Boolean(st.cameraDash)) {
        let lungeX = moveX
        let lungeZ = moveZ
        const magnetRange = (camMode && !hasKeyMove) ? 9.0 : 6.5
        const dashTarget = runners.findNearest(px, pz)
        if (dashTarget) {
          const dx = dashTarget.x - px
          const dz = dashTarget.z - pz
          const dist = Math.hypot(dx, dz)
          if (dist > 0.05 && dist <= magnetRange) {
            lungeX = dx / dist
            lungeZ = dz / dist
          }
        }
        triggerDash(lungeX, lungeZ, activeDashCooldown)
      }

      if (dashTimer > 0) {
        px += dashDirX * DASH_SPEED * dt
        pz += dashDirZ * DASH_SPEED * dt
        pSpeed = DASH_SPEED
        lastTurnRate = 0
      } else {
        const accel = desiredSpeed > pSpeed ? 1 - Math.exp(-11 * dt) : 1 - Math.exp(-9 * dt)
        pSpeed += (desiredSpeed - pSpeed) * accel
        if (desiredSpeed > 0.25) {
          const targetHeading = Math.atan2(moveX, moveZ)
          const dAng = shortestAngle(targetHeading - pHeading)
          lastTurnRate = st.tracked && !hasKeyMove
            ? shortestAngle(pHeading - prevHeading) / Math.max(dt, 0.016)
            : dAng / Math.max(dt, 0.016)
          pHeading += dAng * (1 - Math.exp(-13 * dt))
          px += moveX * pSpeed * dt
          pz += moveZ * pSpeed * dt
        } else {
          lastTurnRate = 0
        }
      }

      // Resolve curved obstacle & plaza perimeter collisions cleanly
      const resolved = campus.resolveCollisions(px, pz, PLAYER_RADIUS)
      px = resolved.x
      pz = resolved.z

      // Overclock Speed Boost Pads check
      for (let i = 0; i < campus.boostPads.length; i++) {
        if (padCooldowns[i] > 0) continue
        const pad = campus.boostPads[i]
        const d = Math.hypot(px - pad.x, pz - pad.z)
        if (d <= pad.r + PLAYER_RADIUS * 0.65) {
          padCooldowns[i] = 2.6
          overclockTimer = OVERCLOCK_DURATION
          audio.sfxDash()
          studio.addCameraShake(0.24)
          hud.flash('#42ffad', 0.2, 190)
          hud.callout('OVERCLOCK!', '#00f0ff', 760)
          burst.spawn(new THREE.Vector3(pad.x, 0.5, pad.z), {
            count: 28,
            color: 0x00f0ff,
            speed: 9.0,
            duration: 0.62,
            upward: 4.0,
          })
        }
      }

      // Beat & audio intensity scales with speed and remaining urgency
      const intensity = clamp(0.45 + pSpeed / 30 + (timeLeft < 10 ? 0.35 : 0), 0.35, 1.0)
      audio.playBeat(elapsed, intensity, 'sammy')

      // Dynamic hint & live HUD meters update
      if (camMode !== lastCamHint) {
        lastCamHint = camMode
        hud.setHint(
          camMode
            ? 'CAM ASSIST (5 STICKS): Run in place · Hands steer · Raise hands to Dive Snatch'
            : 'WASD / Arrows Move · Space / F Dive Snatch · Tap Q / E Sprint Boost · Cam Ready',
        )
      }

      const cadPct = Math.round(cadenceBoost * 100)
      meters.cadLabel.textContent = camMode ? 'RUN IN PLACE (CAM · 5 STICKS)' : 'Cadence (Q / E)'
      meters.cadFill.style.width = `${cadPct}%`
      meters.cadPct.textContent = camMode ? `${(st.stepsPerSec ?? 0).toFixed(1)} steps/s` : `${cadPct}%`

      const readyRatio = dashCooldown <= 0 ? 1 : clamp(1 - dashCooldown / activeDashCooldown, 0, 1)
      meters.dashFill.style.width = `${Math.round(readyRatio * 100)}%`
      meters.dashPct.textContent = dashCooldown <= 0 ? 'READY' : `${dashCooldown.toFixed(1)}s`
      meters.dashLabel.textContent = dashTimer > 0 ? 'DIVE SNATCH!' : dashCooldown <= 0 ? 'Dash Ready (Space / F)' : 'Recharging'
      meters.dashLabel.style.color = dashCooldown <= 0 ? '#42ffad' : '#94a3b8'

      const kmh = pSpeed * 2.15
      if (kmh > peakKmh) peakKmh = kmh
      updateScoreHud(kmh, activeTarget)
      hud.setTimer(`${timeLeft.toFixed(1)}s`, clamp(timeLeft / effectiveDuration, 0, 1), timeLeft <= 8)
    } else if (phase === 'outro') {
      outroTimer += dt
      pSpeed *= Math.exp(-6 * dt)
      if (outroTimer >= 0.72) {
        finishRun(true)
      }
    }

    // Update player transform & rig
    player.group.position.set(px, 0, pz)
    player.group.rotation.y = pHeading
    playerWorldPos.set(px, 0, pz)

    const nearest = isPlaying ? runners.findNearest(px, pz) : null
    player.update(dt, elapsed, {
      speed: pSpeed,
      maxSpeed: 22,
      turnRate: lastTurnRate,
      dashing: dashTimer > 0,
      overclocked: overclockTimer > 0,
      nearestTarget: nearest ? { x: nearest.x, z: nearest.z } : null,
    })

    // Update 12 fleeing RAM couriers + snatch detection + flying arc deliveries
    const snatchRadius = camMode
      ? (dashTimer > 0 ? 5.8 : 4.2)
      : (dashTimer > 0 ? 3.7 : 2.4)
    runners.update(dt, elapsed, playerWorldPos, {
      chaseEnabled: phase === 'play',
      snatchRadius,
      speedScale: camMode ? 0.66 : 1.0,
      jukeEnabled: !camMode,
      getTargetSlotPos: () => player.getSlotWorldPos(Math.min(TARGET_STICKS - 1, Math.max(0, stolen - 1))),
      onSnatch: () => {
        if (phase !== 'play') return 0
        const slotIdx = stolen
        stolen += 1
        combo = comboTimer > 0 ? combo + 1 : 1
        comboTimer = 4.2
        if (combo > bestCombo) bestCombo = combo
        score += 200 + combo * 65

        audio.sfxPickup(combo)
        studio.addCameraShake(0.32)
        hud.flash('#ffaa3a', 0.24, 175)
        hud.callout(combo > 1 ? `+128 GB  ${combo}x!` : '+128 GB DDR5!', '#ffdd57', 850)

        if (stolen >= activeTarget) {
          phase = 'outro'
          outroTimer = 0
          hud.callout(`BACKPACK FULL · ${activeTarget * GB_PER_STICK} GB!`, '#42ffad', 1200)
          burst.spawn(new THREE.Vector3(px, 1.5, pz), { count: 60, color: 0x42ffad, speed: 10.5, duration: 1.0, upward: 4.8 })
        }
        return slotIdx
      },
      onDeliver: (slotIdx) => {
        player.addStick(typeof slotIdx === 'number' ? slotIdx : Math.max(0, stolen - 1))
      },
    })

    campus.update(dt, elapsed)
    burst.update(dt)

    // Behind-the-Back Chase Cam (camera mode) or crisp north-locked arcade cam (keyboard mode)
    if (camMode && !hasKeyMove) {
      camYaw += shortestAngle(pHeading - camYaw) * (1 - Math.exp(-4.5 * dt))
    } else if (isPlaying) {
      camYaw += shortestAngle(Math.PI - camYaw) * (1 - Math.exp(-5.0 * dt))
    }

    const camClamp = 32.0
    const rawCamX = px - Math.sin(camYaw) * 10.6
    const rawCamZ = pz - Math.cos(camYaw) * 10.6
    const clampedX = clamp(rawCamX, -camClamp, camClamp)
    const clampedZ = clamp(rawCamZ, -camClamp, camClamp)
    const wallPushLift = Math.max(0, Math.hypot(rawCamX - clampedX, rawCamZ - clampedZ)) * 0.45
    targetCamPos.set(clampedX, 6.2 + wallPushLift, clampedZ)
    targetCamLook.set(px + Math.sin(camYaw) * 5.0, 1.65, pz + Math.cos(camYaw) * 5.0)
    studio.dampCamera(targetCamPos, targetCamLook, dt, 7.2)

    // Dynamic speed / dash / overclock FOV kick!
    const targetFov = 54 + clamp((pSpeed - 8) * 0.42, 0, 6) + (dashTimer > 0 ? 7.5 : 0) + (overclockTimer > 0 ? 4.5 : 0)
    if (Math.abs(camera.fov - targetFov) > 0.05) {
      camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-10 * dt))
      camera.updateProjectionMatrix()
    }

    studio.render()
  }

  prevMs = performance.now()
  rafId = requestAnimationFrame(step)

  function dispose() {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(rafId)
    removeTutorialOverlay()
    runners.clearFlying()
    resetRamAssetCache()
    studio.dispose()
  }

  return { dispose }
}

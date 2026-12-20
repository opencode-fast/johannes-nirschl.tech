import * as THREE from '../shared/vendor/three.module.min.js'
import { createStudio, createBurstSystem } from '../shared/studio.js'
import { POSES } from './poses.js'
import { buildGtcStage } from './stage.js'
import { createJensenAvatar } from './avatar.js'
import { createCutoutWall } from './walls.js'
import { createIntroCutscene } from './cutscene.js'

export const meta = {
  id: 'jensen',
  gateId: 'pose',
  title: 'FIREWALL CUTOUT',
  subtitle: 'GTC KEYNOTE STAGE · JENSEN QUEST',
  color: '#42ffad',
  badgeUrl: new URL('./assets/badge.jpg', import.meta.url).href,
}

const TOTAL_WALLS = 5
const PASS_THRESHOLD = 3
const PLAYER_Z = 6.0
const SPAWN_Z = -34.0
const DESPAWN_Z = 15.0

function shufflePoses() {
  const list = [...POSES]
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[list[i], list[j]] = [list[j], list[i]]
  }
  return list
}

function buildPoseMatchMeter(container) {
  const wrap = document.createElement('div')
  wrap.className = 'quest-dual-meters'
  wrap.style.width = 'min(440px, 88vw)'
  wrap.style.transition = 'border-color 0.15s ease, box-shadow 0.15s ease'
  wrap.innerHTML = `
    <div class="quest-meter">
      <div class="quest-meter-head">
        <span class="jensen-match-label" style="color:#94a3b8">CAM READY · Click CAM for real-body tracking</span>
        <span class="jensen-match-pct" style="color:#94a3b8">OFF</span>
      </div>
      <div class="quest-meter-bar">
        <div class="quest-meter-fill jensen-match-fill" style="width:0%;background:linear-gradient(90deg,#36e6ff,#42ffad)"></div>
      </div>
    </div>
  `
  container.appendChild(wrap)
  return {
    wrap,
    label: wrap.querySelector('.jensen-match-label'),
    pct: wrap.querySelector('.jensen-match-pct'),
    fill: wrap.querySelector('.jensen-match-fill'),
  }
}

function buildPoseButtons(container, onSelect) {
  const buttons = new Map()
  for (const pose of POSES) {
    const btn = document.createElement('button')
    btn.type = 'button'
    btn.className = 'quest-pose-btn'
    btn.dataset.pose = pose.id
    btn.style.position = 'relative'
    btn.style.overflow = 'hidden'
    btn.innerHTML = `<kbd>${pose.keyLabel}</kbd><span>${pose.shortName}</span><span class="jensen-pose-fill" style="position:absolute;left:0;bottom:0;height:3px;width:0%;background:${pose.color};pointer-events:none;transition:width 0.08s linear;"></span>`
    btn.addEventListener('click', () => onSelect(pose.id))
    container.appendChild(btn)
    buttons.set(pose.id, {
      btn,
      fill: btn.querySelector('.jensen-pose-fill'),
      color: pose.color,
    })
  }
  return buttons
}

export async function startQuest({ studioContainer, hud, input, audio, onFinish }) {
  const studio = await createStudio(studioContainer, {
    envMode: 'keynote',
    fov: 52,
    exposure: 1.18,
    fogColor: 0x060b11,
    fogDensity: 0.013,
    shadowSize: 2048,
  })
  const { scene, camera } = studio

  const stage = buildGtcStage(studio)
  const avatar = createJensenAvatar(scene)
  const burst = createBurstSystem(scene, { maxParticles: 340 })
  const intro = createIntroCutscene(hud)

  let rafId = 0
  let disposed = false
  let finished = false
  let phase = 'cutscene' // 'cutscene' | 'play' | 'outro'
  let elapsed = 0
  let outroTimer = 0

  const deck = shufflePoses()
  let wallIdx = 0
  let activeWall = null
  const retiredWalls = []
  let wallZ = SPAWN_Z
  let wallSpeed = 10.5
  let passed = 0
  let failed = 0
  let streak = 0
  let bestStreak = 0
  let score = 0

  const targetCamPos = new THREE.Vector3(0, 3.1, 13.6)
  const targetCamLook = new THREE.Vector3(0, 1.75, 2.0)

  const matchMeter = buildPoseMatchMeter(hud.customTop)
  let lastCamHint = null

  const poseButtons = buildPoseButtons(hud.customBottom, (poseId) => {
    if (phase !== 'play') return
    audio.unlock()
    if (avatar.poseId !== poseId) {
      avatar.setPose(poseId)
      audio.sfxLock()
      syncPoseButtons()
    }
  })

  function syncPoseButtons(st = null) {
    const targetId = activeWall?.pose?.id || null
    const tracked = Boolean(st?.tracked)
    for (const [id, entry] of poseButtons.entries()) {
      entry.btn.classList.toggle('active', avatar.poseId === id)
      entry.btn.classList.toggle('target', targetId === id)
      if (tracked && typeof st.matchConfidence === 'function') {
        const conf = Math.max(0, Math.min(1, st.matchConfidence(id)))
        entry.fill.style.width = `${Math.round(conf * 100)}%`
        if (conf >= 0.5) {
          entry.btn.style.boxShadow = `0 0 18px ${entry.color}66`
        } else if (conf >= 0.28) {
          entry.btn.style.boxShadow = `0 0 10px ${entry.color}33`
        } else {
          entry.btn.style.boxShadow = ''
        }
      } else {
        entry.fill.style.width = '0%'
        entry.btn.style.boxShadow = ''
      }
    }
  }

  function updateHudScore() {
    const shownWall = Math.min(TOTAL_WALLS, wallIdx + 1)
    hud.setScore(
      `<strong>${passed}/${TOTAL_WALLS}</strong> PASSED · WALL ${shownWall}/${TOTAL_WALLS} · <strong>${score}</strong> PTS`,
    )
  }

  function spawnNextWall() {
    if (wallIdx >= TOTAL_WALLS) {
      activeWall = null
      phase = 'outro'
      outroTimer = 0
      syncPoseButtons()
      return
    }
    const pose = deck[wallIdx]
    activeWall = createCutoutWall(scene, pose, wallIdx + 1, TOTAL_WALLS)
    wallZ = SPAWN_Z
    wallSpeed = 10.2 + wallIdx * 1.35
    activeWall.group.position.z = wallZ
    updateHudScore()
    syncPoseButtons()
    hud.callout(`POSE ${wallIdx + 1}: ${pose.shortName.toUpperCase()}`, pose.color, 900)
  }

  function enterPlay() {
    if (phase === 'play' || disposed) return
    phase = 'play'
    hud.setPhase('play')
    hud.setHint('Keys 1–5 · W/A/S/D/Space · Click Pose Pills · Motion Lab Full-Body Scan')
    studio.setCameraImmediate(targetCamPos, targetCamLook)
    spawnNextWall()
  }

  hud.onSkip(() => {
    if (phase === 'cutscene') {
      intro.skip()
      enterPlay()
    }
  })

  intro.start()
  updateHudScore()
  hud.setTimer('READY', 1, false)
  syncPoseButtons()

  function finishRun() {
    if (finished || disposed) return
    finished = true
    const won = passed >= PASS_THRESHOLD
    const bonus = won ? passed * 250 : 0
    const finalScore = score + bonus
    onFinish({
      won,
      score: finalScore,
      title: won ? 'NVIDIA STOCK RALLIES!' : 'THERMAL THROTTLED!',
      headline: won
        ? `You nailed ${passed} of ${TOTAL_WALLS} GTC keynote cutouts in full leather-jacket style.`
        : `Only ${passed} of ${TOTAL_WALLS} cutouts cleared. The keynote firewall locked you out!`,
      stats: [
        { label: 'Walls Cleared', value: `${passed} / ${TOTAL_WALLS}` },
        { label: 'Best Streak', value: `${bestStreak}x` },
        { label: 'Keynote Score', value: `${finalScore}` },
      ],
    })
  }

  let prevMs = performance.now()

  function step(nowMs) {
    if (disposed) return
    rafId = requestAnimationFrame(step)
    const dt = Math.min(0.05, Math.max(0.001, (nowMs - prevMs) / 1000))
    prevMs = nowMs
    elapsed += dt

    const st = input.state()
    const pressed = input.consumePressed()

    // Phase 1: Skippable 7.5s GTC Keynote Intro
    if (phase === 'cutscene') {
      if (pressed.has('Space') || pressed.has('Enter')) {
        intro.skip()
        enterPlay()
      } else {
        stage.update(dt, elapsed)
        avatar.update(dt, elapsed)
        burst.update(dt)
        if (intro.update(dt, camera)) {
          enterPlay()
        }
      }
      studio.render()
      return
    }

    // Phase 2: Active Firewall Cutout Gameplay
    if (phase === 'play') {
      const hasCam = Boolean(st.hasCamera)
      if (hasCam !== lastCamHint) {
        lastCamHint = hasCam
        hud.setHint(
          hasCam
            ? 'Motion Lab LIVE: Strike the cutout pose with your body! (1–5 / Click also work)'
            : 'Keys 1–5 · W/A/S/D/Space · Click Pose Pills · Motion Lab Full-Body Scan',
        )
      }

      // Update live Motion Lab Pose Match Meter
      const targetPose = activeWall?.pose || null
      const targetId = targetPose?.id || null
      const targetName = targetPose?.shortName?.toUpperCase() || 'READY'
      const bodyVisible = Boolean(st.tracked || st.detectedPose || (targetId && st.matchConfidence(targetId) >= 0.35))
      if (!hasCam) {
        matchMeter.label.textContent = 'CAM READY · Click CAM for real-body tracking'
        matchMeter.label.style.color = '#94a3b8'
        matchMeter.pct.textContent = 'OFF'
        matchMeter.pct.style.color = '#94a3b8'
        matchMeter.fill.style.width = '0%'
        matchMeter.wrap.style.borderColor = 'rgba(255, 255, 255, 0.14)'
        matchMeter.wrap.style.boxShadow = 'none'
      } else if (!bodyVisible) {
        matchMeter.label.textContent = `${targetName} · STEP BACK INTO FRAME`
        matchMeter.label.style.color = '#ffdd57'
        matchMeter.pct.textContent = '0%'
        matchMeter.pct.style.color = '#ffdd57'
        matchMeter.fill.style.width = '0%'
        matchMeter.wrap.style.borderColor = 'rgba(255, 221, 87, 0.35)'
        matchMeter.wrap.style.boxShadow = 'none'
      } else {
        const conf = targetId ? Math.max(0, Math.min(1, st.matchConfidence(targetId))) : 0
        const pct = Math.round(conf * 100)
        const locked = pct >= 48
        matchMeter.label.textContent = locked ? `${targetName} · LOCKED!` : `TARGET: ${targetName}`
        matchMeter.label.style.color = locked ? '#42ffad' : '#36e6ff'
        matchMeter.pct.textContent = locked ? `LOCKED! ${pct}%` : `${pct}%`
        matchMeter.pct.style.color = locked ? '#42ffad' : '#e9eff8'
        matchMeter.fill.style.width = `${pct}%`
        matchMeter.fill.style.background = locked
          ? 'linear-gradient(90deg, #42ffad, #b8ff42)'
          : 'linear-gradient(90deg, #36e6ff, #42ffad)'
        matchMeter.wrap.style.borderColor = locked ? '#42ffad' : 'rgba(54, 230, 255, 0.4)'
        matchMeter.wrap.style.boxShadow = locked ? '0 0 22px rgba(66, 255, 173, 0.45)' : 'none'
      }

      // Check keyboard pose selection (1-5, W/A/S/D, Space)
      let requestedPose = null
      for (const pose of POSES) {
        if (pose.keys.some((k) => pressed.has(k))) {
          requestedPose = pose.id
          break
        }
      }
      // Fallback: Motion Lab pose detection (works even for crouch when wrists dip below frame)
      if (!requestedPose && bodyVisible) {
        if (targetId && st.matchConfidence(targetId) >= 0.48) {
          requestedPose = targetId
        } else if (st.detectedPose) {
          requestedPose = st.detectedPose
        }
      }

      if (requestedPose && requestedPose !== avatar.poseId) {
        avatar.setPose(requestedPose)
        audio.sfxLock()
      }
      syncPoseButtons(bodyVisible ? { ...st, tracked: true } : st)

      // Subtle live body sway on stage when Motion Lab camera is tracking.
      // With default 'XYZ' Euler order and avatar.group.rotation.y = Math.PI,
      // +rotation.z tilts the head to +X (screen right), matching mirrored steer > 0.
      const targetSwayX = st.tracked ? st.steer * 0.45 : 0
      const targetSwayRz = st.tracked ? st.steer * 0.08 : 0
      const swayK = 1 - Math.exp(-12 * dt)
      avatar.group.position.x += (targetSwayX - avatar.group.position.x) * swayK
      avatar.group.rotation.z += (targetSwayRz - avatar.group.rotation.z) * swayK

      // Advance active wall toward player
      if (activeWall) {
        const accel = 1 + Math.max(0, (wallZ - SPAWN_Z) / (PLAYER_Z - SPAWN_Z)) * 0.42
        wallZ += wallSpeed * accel * dt
        activeWall.group.position.z = wallZ

        const distLeft = Math.max(0, PLAYER_Z - wallZ)
        const totalDist = PLAYER_Z - SPAWN_Z
        const approxSec = distLeft / (wallSpeed * accel)
        hud.setTimer(`${approxSec.toFixed(1)}s`, distLeft / totalDist, approxSec <= 0.9)

        // Check collision / pass at player plane
        if (wallZ >= PLAYER_Z - 0.3) {
          const targetId = activeWall.pose.id
          const camMatch = bodyVisible && st.matchConfidence(targetId) >= 0.48
          const ok = avatar.poseId === targetId || camMatch

          activeWall.markResult(ok)
          retiredWalls.push(activeWall)

          if (ok) {
            passed += 1
            streak += 1
            if (streak > bestStreak) bestStreak = streak
            score += 300 + streak * 100
            avatar.triggerHype()
            audio.sfxPass()
            hud.flash('#42ffad', 0.24, 200)
            hud.callout(`${activeWall.pose.callout} PASS!`, '#42ffad', 900)
            burst.spawn(new THREE.Vector3(0, 1.5, PLAYER_Z), {
              count: 46,
              color: 0x42ffad,
              speed: 9.5,
              duration: 0.8,
              upward: 3.6,
            })
          } else {
            failed += 1
            streak = 0
            avatar.triggerStumble()
            audio.sfxCrash()
            studio.addCameraShake(0.68)
            hud.flash('#ff385c', 0.34, 240)
            hud.callout('THERMAL THROTTLE!', '#ff4d6d', 900)
            burst.spawn(new THREE.Vector3(0, 1.4, PLAYER_Z), {
              count: 54,
              color: 0xff385c,
              speed: 11.0,
              duration: 0.75,
              upward: 2.5,
            })
          }

          wallIdx += 1
          spawnNextWall()
        }
      }

      const intensity = 0.55 + (wallIdx / TOTAL_WALLS) * 0.4
      audio.playBeat(elapsed, intensity, 'jensen')
    } else if (phase === 'outro') {
      outroTimer += dt
      if (outroTimer >= 0.75) {
        finishRun()
      }
    }

    // Move & drop retired walls cleanly beneath the stage well before the camera lens
    for (let i = retiredWalls.length - 1; i >= 0; i--) {
      const rw = retiredWalls[i]
      rw.group.position.z += 22 * dt
      rw.group.position.y -= 6.5 * dt
      rw.updateFade(dt)
      if (rw.group.position.z > PLAYER_Z + 4.2) {
        rw.dispose()
        retiredWalls.splice(i, 1)
      }
    }

    stage.update(dt, elapsed)
    avatar.update(dt, elapsed)
    burst.update(dt)

    // Subtle dynamic camera framing
    const camSwayX = Math.sin(elapsed * 0.85) * 0.32
    targetCamPos.set(camSwayX, 3.05, 13.5)
    targetCamLook.set(0, 1.68, 1.5)
    studio.dampCamera(targetCamPos, targetCamLook, dt, 6.5)

    studio.render()
  }

  prevMs = performance.now()
  rafId = requestAnimationFrame(step)

  function dispose() {
    if (disposed) return
    disposed = true
    cancelAnimationFrame(rafId)
    if (activeWall) {
      activeWall.dispose()
      activeWall = null
    }
    for (const rw of retiredWalls) rw.dispose()
    retiredWalls.length = 0
    studio.dispose()
  }

  return { dispose }
}

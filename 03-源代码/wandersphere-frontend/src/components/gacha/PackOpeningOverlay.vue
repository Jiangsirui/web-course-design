<template>
  <div class="gacha-overlay" :class="{ 'animate-shake': isShaking }">
    <!-- Calm translucent studio mist + subtle tier-matched ambient aura upon reveal -->
    <div
      class="gacha-backdrop"
      :class="phase !== 'pack' ? `aura-${drawnPlace.rarity || 'SR'}` : ''"
    ></div>

    <!-- Full-stage Tap Skip Capture Layer (active during emerging so clicking anywhere fast-forwards) -->
    <div
      v-if="phase === 'emerging'"
      class="tap-skip-capture"
      title="点击任意处跳过动画"
      @click="handleSkipEmergence"
    ></div>

    <!-- Full-stage Three.js 3D Physical Foil Pack & Holographic Card WebGL Renderer -->
    <div class="stage3d-fullscreen">
      <HoloPackStage3D
        ref="stage3dRef"
        :pack="activePack"
        :drawn-place="drawnPlace"
        :active-style="activeStyle"
        :note="cardNote"
        :phase="phase"
        :flipped="cardFlipped"
        @tear-complete="handleTearComplete"
        @charge-start="handleChargeStart"
        @charge-pulse="handleChargePulse"
        @burst-climax="handleBurstClimax"
        @star-ignite="handleStarIgnite"
        @confetti-blizzard="handleConfettiBlizzard"
        @emerge-done="handleEmergeDone"
        @update:flipped="handleCardFlipUpdate"
      />
    </div>

    <!-- Fullscreen High-DPI 2D Particle, Multi-Shockwave & Foil Ribbon FX Layer -->
    <canvas ref="fxCanvasRef" class="fx-overlay-canvas"></canvas>

    <!-- Fullscreen Radial Rarity Flash Telegraph -->
    <div
      class="flash-overlay"
      :class="{ 'flash-burst': flashActive }"
      :style="flashStyle"
    ></div>

    <!-- AAA Constellation Star Ignition Sequence (emerging phase) -->
    <Transition name="fade-fast">
      <div v-if="phase === 'emerging'" class="star-constellation-track">
        <div
          v-for="idx in totalStars"
          :key="idx"
          class="constellation-star"
          :class="[
            `star-${drawnPlace.rarity || 'SR'}`,
            { 'is-lit': litStars >= idx }
          ]"
        >
          <span class="star-glyph">
            {{ drawnPlace.rarity === 'SSR' ? '✧' : drawnPlace.rarity === 'SR' ? '✦' : '◇' }}
          </span>
          <span v-if="litStars >= idx" class="star-halo"></span>
        </div>
      </div>
    </Transition>

    <!-- Fleeting Climax Rarity Signal (only visible during the reveal burst!) -->
    <Transition name="climax-pop">
      <div v-if="climaxBanner" class="climax-signal-pill" :class="`sig-${climaxBanner.rarity}`">
        {{ climaxBanner.text }}
      </div>
    </Transition>

    <!-- Single-Row Editorial Floating Header (zero center-stage clutter or pack overlap!) -->
    <div class="gacha-header">
      <div class="gacha-brand">
        <span class="brand-dot">✦</span>
        <span class="brand-title">WanderSphere</span>
      </div>

      <div class="header-center-title">
        <template v-if="phase === 'pack'">
          <span class="editorial-title">风物启封</span>
        </template>
        <template v-else-if="phase === 'emerging'">
          <span class="header-rarity-chip" :class="`chip-${drawnPlace.rarity || 'SR'}`">
            {{ drawnPlace.rarity === 'SSR' ? '✧ 传世典藏' : drawnPlace.rarity === 'SR' ? '✦ 极光珍藏' : '◇ 风物手记' }}
          </span>
        </template>
        <template v-else-if="phase === 'revealed'">
          <span class="header-rarity-chip" :class="`chip-${drawnPlace.rarity || 'SR'}`">
            {{ drawnPlace.rarity === 'SSR' ? '✧ SSR' : drawnPlace.rarity === 'SR' ? '✦ SR' : 'R' }}
          </span>
          <span class="editorial-title">{{ drawnPlace.name }}</span>
          <span class="editorial-sep">·</span>
          <span class="editorial-region">{{ drawnPlace.country }}</span>
        </template>
      </div>

      <div class="header-right-actions">
        <button
          v-if="phase === 'emerging'"
          class="skip-emergence-btn glass-btn"
          type="button"
          title="跳过抽卡动画"
          @click.stop="handleSkipEmergence"
        >
          跳过 ⏭
        </button>
        <button
          class="sfx-btn glass-btn"
          type="button"
          :title="sfxOn ? '静音抽卡音效' : '开启抽卡音效'"
          @click.stop="toggleSfx"
        >
          {{ sfxOn ? '🔊' : '🔇' }}
        </button>
        <button class="skip-btn glass-btn" type="button" @click.stop="emit('skip')">
          漫游地球 ⟶
        </button>
      </div>
    </div>

    <!-- Bottom Controls Dock (clean unobstructed stage when sealed; 3 minimal actions when revealed!) -->
    <div class="gacha-bottom-dock">
      <div v-if="phase === 'revealed'" class="revealed-dock">
        <!-- Optional inline note editor pill when flipped to cotton postcard back -->
        <Transition name="fade-up">
          <div v-if="cardFlipped" class="note-edit-pill glass-panel">
            <span class="note-edit-label">寄语</span>
            <input
              v-model="cardNote"
              type="text"
              class="note-edit-input"
              maxlength="48"
              placeholder="写下一句旅途寄语…"
            />
          </div>
        </Transition>

        <div class="revealed-controls-row">
          <button class="glass-btn" type="button" @click="toggleFlip">
            {{ cardFlipped ? '↺ 正面' : '↻ 翻面' }}
          </button>

          <button class="glass-btn" type="button" @click="redraw">
            ↺ 再抽一包
          </button>

          <button class="glass-btn primary-btn fly-btn" type="button" @click="flyToDrawn">
            ✈ 飞往{{ drawnPlace.name }}
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { CARD_PACKS, LANDMARKS } from '../../data/landmarks'
import { ambientAudio } from '../../utils/ambientAudio'
import { createPackFxEngine } from '../../utils/packFxCanvas'
import HoloPackStage3D from './HoloPackStage3D.vue'

const props = defineProps({
  drawnIds: { type: Array, default: () => [] }
})

const emit = defineEmits(['skip', 'fly-to-place', 'card-drawn'])

const stage3dRef = ref(null)
const fxCanvasRef = ref(null)
let fxEngine = null

const activePack = CARD_PACKS[0]
const phase = ref('pack') // 'pack' | 'emerging' | 'revealed'
const activeStyle = ref('watercolor')
const cardNote = ref('')
const cardFlipped = ref(false)
const sfxOn = ref(ambientAudio.sfxEnabled)

// Constellation Star sequence state
const litStars = ref(0)
const totalStars = computed(() => {
  const r = drawnPlace.value?.rarity
  return r === 'SSR' ? 5 : r === 'SR' ? 4 : 3
})

// Climax visual FX state (screen flash, shake, fleeting signal pill)
const isShaking = ref(false)
const flashActive = ref(false)
const flashStyle = ref({})
const climaxBanner = ref(null)
let shakeTimer = null
let flashTimer = null
let climaxTimer = null

function pickFromPack(pack, excludeId = null) {
  const pool = LANDMARKS.filter((l) => pack.poolIds.includes(l.id))
  // Exact 100-card distribution odds: 5% SSR (5 cards), 15% SR (15 cards), 80% R (80 cards)
  const roll = Math.random()
  const targetRarity = roll < 0.05 ? 'SSR' : roll < 0.20 ? 'SR' : 'R'
  const tierPool = pool.filter((l) => l.rarity === targetRarity)
  const effectivePool = tierPool.length > 0 ? tierPool : pool

  // Strongly prefer uncollected landmarks within the rolled rarity tier so each pack feels fresh
  const uncollected = effectivePool.filter((l) => !props.drawnIds.includes(l.id) && l.id !== excludeId)
  const nonRepeat = effectivePool.filter((l) => l.id !== excludeId)
  const candidates = uncollected.length > 0 ? uncollected : nonRepeat.length > 0 ? nonRepeat : effectivePool
  return candidates[Math.floor(Math.random() * candidates.length)] || LANDMARKS[0]
}

// Pre-seal a real card inside the unified flagship foil pouch
const initialPicked = pickFromPack(activePack)
const drawnPlace = ref(initialPicked)
cardNote.value = initialPicked.defaultNote || initialPicked.tagline

function sealNextCard() {
  const picked = pickFromPack(activePack, drawnPlace.value?.id)
  drawnPlace.value = picked
  activeStyle.value = 'watercolor'
  cardNote.value = picked.defaultNote || picked.tagline
  cardFlipped.value = false
  litStars.value = 0
}

function handleTearComplete() {
  litStars.value = 0
  emit('card-drawn', drawnPlace.value)
  phase.value = 'emerging'
}

function handleChargeStart(rarity) {
  if (rarity === 'SSR') {
    fxEngine?.spawnSingularityVortex(rarity, 65)
    fxEngine?.spawnRadialBeams(rarity)
  } else {
    fxEngine?.spawnInwardCharge(rarity, 60)
  }
}

function handleChargePulse(rarity) {
  if (rarity === 'SSR') {
    fxEngine?.spawnSingularityVortex(rarity, 50)
    fxEngine?.spawnRadialBeams(rarity)
  } else if (rarity === 'SR') {
    fxEngine?.spawnInwardCharge(rarity, 40)
  }
}

function handleBurstClimax(rarity) {
  const cx = window.innerWidth / 2
  const cy = window.innerHeight * 0.46
  fxEngine?.spawnBurst(rarity, cx, cy, rarity === 'SSR' ? 1.25 : 1.0)

  // Fullscreen radial flash tailored to tier!
  const bg =
    rarity === 'SSR'
      ? 'radial-gradient(circle, rgba(254, 240, 138, 0.92) 0%, rgba(217, 119, 87, 0.44) 52%, transparent 100%)'
      : rarity === 'SR'
        ? 'radial-gradient(circle, rgba(147, 197, 253, 0.72) 0%, rgba(167, 139, 250, 0.32) 54%, transparent 100%)'
        : 'radial-gradient(circle, rgba(241, 245, 249, 0.38) 0%, transparent 72%)'
  flashStyle.value = { background: bg }
  flashActive.value = false
  requestAnimationFrame(() => {
    flashActive.value = true
  })
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => {
    flashActive.value = false
  }, 920)

  // Tactile full-stage shake & golden prestige climax banner for SSR / SR
  if (rarity === 'SSR') {
    isShaking.value = false
    requestAnimationFrame(() => {
      isShaking.value = true
    })
    clearTimeout(shakeTimer)
    shakeTimer = setTimeout(() => {
      isShaking.value = false
    }, 620)
  }

  if (rarity === 'SSR' || rarity === 'SR') {
    climaxBanner.value = {
      rarity,
      text: rarity === 'SSR' ? '✧ 传世鎏金 · SSR ✧' : '✦ 极光星辉 · SR ✦'
    }
    clearTimeout(climaxTimer)
    climaxTimer = setTimeout(() => {
      climaxBanner.value = null
    }, 1100)
  }
}

function handleStarIgnite(index) {
  litStars.value = Math.max(litStars.value, index + 1)
  const starTrack = document.querySelector('.star-constellation-track')
  if (starTrack) {
    const starEls = starTrack.querySelectorAll('.constellation-star')
    if (starEls[index]) {
      const rect = starEls[index].getBoundingClientRect()
      fxEngine?.spawnStarSparkle(rect.left + rect.width / 2, rect.top + rect.height / 2, drawnPlace.value?.rarity)
    }
  }
}

function handleConfettiBlizzard(rarity) {
  fxEngine?.spawnConfettiBlizzard(rarity, rarity === 'SSR' ? 180 : 80)
}

function handleSkipEmergence() {
  if (phase.value !== 'emerging') return
  litStars.value = totalStars.value
  stage3dRef.value?.skipEmergence()
  fxEngine?.clear()
  isShaking.value = false
  flashActive.value = false
  climaxBanner.value = null
  clearTimeout(shakeTimer)
  clearTimeout(flashTimer)
  clearTimeout(climaxTimer)
  phase.value = 'revealed'
}

function handleEmergeDone() {
  litStars.value = totalStars.value
  phase.value = 'revealed'
}

function handleCardFlipUpdate(val) {
  cardFlipped.value = val
}

function toggleFlip() {
  const rarity = drawnPlace.value?.rarity || 'SR'
  ambientAudio.playCardFlip(rarity)
  cardFlipped.value = !cardFlipped.value
}

function toggleSfx() {
  sfxOn.value = ambientAudio.toggleSfx()
}

function redraw() {
  cardFlipped.value = false
  climaxBanner.value = null
  fxEngine?.clear()
  sealNextCard()
  phase.value = 'pack'
}

function flyToDrawn() {
  if (stage3dRef.value) {
    stage3dRef.value.playFlyOutTransition(() => {
      emit('fly-to-place', {
        place: drawnPlace.value,
        style: activeStyle.value,
        note: cardNote.value
      })
    })
  } else {
    emit('fly-to-place', {
      place: drawnPlace.value,
      style: activeStyle.value,
      note: cardNote.value
    })
  }
}

onMounted(() => {
  if (fxCanvasRef.value) {
    fxEngine = createPackFxEngine(fxCanvasRef.value)
  }
})

onUnmounted(() => {
  clearTimeout(shakeTimer)
  clearTimeout(flashTimer)
  clearTimeout(climaxTimer)
  fxEngine?.destroy()
})
</script>

<style scoped>
.gacha-overlay {
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 18px 24px 22px;
  pointer-events: none;
}

.gacha-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    circle at 50% 47%,
    rgba(210, 224, 238, 0.48) 0%,
    rgba(168, 186, 206, 0.72) 56%,
    rgba(116, 136, 160, 0.84) 100%
  );
  backdrop-filter: blur(11px);
  -webkit-backdrop-filter: blur(11px);
  pointer-events: none;
  z-index: 0;
  transition: background 0.85s ease;
}

.gacha-backdrop.aura-SSR {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(255, 226, 158, 0.46) 0%,
    rgba(216, 198, 168, 0.68) 48%,
    rgba(156, 146, 136, 0.80) 100%
  );
}

.gacha-backdrop.aura-SR {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(182, 224, 255, 0.48) 0%,
    rgba(150, 188, 224, 0.70) 52%,
    rgba(112, 148, 188, 0.82) 100%
  );
}

.gacha-backdrop.aura-R {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(226, 232, 236, 0.50) 0%,
    rgba(182, 196, 208, 0.72) 58%,
    rgba(130, 146, 162, 0.82) 100%
  );
}

[data-theme='night'] .gacha-backdrop {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(14, 25, 42, 0.62) 0%,
    rgba(8, 15, 28, 0.84) 65%,
    rgba(4, 9, 18, 0.92) 100%
  );
}

[data-theme='night'] .gacha-backdrop.aura-SSR {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(196, 146, 60, 0.28) 0%,
    rgba(28, 24, 20, 0.84) 52%,
    rgba(6, 9, 16, 0.94) 100%
  );
}

[data-theme='night'] .gacha-backdrop.aura-SR {
  background: radial-gradient(
    circle at 50% 48%,
    rgba(56, 128, 206, 0.30) 0%,
    rgba(12, 24, 44, 0.84) 54%,
    rgba(5, 10, 20, 0.94) 100%
  );
}

.stage3d-fullscreen {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: auto;
}

.fx-overlay-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 6;
  pointer-events: none;
}

.flash-overlay {
  position: fixed;
  inset: 0;
  z-index: 8;
  opacity: 0;
  pointer-events: none;
}

@keyframes flashBurst {
  0% {
    opacity: 0;
  }
  20% {
    opacity: 0.92;
  }
  100% {
    opacity: 0;
  }
}

.flash-burst {
  animation: flashBurst 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes screenShake {
  0%, 100% {
    transform: translate3d(0, 0, 0);
  }
  15% {
    transform: translate3d(-7px, 5px, 0) rotate(-0.35deg);
  }
  30% {
    transform: translate3d(7px, -6px, 0) rotate(0.35deg);
  }
  45% {
    transform: translate3d(-5px, -4px, 0) rotate(-0.25deg);
  }
  60% {
    transform: translate3d(5px, 5px, 0) rotate(0.25deg);
  }
  75% {
    transform: translate3d(-3px, 2px, 0);
  }
}

.animate-shake {
  animation: screenShake 0.55s cubic-bezier(0.36, 0.07, 0.19, 0.97) both;
}

.climax-signal-pill {
  position: fixed;
  top: 15%;
  left: 50%;
  transform: translateX(-50%);
  z-index: 12;
  pointer-events: none;
  font-family: var(--font-display);
  font-size: 16px;
  font-weight: 700;
  letter-spacing: 0.24em;
  padding: 7px 22px;
  border-radius: 999px;
  backdrop-filter: blur(14px);
  white-space: nowrap;
}

.sig-SSR {
  background: linear-gradient(135deg, rgba(254, 240, 138, 0.92) 0%, rgba(217, 152, 56, 0.92) 100%);
  color: #1c1203;
  border: 1px solid rgba(255, 250, 224, 0.85);
  box-shadow: 0 8px 32px rgba(251, 191, 36, 0.55);
}

.sig-SR {
  background: linear-gradient(135deg, rgba(196, 232, 255, 0.92) 0%, rgba(125, 168, 248, 0.92) 100%);
  color: #0d1d34;
  border: 1px solid rgba(236, 248, 255, 0.82);
  box-shadow: 0 8px 28px rgba(96, 165, 250, 0.45);
}

.climax-pop-enter-active {
  transition: opacity 0.22s ease, transform 0.3s cubic-bezier(0.16, 1, 0.3, 1);
}
.climax-pop-leave-active {
  transition: opacity 0.35s ease, transform 0.35s ease;
}
.climax-pop-enter-from {
  opacity: 0;
  transform: translateX(-50%) scale(0.86) translateY(8px);
}
.climax-pop-leave-to {
  opacity: 0;
  transform: translateX(-50%) scale(1.06) translateY(-10px);
}

.gacha-header {
  position: relative;
  z-index: 10;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 12px;
  pointer-events: none;
}

.gacha-brand {
  justify-self: start;
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 7px 15px;
  border-radius: 999px;
  background: var(--glass-bg);
  backdrop-filter: blur(18px);
  border: 1px solid var(--glass-border);
  box-shadow: var(--shadow-pill);
}

.header-right-actions {
  justify-self: end;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  pointer-events: auto;
}

.sfx-btn {
  width: 36px;
  height: 36px;
  padding: 0;
  font-size: 14px;
  flex-shrink: 0;
}

.skip-btn {
  pointer-events: auto;
  font-family: var(--font-sans);
  letter-spacing: 0.04em;
  white-space: nowrap;
  flex-shrink: 0;
}

.brand-dot {
  color: var(--accent-primary);
  font-size: 13px;
}

.brand-title {
  font-family: var(--font-display);
  font-weight: 700;
  font-size: 15.5px;
  letter-spacing: 0.06em;
}

.header-center-title {
  justify-self: center;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  pointer-events: none;
  white-space: nowrap;
}

.header-rarity-chip {
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.08em;
  padding: 2px 9px;
  border-radius: 999px;
  border: 1px solid transparent;
}

.chip-SSR {
  background: linear-gradient(135deg, #f3d58e 0%, #c99740 100%);
  color: #1c1304;
  border-color: rgba(255, 245, 214, 0.75);
  box-shadow: 0 2px 12px rgba(226, 178, 82, 0.45);
}

.chip-SR {
  background: linear-gradient(135deg, #c6e6ff 0%, #75b4e8 100%);
  color: #0d2036;
  border-color: rgba(232, 246, 255, 0.7);
  box-shadow: 0 2px 10px rgba(105, 174, 232, 0.35);
}

.chip-R {
  background: rgba(44, 94, 108, 0.14);
  color: var(--text-primary);
  border-color: rgba(44, 94, 108, 0.28);
}

.editorial-title {
  font-family: var(--font-display);
  font-size: 18px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: var(--text-primary);
  text-shadow: 0 1px 14px rgba(255, 255, 255, 0.42);
}

[data-theme='night'] .editorial-title {
  text-shadow: 0 2px 16px rgba(0, 0, 0, 0.55);
}

.editorial-sep {
  color: var(--text-muted);
  font-size: 14px;
}

.editorial-region {
  font-family: var(--font-display);
  font-size: 13px;
  font-weight: 500;
  letter-spacing: 0.08em;
  color: var(--text-secondary);
}

@media (max-width: 780px) {
  .editorial-sep,
  .editorial-region {
    display: none;
  }
  .editorial-title {
    font-size: 16px;
    letter-spacing: 0.1em;
  }
}

.tap-skip-capture {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: auto;
  cursor: pointer;
}

.skip-emergence-btn {
  background: rgba(255, 255, 255, 0.88);
  color: #1a2233;
  font-weight: 700;
  border-color: rgba(255, 255, 255, 0.95);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.14);
  padding: 8px 16px;
  animation: pulse-skip 1.8s ease-in-out infinite;
}

[data-theme='night'] .skip-emergence-btn {
  background: rgba(26, 38, 56, 0.85);
  color: #f1f5f9;
  border-color: rgba(255, 255, 255, 0.24);
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.45);
}

@keyframes pulse-skip {
  0%, 100% { transform: scale(1); opacity: 0.92; }
  50% { transform: scale(1.04); opacity: 1; }
}

.star-constellation-track {
  position: absolute;
  top: 68px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 10px;
  z-index: 15;
  pointer-events: none;
}

.constellation-star {
  position: relative;
  width: 34px;
  height: 34px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.14);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  border: 1px solid rgba(255, 255, 255, 0.28);
  color: rgba(255, 255, 255, 0.40);
  font-size: 16px;
  transition: all 0.35s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.constellation-star.is-lit {
  transform: scale(1.15);
  border-color: rgba(255, 255, 255, 0.92);
  animation: star-burst-pop 0.45s cubic-bezier(0.34, 1.56, 0.64, 1) forwards;
}

.constellation-star.star-SSR.is-lit {
  background: radial-gradient(circle, rgba(254, 240, 138, 0.95) 0%, rgba(245, 158, 11, 0.85) 100%);
  color: #78350f;
  box-shadow: 0 0 24px rgba(251, 191, 36, 0.85), 0 0 48px rgba(245, 158, 11, 0.45);
}

.constellation-star.star-SR.is-lit {
  background: radial-gradient(circle, rgba(224, 242, 254, 0.95) 0%, rgba(56, 189, 248, 0.85) 100%);
  color: #0c4a6e;
  box-shadow: 0 0 22px rgba(125, 211, 252, 0.85), 0 0 42px rgba(56, 189, 248, 0.45);
}

.constellation-star.star-R.is-lit {
  background: radial-gradient(circle, rgba(248, 250, 252, 0.95) 0%, rgba(203, 213, 225, 0.85) 100%);
  color: #334155;
  box-shadow: 0 0 16px rgba(226, 232, 240, 0.8);
}

@keyframes star-burst-pop {
  0% { transform: scale(0.6); }
  60% { transform: scale(1.36); }
  100% { transform: scale(1.18); }
}

.gacha-bottom-dock {
  position: relative;
  z-index: 10;
  display: flex;
  justify-content: center;
  pointer-events: none;
}

.revealed-dock {
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
}

.fly-btn {
  padding: 10px 20px;
  font-size: 13.5px;
  font-weight: 600;
}

.fade-up-enter-active,
.fade-up-leave-active {
  transition: opacity 0.24s ease, transform 0.24s ease;
}
.fade-up-enter-from,
.fade-up-leave-to {
  opacity: 0;
  transform: translateY(8px);
}
</style>

<template>
  <div class="porcelain-dock" @pointerdown.stop>
    <!-- Soft Discovery Pill Banner -->
    <Transition name="island-pop">
      <button
        v-if="discoveryBanner"
        type="button"
        class="discovery-pill spatial-pill"
        @click="$emit('open-pack')"
      >
        <span class="dp-dot"></span>
        <span class="dp-text">{{ discoveryBanner }}</span>
        <span class="dp-cta">拆启</span>
      </button>
    </Transition>

    <!-- Soft Rounded Porcelain Expansion Tray -->
    <Transition name="tray-morph">
      <div v-if="activeTray" class="porcelain-tray spatial-glass" :class="`tray-${activeTray}`">
        <!-- 1. SOLAR CROWN -->
        <div v-if="activeTray === 'solar'" class="solar-tray">
          <div class="tray-head">
            <div class="tray-title-row">
              <span class="live-dot" :class="{ live: isSolarLive }"></span>
              <span class="tray-title">太阳表冠</span>
              <span class="tray-mono">{{ formatUtc(solarUtcHour) }} UTC</span>
            </div>
            <button v-if="!isSolarLive" type="button" class="soft-chip-btn" @click="$emit('reset-solar-live')">
              此刻
            </button>
            <span v-else class="live-pill">实时</span>
          </div>

          <div ref="crownRef" class="crown-track" @pointerdown="startCrownDrag">
            <div class="crown-ticks">
              <span
                v-for="i in 49"
                :key="i"
                class="crown-tick"
                :class="{ major: (i - 1) % 6 === 0 }"
              ></span>
            </div>
            <div class="crown-glow" :style="{ left: `${(solarUtcHour / 24) * 100}%` }"></div>
            <div class="crown-thumb" :style="{ left: `${(solarUtcHour / 24) * 100}%` }"></div>
          </div>
          <div class="crown-hours">
            <span>00:00</span>
            <span>06:00</span>
            <span>12:00</span>
            <span>18:00</span>
            <span>24:00</span>
          </div>

          <div class="tray-actions">
            <button type="button" class="pill-cta-primary" @click="$emit('chase-golden', 'SUNSET')">
              <span>追一场日落</span>
              <span class="arrow">→</span>
            </button>
            <button type="button" class="pill-cta-soft" @click="$emit('chase-golden', 'DAWN')">
              <span>晨光</span>
            </button>
          </div>
        </div>

        <!-- 2. LIVING SOUNDSCAPE & FOCUS ORBIT -->
        <div v-else-if="activeTray === 'sound'" class="sound-tray">
          <div class="sound-top">
            <div>
              <div class="tray-title">{{ soundTitle }}</div>
              <div class="sound-sub">{{ soundSubtitle }}</div>
            </div>
            <button type="button" class="play-orb" :class="{ playing: soundOn }" @click="$emit('toggle-sound')">
              <svg v-if="!soundOn" viewBox="0 0 24 24" class="s-ic"><path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor" /></svg>
              <svg v-else viewBox="0 0 24 24" class="s-ic"><rect x="6.5" y="5.5" width="3.5" height="13" rx="1.5" fill="currentColor" /><rect x="14" y="5.5" width="3.5" height="13" rx="1.5" fill="currentColor" /></svg>
            </button>
          </div>

          <div class="wave-bars">
            <span
              v-for="(h, idx) in waveBars"
              :key="idx"
              class="wave-bar"
              :class="{ active: soundOn }"
              :style="{ height: `${Math.round(h * 100)}%` }"
            ></span>
          </div>

          <div class="sound-controls">
            <input
              type="range"
              min="0.1"
              max="1"
              step="0.02"
              :value="volume"
              class="porcelain-slider"
              aria-label="声景音量"
              @input="onVolumeInput"
            />
            <button type="button" class="pill-cta-primary compact" @click="$emit('enter-focus')">
              <span>静谧巡航</span>
            </button>
          </div>
        </div>

        <!-- 3. GEO TIME CAPSULES -->
        <div v-else-if="activeTray === 'capsules'" class="capsule-tray">
          <div class="tray-head">
            <div class="tray-title-row">
              <span class="tray-title">时空胶囊</span>
              <span class="tray-mono">{{ capsuleCount }} 枚</span>
            </div>
            <button
              type="button"
              class="porcelain-switch"
              :class="{ on: showCapsules }"
              :aria-pressed="showCapsules"
              @click="$emit('toggle-capsules')"
            >
              <span class="sw-knob"></span>
            </button>
          </div>
          <p class="tray-desc">
            封存此刻寄语于真实坐标，拨动太阳表冠即可解封。
          </p>
          <div class="tray-actions">
            <button type="button" class="pill-cta-primary" @click="$emit('open-bury-capsule')">
              <span>埋下一枚</span>
            </button>
            <button type="button" class="pill-cta-soft" @click="$emit('pick-random-capsule')">
              <span>随机拾取</span>
            </button>
          </div>
        </div>
      </div>
    </Transition>

    <!-- Single Minimalist Bold-Rounded Porcelain Capsule Dock -->
    <nav class="capsule-bar spatial-pill" aria-label="漫游主胶囊">
      <button
        type="button"
        class="cap-btn radar-hero-btn"
        :class="{ active: radarActive }"
        title="此刻逃离雷达：按理想天气与心情反查全球"
        @click="triggerAction('toggle-radar')"
      >
        <svg viewBox="0 0 24 24" class="c-ic">
          <circle cx="12" cy="12" r="8.5" />
          <path d="M12 12l4.5-4.5M12 7v1.5M17 12h-1.5M12 17v-1.5M7 12h1.5" />
        </svg>
        <span>逃离雷达</span>
      </button>

      <button type="button" class="cap-btn" title="心境寻境 (⌘K)" @click="$emit('open-spotlight')">
        <svg viewBox="0 0 24 24" class="c-ic"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4 4" /></svg>
        <span>寻境</span>
      </button>

      <button type="button" class="cap-btn" :class="{ active: activeTray === 'solar' }" title="太阳表冠追光" @click="toggleTray('solar')">
        <svg viewBox="0 0 24 24" class="c-ic"><circle cx="12" cy="12" r="4" /><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" /></svg>
        <span>追光</span>
      </button>

      <button type="button" class="cap-btn" :class="{ active: activeTray === 'sound' }" title="气象声景与巡航" @click="toggleTray('sound')">
        <span class="mini-eq" :class="{ on: soundOn }"><i></i><i></i><i></i></span>
        <span>听风</span>
      </button>

      <button type="button" class="cap-btn" :class="{ active: activeTray === 'capsules' }" title="坐标时空胶囊" @click="toggleTray('capsules')">
        <svg viewBox="0 0 24 24" class="c-ic"><path d="M12 3.5l2.3 6.2 6.2 2.3-6.2 2.3-2.3 6.2-2.3-6.2-6.2-2.3 6.2-2.3z" /></svg>
        <span>胶囊</span>
      </button>

      <span class="cap-sep"></span>

      <button type="button" class="cap-pack-cta" title="拆启风物卡包" @click="triggerAction('open-pack')">
        <svg viewBox="0 0 24 24" class="pack-star"><path d="M12 2.5L14.5 9.5L21.5 12L14.5 14.5L12 21.5L9.5 14.5L2.5 12L9.5 9.5Z" fill="currentColor" /></svg>
        <span>抽卡</span>
      </button>
    </nav>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref } from 'vue'
import { formatUtcHour } from '../../utils/astronomy'
import { ambientAudio } from '../../utils/ambientAudio'

const props = defineProps({
  alignRight: { type: Boolean, default: true },
  solarUtcHour: { type: Number, required: true },
  isSolarLive: { type: Boolean, default: true },
  soundOn: { type: Boolean, default: false },
  soundTitle: { type: String, default: '海洋与微风声景' },
  soundSubtitle: { type: String, default: '实时坐标声学合成' },
  showCapsules: { type: Boolean, default: true },
  capsuleCount: { type: Number, default: 0 },
  litCount: { type: Number, default: 0 },
  routeCount: { type: Number, default: 0 },
  radarActive: { type: Boolean, default: false },
  discoveryBanner: { type: String, default: '' }
})

const emit = defineEmits([
  'toggle-radar',
  'open-spotlight',
  'update-solar-hour',
  'reset-solar-live',
  'chase-golden',
  'toggle-sound',
  'enter-focus',
  'toggle-capsules',
  'open-bury-capsule',
  'pick-random-capsule',
  'open-pack',
  'open-routes',
  'open-atlas',
  'open-antipode-demo'
])

const activeTray = ref(null)
const crownRef = ref(null)
const volume = ref(0.72)
const waveBars = ref(new Array(16).fill(0.16))
let waveRaf = null
let lastCrownStep = -1

function formatUtc(h) {
  return formatUtcHour(h)
}

function toggleTray(name) {
  activeTray.value = activeTray.value === name ? null : name
}

function closeTray() {
  activeTray.value = null
}

function triggerAction(evt) {
  activeTray.value = null
  emit(evt)
}

function onVolumeInput(e) {
  const v = Number(e.target.value)
  volume.value = v
  ambientAudio.setVolume(v)
}

function updateCrownFromClientX(clientX) {
  const el = crownRef.value
  if (!el) return
  const rect = el.getBoundingClientRect()
  const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width))
  const hour = Number((ratio * 24).toFixed(2))
  const step = Math.floor(hour * 4)
  if (step !== lastCrownStep) {
    lastCrownStep = step
    ambientAudio.playCrownTick()
  }
  emit('update-solar-hour', hour)
}

function startCrownDrag(e) {
  updateCrownFromClientX(e.clientX)
  const onMove = (ev) => updateCrownFromClientX(ev.clientX)
  const onUp = () => {
    window.removeEventListener('pointermove', onMove)
    window.removeEventListener('pointerup', onUp)
  }
  window.addEventListener('pointermove', onMove)
  window.addEventListener('pointerup', onUp)
}

function tickWaves() {
  if (activeTray.value === 'sound') {
    waveBars.value = ambientAudio.getVisualizerBars(16)
  }
  waveRaf = requestAnimationFrame(tickWaves)
}

function onGlobalPointerDown() {
  if (activeTray.value) activeTray.value = null
}

defineExpose({ openTray: (t) => { activeTray.value = t }, closeTray })

onMounted(() => {
  window.addEventListener('pointerdown', onGlobalPointerDown)
  waveRaf = requestAnimationFrame(tickWaves)
})

onUnmounted(() => {
  window.removeEventListener('pointerdown', onGlobalPointerDown)
  if (waveRaf) cancelAnimationFrame(waveRaf)
})
</script>

<style scoped>
.porcelain-dock {
  position: fixed;
  left: 50%;
  bottom: 24px;
  transform: translateX(-50%);
  z-index: 35;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  transition: left 0.85s cubic-bezier(0.22, 1, 0.36, 1), transform 0.85s cubic-bezier(0.22, 1, 0.36, 1);
}

.porcelain-dock.align-right {
  left: calc(100% - 44px);
  transform: translateX(-100%);
  align-items: flex-end;
}

/* Soft Discovery Pill */
.discovery-pill {
  display: inline-flex;
  align-items: center;
  gap: 9px;
  padding: 7px 10px 7px 14px;
  border-radius: 999px;
  color: var(--text-primary);
  font-size: 12.5px;
  cursor: pointer;
}

.dp-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent-champagne);
  box-shadow: 0 0 8px rgba(180, 138, 72, 0.55);
}

.dp-cta {
  font-size: 11px;
  font-weight: 600;
  color: #faf6ed;
  background: linear-gradient(150deg, #2b2930 0%, #19181d 100%);
  padding: 3px 11px;
  border-radius: 999px;
}

[data-theme='night'] .dp-cta {
  color: #1b150c;
  background: linear-gradient(135deg, #f3e2be, #d7b476);
}

/* Soft 26px Rounded Porcelain Expansion Tray */
.porcelain-tray {
  width: min(404px, calc(100vw - 32px));
  border-radius: 26px;
  padding: 18px 20px;
  color: var(--text-primary);
}

.tray-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 13px;
}

.tray-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
}

.tray-title {
  font-family: var(--font-rounded);
  font-size: 15px;
  font-weight: 800;
  color: var(--text-primary);
}

.tray-mono {
  font-family: var(--font-rounded);
  font-size: 11.5px;
  font-weight: 700;
  color: var(--text-muted);
}

.live-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent-champagne);
}
.live-dot.live {
  background: #48a882;
  box-shadow: 0 0 8px rgba(72, 168, 130, 0.55);
}

.live-pill {
  font-size: 11px;
  font-weight: 500;
  color: #3d8d6d;
  background: rgba(72, 168, 130, 0.12);
  padding: 3px 10px;
  border-radius: 999px;
}

.soft-chip-btn {
  border: 1px solid var(--glass-outline);
  background: rgba(176, 138, 72, 0.10);
  color: var(--accent-champagne);
  font-size: 11px;
  font-weight: 500;
  padding: 4px 11px;
  border-radius: 999px;
  cursor: pointer;
}

/* Soft Rounded Solar Crown Ruler */
.crown-track {
  position: relative;
  height: 38px;
  border-radius: 16px;
  background: rgba(164, 146, 118, 0.10);
  border: 1px solid var(--glass-outline);
  padding: 0 12px;
  display: flex;
  align-items: center;
  cursor: ew-resize;
  touch-action: none;
  overflow: hidden;
}

.crown-ticks {
  width: 100%;
  display: flex;
  justify-content: space-between;
  align-items: center;
  pointer-events: none;
}

.crown-tick {
  width: 1.5px;
  height: 8px;
  border-radius: 2px;
  background: var(--text-muted);
  opacity: 0.34;
}
.crown-tick.major {
  height: 16px;
  opacity: 0.72;
}

.crown-glow {
  position: absolute;
  top: 0;
  bottom: 0;
  width: 44px;
  transform: translateX(-50%);
  background: radial-gradient(circle, rgba(212, 165, 86, 0.34), transparent 70%);
  pointer-events: none;
}

.crown-thumb {
  position: absolute;
  top: 5px;
  bottom: 5px;
  width: 5px;
  border-radius: 999px;
  background: linear-gradient(180deg, #d7af6c, #a97c38);
  box-shadow: 0 0 10px rgba(186, 138, 62, 0.55);
  transform: translateX(-50%);
  pointer-events: none;
}

.crown-hours {
  display: flex;
  justify-content: space-between;
  font-family: var(--font-mono);
  font-size: 10px;
  color: var(--text-muted);
  margin: 6px 4px 14px;
}

.tray-desc {
  margin: 0 0 14px;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-secondary);
}

.tray-actions {
  display: flex;
  gap: 8px;
}

/* Matching Card Pack's Obsidian-Champagne Primary Pill + Alabaster Secondary Pill! */
.pill-cta-primary {
  flex: 1;
  height: 40px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid rgba(218, 188, 130, 0.34);
  background: linear-gradient(155deg, #2b2932 0%, #19181e 100%);
  color: #faf6ed;
  font-family: var(--font-rounded);
  font-size: 13.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: pointer;
  white-space: nowrap;
  box-shadow: 0 10px 22px -10px rgba(24, 22, 28, 0.45);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.pill-cta-primary:hover {
  transform: translateY(-1px);
  box-shadow: 0 14px 26px -10px rgba(24, 22, 28, 0.55);
}
.pill-cta-primary.compact {
  flex: none;
}

[data-theme='night'] .pill-cta-primary {
  background: linear-gradient(145deg, #f3e2be 0%, #d7b476 100%);
  color: #1a150c;
  border-color: rgba(255, 246, 220, 0.45);
}

.pill-cta-soft {
  height: 40px;
  padding: 0 18px;
  border-radius: 999px;
  border: 1px solid var(--glass-outline);
  background: rgba(164, 146, 118, 0.11);
  color: var(--text-primary);
  font-family: var(--font-rounded);
  font-size: 13.5px;
  font-weight: 700;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease, transform 0.2s ease;
}
.pill-cta-soft:hover {
  background: rgba(164, 146, 118, 0.18);
  transform: translateY(-1px);
}

/* Soundscape */
.sound-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.sound-sub {
  font-size: 11.5px;
  color: var(--text-muted);
  margin-top: 3px;
}

.play-orb {
  width: 40px;
  height: 40px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: rgba(164, 146, 118, 0.12);
  color: var(--text-primary);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: all 0.22s ease;
}
.play-orb.playing {
  background: linear-gradient(145deg, #d7b270, #b38642);
  color: #fffdf8;
  border-color: transparent;
  box-shadow: 0 8px 18px -6px rgba(179, 134, 66, 0.55);
}
.s-ic {
  width: 15px;
  height: 15px;
}

.wave-bars {
  height: 32px;
  display: flex;
  align-items: flex-end;
  gap: 5px;
  padding: 2px 2px;
  margin-bottom: 14px;
}

.wave-bar {
  flex: 1;
  min-height: 4px;
  border-radius: 999px;
  background: rgba(154, 138, 114, 0.22);
  transition: height 0.08s linear, background 0.25s ease;
}
.wave-bar.active {
  background: linear-gradient(180deg, #d8b272, #a87e3c);
}

.sound-controls {
  display: flex;
  align-items: center;
  gap: 12px;
}

.porcelain-slider {
  flex: 1;
  accent-color: #b08646;
  cursor: pointer;
}

.porcelain-switch {
  width: 42px;
  height: 24px;
  border-radius: 999px;
  border: none;
  padding: 2px;
  background: rgba(154, 138, 114, 0.26);
  cursor: pointer;
  display: flex;
  align-items: center;
  transition: background 0.22s ease;
}
.porcelain-switch.on {
  background: #5ba485;
}
.sw-knob {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(34, 28, 18, 0.18);
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1);
}
.porcelain-switch.on .sw-knob {
  transform: translateX(18px);
}

/* Soft Rounded 2x2 Explore Directory */
.suite-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 10px;
}

.suite-card {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 4px;
  padding: 13px 14px;
  border-radius: 18px;
  border: 1px solid var(--glass-outline);
  background: rgba(255, 255, 255, 0.56);
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
  transition: transform 0.22s cubic-bezier(0.22, 1, 0.36, 1), background 0.2s ease, border-color 0.2s ease;
}
[data-theme='night'] .suite-card {
  background: rgba(255, 255, 255, 0.05);
}
.suite-card:hover {
  transform: translateY(-2px);
  background: rgba(255, 255, 255, 0.86);
  border-color: rgba(178, 140, 82, 0.34);
}
[data-theme='night'] .suite-card:hover {
  background: rgba(255, 255, 255, 0.10);
}

.sc-orb {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  margin-bottom: 4px;
}
.sc-orb.gold { background: rgba(212, 168, 92, 0.18); color: #a97a32; }
.sc-orb.sky { background: rgba(112, 168, 224, 0.16); color: #4678a8; }
.sc-orb.sage { background: rgba(94, 168, 138, 0.16); color: #3c8266; }
.sc-orb.rose { background: rgba(208, 136, 136, 0.16); color: #a85c5c; }

[data-theme='night'] .sc-orb.gold { color: #ebd096; }
[data-theme='night'] .sc-orb.sky { color: #9bc8f5; }
[data-theme='night'] .sc-orb.sage { color: #8ad6b7; }
[data-theme='night'] .sc-orb.rose { color: #eab0b0; }

.sc-ic {
  width: 15px;
  height: 15px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.sc-title {
  font-size: 13.5px;
  font-weight: 600;
}

.sc-meta {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-muted);
}

/* Plump Rounded Porcelain Capsule Base Bar (Full Pill!) */
.capsule-bar {
  height: 54px;
  padding: 6px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.cap-btn {
  height: 42px;
  padding: 0 15px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-rounded);
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.03em;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease, color 0.18s ease, transform 0.2s ease;
}
.cap-btn:hover {
  color: var(--text-primary);
  background: rgba(164, 146, 118, 0.12);
}
.cap-btn.active {
  color: var(--text-primary);
  background: rgba(176, 138, 72, 0.18);
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.72);
}
[data-theme='night'] .cap-btn.active {
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14);
}
.cap-btn:active {
  transform: scale(0.96);
}

.c-ic {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.cap-pack-cta {
  height: 42px;
  padding: 0 18px 0 14px;
  border-radius: 999px;
  border: 1px solid rgba(226, 194, 132, 0.42);
  background: linear-gradient(155deg, #2b2932 0%, #19181e 100%);
  color: #faf6ed;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-family: var(--font-rounded);
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.04em;
  cursor: pointer;
  white-space: nowrap;
  box-shadow:
    inset 0 1px 0 rgba(255, 246, 224, 0.24),
    0 8px 18px -6px rgba(24, 22, 28, 0.44);
  transition: transform 0.2s ease, box-shadow 0.2s ease, filter 0.2s ease;
}
.cap-pack-cta:hover {
  transform: translateY(-1.5px);
  box-shadow:
    inset 0 1px 0 rgba(255, 246, 224, 0.34),
    0 12px 24px -6px rgba(24, 22, 28, 0.54);
}
.cap-pack-cta:active {
  transform: scale(0.96);
}
.pack-star {
  width: 14px;
  height: 14px;
  color: #f3d284;
}
[data-theme='night'] .cap-pack-cta {
  background: linear-gradient(145deg, #f6e6c0 0%, #dab674 100%);
  color: #1c150a;
  border-color: rgba(255, 248, 224, 0.6);
}
[data-theme='night'] .pack-star {
  color: #8c5c12;
}

.cap-sep {
  width: 1px;
  height: 18px;
  background: var(--glass-outline);
  margin: 0 3px;
}

.mini-eq {
  display: inline-flex;
  align-items: flex-end;
  gap: 2px;
  height: 12px;
}
.mini-eq i {
  display: block;
  width: 2px;
  height: 4px;
  border-radius: 2px;
  background: currentColor;
}
.mini-eq i:nth-child(2) { height: 10px; }
.mini-eq i:nth-child(3) { height: 6px; }
.mini-eq.on i {
  background: var(--accent-champagne);
  animation: eqPulse 0.85s ease-in-out infinite alternate;
}
.mini-eq.on i:nth-child(2) { animation-delay: 0.18s; }
.mini-eq.on i:nth-child(3) { animation-delay: 0.36s; }

@keyframes eqPulse {
  from { height: 3px; }
  to { height: 12px; }
}

.tray-morph-enter-active,
.tray-morph-leave-active {
  transition: opacity 0.24s ease, transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: bottom right;
}
.tray-morph-enter-from,
.tray-morph-leave-to {
  opacity: 0;
  transform: translateY(12px) scale(0.95);
}

.island-pop-enter-active,
.island-pop-leave-active {
  transition: opacity 0.28s ease, transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}
.island-pop-enter-from,
.island-pop-leave-to {
  opacity: 0;
  transform: translateY(8px) scale(0.95);
}

@media (max-width: 980px) {
  .porcelain-dock.align-right {
    left: 50%;
    transform: translateX(-50%);
    align-items: center;
  }
  .c-kbd { display: none; }
}
</style>

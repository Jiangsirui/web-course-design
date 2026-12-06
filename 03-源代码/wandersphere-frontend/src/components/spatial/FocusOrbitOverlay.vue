<template>
  <Transition name="focus-fade">
    <div v-if="visible" class="focus-sanctuary">
      <!-- Razor-thin Concentric Apple Watch Mindfulness Orbit Ring framing the Earth -->
      <svg class="focus-ring-svg" viewBox="0 0 600 600" aria-hidden="true">
        <circle cx="300" cy="300" r="272" class="ring-base" />
        <circle
          cx="300"
          cy="300"
          r="272"
          class="ring-progress"
          :style="{ strokeDashoffset: `${1709.03 * (1 - progress)}` }"
        />
      </svg>

      <!-- Whisper Bottom Sanctuary Bar -->
      <div class="focus-bar spatial-pill" @pointerdown.stop>
        <div class="fb-timer">
          <span class="fb-dot"></span>
          <span class="fb-clock">{{ formattedClock }}</span>
        </div>

        <span class="fb-sep"></span>

        <div class="fb-place">
          <span>{{ placeName }}</span>
          <span class="fb-weather">{{ weatherSummary }}</span>
        </div>

        <span class="fb-sep"></span>

        <div class="fb-presets">
          <button
            v-for="m in [15, 25, 45, 0]"
            :key="m"
            type="button"
            class="fb-chip"
            :class="{ active: presetMin === m }"
            @click="selectPreset(m)"
          >
            {{ m === 0 ? '∞' : `${m}m` }}
          </button>
        </div>

        <button type="button" class="fb-icon-btn" :title="soundOn ? '静音' : '开启声景'" @click="$emit('toggle-sound')">
          {{ soundOn ? '∿' : '×' }}
        </button>

        <button type="button" class="fb-exit" @click="$emit('exit')">退出巡航</button>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { ambientAudio } from '../../utils/ambientAudio'

const props = defineProps({
  visible: { type: Boolean, default: false },
  placeName: { type: String, default: '漫游星球' },
  weatherSummary: { type: String, default: '星海微风' },
  soundOn: { type: Boolean, default: false }
})

defineEmits(['exit', 'toggle-sound'])

const presetMin = ref(25)
const remainingSec = ref(25 * 60)
const elapsedSec = ref(0)
let timer = null

const progress = computed(() => {
  if (presetMin.value === 0) return (elapsedSec.value % 60) / 60
  const total = presetMin.value * 60
  return total > 0 ? 1 - remainingSec.value / total : 0
})

const formattedClock = computed(() => {
  const sec = presetMin.value === 0 ? elapsedSec.value : remainingSec.value
  const mm = Math.floor(sec / 60)
  const ss = sec % 60
  return `${String(mm).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
})

function selectPreset(min) {
  presetMin.value = min
  remainingSec.value = min * 60
  elapsedSec.value = 0
}

function startTimer() {
  stopTimer()
  timer = setInterval(() => {
    elapsedSec.value += 1
    if (presetMin.value > 0) {
      if (remainingSec.value > 0) {
        remainingSec.value -= 1
      } else {
        ambientAudio.playCapsuleBloom()
        remainingSec.value = presetMin.value * 60
      }
    }
  }, 1000)
}

function stopTimer() {
  if (timer) {
    clearInterval(timer)
    timer = null
  }
}

watch(
  () => props.visible,
  (on) => {
    if (on) {
      remainingSec.value = presetMin.value * 60
      elapsedSec.value = 0
      startTimer()
    } else {
      stopTimer()
    }
  },
  { immediate: true }
)

onUnmounted(stopTimer)
</script>

<style scoped>
.focus-sanctuary {
  position: fixed;
  inset: 0;
  z-index: 36;
  pointer-events: none;
  display: flex;
  align-items: center;
  justify-content: center;
}

.focus-ring-svg {
  width: min(76vh, 76vw, 620px);
  height: min(76vh, 76vw, 620px);
  transform: rotate(-90deg);
  opacity: 0.72;
}

.ring-base {
  fill: none;
  stroke: rgba(132, 118, 96, 0.16);
  stroke-width: 1;
}
[data-theme='night'] .ring-base {
  stroke: rgba(255, 255, 255, 0.09);
}

.ring-progress {
  fill: none;
  stroke: rgba(176, 134, 70, 0.58);
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-dasharray: 1709.03;
  transition: stroke-dashoffset 1s linear;
}
[data-theme='night'] .ring-progress {
  stroke: rgba(216, 195, 165, 0.56);
}

.focus-bar {
  position: fixed;
  left: 50%;
  bottom: 26px;
  transform: translateX(-50%);
  pointer-events: auto;
  height: 46px;
  padding: 0 8px 0 18px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  color: var(--text-primary);
}

.fb-timer {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}

.fb-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #6ce0b8;
  box-shadow: 0 0 10px rgba(108, 224, 184, 0.8);
  animation: breathe 3s ease-in-out infinite;
}

@keyframes breathe {
  0%, 100% { opacity: 0.45; transform: scale(0.9); }
  50% { opacity: 1; transform: scale(1.15); }
}

.fb-clock {
  font-family: var(--font-mono);
  font-size: 14px;
  font-weight: 600;
  letter-spacing: 0.04em;
}

.fb-sep {
  width: 1px;
  height: 16px;
  background: var(--glass-outline);
}

.fb-place {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  font-size: 12.5px;
  white-space: nowrap;
}

.fb-weather {
  color: var(--text-muted);
  font-size: 11.5px;
}

.fb-presets {
  display: inline-flex;
  gap: 3px;
}

.fb-chip {
  height: 26px;
  padding: 0 8px;
  border-radius: 999px;
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-family: var(--font-mono);
  font-size: 11px;
  cursor: pointer;
}
.fb-chip.active {
  background: rgba(148, 163, 184, 0.22);
  color: var(--text-primary);
}

.fb-icon-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-primary);
  cursor: pointer;
  flex-shrink: 0;
}

.fb-exit {
  height: 32px;
  padding: 0 14px;
  border-radius: 999px;
  border: none;
  background: rgba(255, 255, 255, 0.14);
  color: var(--text-primary);
  font-size: 12px;
  white-space: nowrap;
  flex-shrink: 0;
  cursor: pointer;
}
.fb-exit:hover {
  background: rgba(255, 255, 255, 0.24);
}

.focus-fade-enter-active,
.focus-fade-leave-active {
  transition: opacity 0.6s ease;
}
.focus-fade-enter-from,
.focus-fade-leave-to {
  opacity: 0;
}
</style>

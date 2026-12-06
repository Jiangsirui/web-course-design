<template>
  <Transition name="anti-slide">
    <div v-if="visible" class="antipode-wrap" @pointerdown.stop>
      <div class="antipode-card spatial-glass">
        <div class="ac-header">
          <div class="ac-title-row">
            <span class="ac-dot">⊕</span>
            <span class="ac-title">地心穿洞 · 对跖点镜像</span>
            <span class="ac-dist">12,742 km 穿心直距</span>
          </div>
          <div class="ac-tools">
            <button
              type="button"
              class="ac-pill"
              :class="{ active: xrayActive }"
              @click="$emit('toggle-xray')"
            >
              <span>{{ xrayActive ? '关闭地心透视' : '透视地心光束' }}</span>
            </button>
            <button type="button" class="ac-close" aria-label="关闭" @click="$emit('close')">×</button>
          </div>
        </div>

        <div v-if="loading" class="ac-loading">
          正在穿透地核解析对跖点气象与时区…
        </div>

        <template v-else-if="data">
          <div class="ac-twins">
            <!-- Origin Card -->
            <div class="twin-box">
              <div class="twin-kicker">出发坐标 · ORIGIN</div>
              <div class="twin-name">{{ data.origin.name }}</div>
              <div class="twin-sub">{{ data.origin.country }} · {{ fmtCoord(data.origin.lat, 'N', 'S') }} {{ fmtCoord(data.origin.lng, 'E', 'W') }}</div>
              <div class="twin-metrics">
                <span>{{ data.contrast.originSolarTime }}</span>
                <span>{{ data.contrast.originSeason }}</span>
                <span>{{ data.origin.liveTemp ?? 18 }}°C · {{ data.origin.weatherText || '晴朗' }}</span>
              </div>
            </div>

            <!-- Glowing Core Axis Divider -->
            <div class="twin-bridge">
              <div class="bridge-line"></div>
              <div class="bridge-delta">
                {{ data.contrast.tempDelta >= 0 ? `+${data.contrast.tempDelta}°C` : `${data.contrast.tempDelta}°C` }}
              </div>
              <div class="bridge-sub">12h 昼夜倒置</div>
              <div class="bridge-line"></div>
            </div>

            <!-- Antipode Card -->
            <div class="twin-box antipode-side">
              <div class="twin-kicker">地球正背面 · ANTIPODE</div>
              <div class="twin-name">{{ data.antipode.name }}</div>
              <div class="twin-sub">{{ data.antipode.country }} · {{ fmtCoord(data.antipode.lat, 'N', 'S') }} {{ fmtCoord(data.antipode.lng, 'E', 'W') }}</div>
              <div class="twin-metrics">
                <span>{{ data.contrast.antipodeSolarTime }}</span>
                <span>{{ data.contrast.antipodeSeason }}</span>
                <span>{{ data.antipode.liveTemp ?? 16 }}°C · {{ data.antipode.weatherText || '海风' }}</span>
              </div>
            </div>
          </div>

          <!-- Real SSE Streaming Dual-Hemisphere Poetic Contrast -->
          <div class="ac-poem">
            <span class="poem-mark">“</span>
            <p class="poem-text">
              {{ poemText || '正在聆听地球正反两面此刻的回响…' }}
              <span v-if="streaming" class="stream-cursor"></span>
            </p>
          </div>

          <div class="ac-footer">
            <button type="button" class="ac-action primary" @click="$emit('land-antipode', data.antipode)">
              <span>降落探索对跖点</span>
            </button>
            <button type="button" class="ac-action" @click="$emit('return-origin', data.origin)">
              <span>飞回出发地</span>
            </button>
          </div>
        </template>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { onUnmounted, ref, watch } from 'vue'
import { readSseStream } from '../../api/client'

const props = defineProps({
  visible: { type: Boolean, default: false },
  loading: { type: Boolean, default: false },
  data: { type: Object, default: null },
  xrayActive: { type: Boolean, default: false }
})

defineEmits(['close', 'toggle-xray', 'land-antipode', 'return-origin'])

const poemText = ref('')
const streaming = ref(false)
let abortCtrl = null

function fmtCoord(v, p, n) {
  const num = Number(v || 0)
  return `${Math.abs(num).toFixed(2)}°${num >= 0 ? p : n}`
}

function stopStream() {
  if (abortCtrl) {
    abortCtrl.abort()
    abortCtrl = null
  }
  streaming.value = false
}

watch(
  () => props.data,
  (val) => {
    stopStream()
    poemText.value = ''
    if (!val || !props.visible) return

    abortCtrl = new AbortController()
    streaming.value = true
    const qs = new URLSearchParams({
      originName: val.origin?.name || '出发坐标',
      antipodeName: val.antipode?.name || '地球背面',
      originWeather: `${val.origin?.liveTemp ?? 18}°C ${val.origin?.weatherText || '微风'}`,
      antipodeWeather: `${val.antipode?.liveTemp ?? 16}°C ${val.antipode?.weatherText || '远洋'}`,
      originTime: val.contrast?.originSolarTime || '12:00',
      antipodeTime: val.contrast?.antipodeSolarTime || '00:00',
      isAntipodeOcean: String(Boolean(val.contrast?.isAntipodeOcean))
    }).toString()

    readSseStream(`/api/explore/antipode/lore/stream?${qs}`, {
      signal: abortCtrl.signal,
      onChunk: (payload) => {
        if (payload?.delta) poemText.value += payload.delta
      },
      onDone: () => {
        streaming.value = false
      },
      onError: () => {
        streaming.value = false
        if (!poemText.value) {
          poemText.value = `当你驻足于${val.origin?.name}，脚下 12,742 公里外正是${val.antipode?.name}。昼夜与季节在同一秒彼此镜像，两端正无声共享同一颗蓝色星球。`
        }
      }
    })
  },
  { immediate: true }
)

watch(
  () => props.visible,
  (v) => {
    if (!v) stopStream()
  }
)

onUnmounted(stopStream)
</script>

<style scoped>
.antipode-wrap {
  position: fixed;
  left: 50%;
  bottom: 92px;
  transform: translateX(-50%);
  z-index: 42;
  width: min(740px, calc(100vw - 28px));
}

.antipode-card {
  border-radius: 28px;
  padding: 20px 22px;
  color: var(--text-primary);
}

.ac-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 14px;
}

.ac-title-row {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.ac-dot {
  color: var(--accent-champagne);
  font-size: 16px;
}

.ac-title {
  font-size: 14.5px;
  font-weight: 600;
}

.ac-dist {
  font-family: var(--font-mono);
  font-size: 11px;
  color: var(--accent-champagne);
  background: rgba(176, 138, 72, 0.13);
  padding: 3px 10px;
  border-radius: 999px;
}

.ac-tools {
  display: flex;
  align-items: center;
  gap: 8px;
}

.ac-pill {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 210, 117, 0.35);
  background: rgba(255, 210, 117, 0.12);
  color: var(--text-primary);
  font-size: 11.5px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.ac-pill.active,
.ac-pill:hover {
  background: rgba(255, 210, 117, 0.28);
}

.ac-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-primary);
  font-size: 17px;
  cursor: pointer;
  display: grid;
  place-items: center;
}

.ac-loading {
  padding: 26px 0;
  text-align: center;
  font-size: 13px;
  color: var(--text-secondary);
}

.ac-twins {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  gap: 12px;
  align-items: stretch;
  margin-bottom: 14px;
}

.twin-box {
  padding: 13px 14px;
  border-radius: 18px;
  background: rgba(148, 163, 184, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.twin-box.antipode-side {
  border-color: rgba(255, 210, 117, 0.28);
  background: linear-gradient(155deg, rgba(255, 210, 117, 0.11), rgba(148, 163, 184, 0.08));
}

.twin-kicker {
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.12em;
  color: var(--text-muted);
}

.twin-name {
  font-family: var(--font-display);
  font-size: 18px;
  color: var(--text-primary);
}

.twin-sub {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-secondary);
}

.twin-metrics {
  margin-top: 6px;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  font-size: 11px;
  color: var(--text-secondary);
}
.twin-metrics span {
  background: rgba(148, 163, 184, 0.12);
  padding: 2px 8px;
  border-radius: 999px;
}

.twin-bridge {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  padding: 0 4px;
}

.bridge-line {
  width: 1px;
  flex: 1;
  min-height: 12px;
  background: linear-gradient(180deg, transparent, rgba(255, 210, 117, 0.65), transparent);
}

.bridge-delta {
  font-family: var(--font-mono);
  font-size: 12.5px;
  font-weight: 700;
  color: var(--accent-champagne);
}

.bridge-sub {
  font-size: 10px;
  color: var(--text-muted);
  white-space: nowrap;
}

.ac-poem {
  display: flex;
  gap: 8px;
  padding: 12px 16px;
  border-radius: 18px;
  background: rgba(164, 146, 118, 0.08);
  margin-bottom: 14px;
}

.poem-mark {
  font-family: var(--font-en-serif);
  font-size: 26px;
  line-height: 1;
  color: var(--accent-champagne);
  opacity: 0.72;
}

.poem-text {
  margin: 0;
  font-size: 13px;
  line-height: 1.65;
  color: var(--text-secondary);
}

.stream-cursor {
  display: inline-block;
  width: 6px;
  height: 13px;
  background: #ffd275;
  vertical-align: middle;
  margin-left: 3px;
  animation: blink 0.8s steps(2) infinite;
}

@keyframes blink {
  50% { opacity: 0; }
}

.ac-footer {
  display: flex;
  gap: 8px;
}

.ac-action {
  height: 36px;
  padding: 0 16px;
  border-radius: 999px;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.12);
  color: var(--text-primary);
  font-size: 12.5px;
  font-weight: 500;
  cursor: pointer;
  transition: all 0.2s ease;
}
.ac-action:hover {
  background: rgba(148, 163, 184, 0.22);
}
.ac-action.primary {
  flex: 1;
  background: linear-gradient(135deg, rgba(246, 189, 86, 0.30), rgba(234, 138, 60, 0.24));
  border-color: rgba(255, 214, 134, 0.45);
}

.anti-slide-enter-active,
.anti-slide-leave-active {
  transition: opacity 0.28s ease, transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}
.anti-slide-enter-from,
.anti-slide-leave-to {
  opacity: 0;
  transform: translate(-50%, 24px) scale(0.96);
}

@media (max-width: 640px) {
  .ac-twins { grid-template-columns: 1fr; }
  .twin-bridge { flex-direction: row; }
  .bridge-line { height: 1px; width: 24px; flex: 1; }
}
</style>

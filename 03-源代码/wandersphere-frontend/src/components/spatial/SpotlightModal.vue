<template>
  <Transition name="spot-fade">
    <div v-if="visible" class="spotlight-backdrop" @click.self="$emit('close')">
      <div class="spotlight-sheet spatial-glass" role="dialog" aria-label="心境瞬移与搜索">
        <div class="spot-input-row">
          <svg viewBox="0 0 24 24" class="spot-ic"><circle cx="11" cy="11" r="6.5" /><path d="M16 16l4.2 4.2" /></svg>
          <input
            ref="inputRef"
            v-model="query"
            type="text"
            class="spot-input"
            placeholder="输入城市，或此刻心情…"
            @keydown.esc="$emit('close')"
            @keydown.enter="pickFirst"
          />
          <button v-if="query" type="button" class="spot-clear" @click="query = ''">×</button>
          <span class="spot-kbd">ESC</span>
        </div>

        <!-- Poetic Mood Quick Chips -->
        <div class="mood-chips">
          <button
            v-for="chip in MOOD_CHIPS"
            :key="chip.q"
            type="button"
            class="mood-chip"
            :class="{ active: query === chip.q }"
            @click="applyMood(chip.q)"
          >
            <span class="mc-ic">{{ chip.icon }}</span>
            <span>{{ chip.label }}</span>
          </button>
        </div>

        <!-- Live Solar + Weather Matched Results -->
        <div class="spot-results soft-scroll">
          <div v-if="loading" class="spot-loading">正在感知此刻全球光影与气象…</div>
          <template v-else-if="results.length">
            <button
              v-for="item in results"
              :key="item.id || item.placeId"
              type="button"
              class="spot-row"
              @click="selectPlace(item)"
            >
              <img
                v-if="item.artworks?.watercolor"
                :src="item.artworks.watercolor"
                :alt="item.name"
                class="sr-thumb"
              />
              <div class="sr-main">
                <div class="sr-top">
                  <span class="sr-name">{{ item.name }}</span>
                  <span class="sr-country">{{ item.country }}</span>
                  <span class="sr-phase" :class="`p-${(item.solarPhase || 'DAY').toLowerCase()}`">
                    {{ phaseText(item.solarPhase) }}
                  </span>
                </div>
                <p class="sr-reason">{{ item.matchReason || item.tagline }}</p>
              </div>
              <div class="sr-telemetry">
                <span class="sr-temp">{{ item.estTemp ?? 18 }}°C</span>
                <span class="sr-time">{{ item.localSolarTime || '--:--' }}</span>
              </div>
            </button>
          </template>
          <div v-else class="spot-empty">换一个心境或地名试试，比如“冰岛”、“正在下雪”或“失眠阳光”。</div>
        </div>
      </div>
    </div>
  </Transition>
</template>

<script setup>
import { nextTick, ref, watch } from 'vue'
import { api } from '../../api/client'
import { LANDMARKS } from '../../data/landmarks'
import { findGoldenHourPlaces, getSolarInfo } from '../../utils/astronomy'

const props = defineProps({
  visible: { type: Boolean, default: false },
  solarUtcHour: { type: Number, required: true }
})

const emit = defineEmits(['close', 'select-place', 'highlights-change'])

const MOOD_CHIPS = [
  { icon: '☀', label: '正在日落', q: '此刻正在日落' },
  { icon: '❄', label: '看雪', q: '正在下雪' },
  { icon: '〰', label: '22℃ 微风', q: '22℃微风' },
  { icon: '◐', label: '去阳光里', q: '失眠想晒最暖的阳光' },
  { icon: '✦', label: '星空下', q: '静谧星空夜色' },
  { icon: '≈', label: '无人秘境', q: '远离尘嚣的无人秘境' }
]

const inputRef = ref(null)
const query = ref('')
const results = ref([])
const loading = ref(false)
let debounceTimer = null

function phaseText(phase) {
  switch (phase) {
    case 'GOLDEN_SUNSET': return '黄金日落'
    case 'GOLDEN_DAWN': return '破晓晨光'
    case 'TWILIGHT': return '蓝调暮色'
    case 'NIGHT': return '静谧星夜'
    default: return '日照白昼'
  }
}

function localFallbackMatch(q) {
  const ql = (q || '').trim().toLowerCase()
  if (!ql || ql.includes('日落')) {
    return findGoldenHourPlaces(LANDMARKS, props.solarUtcHour, 'SUNSET')
      .slice(0, 5)
      .map(({ landmark, solar }) => ({
        ...landmark,
        solarPhase: solar.phase,
        localSolarTime: solar.localTime,
        estTemp: landmark.climate?.temp?.[new Date().getMonth()] ?? 18,
        matchReason: solar.phase === 'GOLDEN_SUNSET'
          ? `此刻太阳正悬于地平线上 ${Math.max(0.2, solar.elevation)}°，正值绝美黄金暮光`
          : landmark.tagline
      }))
  }
  return LANDMARKS.filter((l) =>
    `${l.name} ${l.enName} ${l.country} ${l.continent} ${l.tagline}`.toLowerCase().includes(ql)
  )
    .slice(0, 6)
    .map((l) => {
      const solar = getSolarInfo(l.lat, l.lng, props.solarUtcHour)
      return {
        ...l,
        solarPhase: solar.phase,
        localSolarTime: solar.localTime,
        estTemp: l.climate?.temp?.[new Date().getMonth()] ?? 18,
        matchReason: l.tagline
      }
    })
}

async function runSearch(q) {
  loading.value = true
  try {
    const data = await api.moodTeleport(q, props.solarUtcHour)
    if (data?.items?.length) {
      results.value = data.items
      emit('highlights-change', data.items.slice(0, 4))
      return
    }
  } catch {
    // fallback seamlessly
  } finally {
    loading.value = false
  }
  const fb = localFallbackMatch(q)
  results.value = fb
  emit('highlights-change', fb.slice(0, 4))
}

function applyMood(q) {
  query.value = q
}

function selectPlace(item) {
  emit('highlights-change', [])
  emit('select-place', item)
  emit('close')
}

function pickFirst() {
  if (results.value.length > 0) selectPlace(results.value[0])
}

watch(
  () => props.visible,
  async (open) => {
    if (open) {
      await nextTick()
      inputRef.value?.focus()
      runSearch(query.value)
    } else {
      emit('highlights-change', [])
    }
  }
)

watch(query, (val) => {
  if (!props.visible) return
  clearTimeout(debounceTimer)
  debounceTimer = setTimeout(() => runSearch(val), 180)
})
</script>

<style scoped>
.spotlight-backdrop {
  position: fixed;
  inset: 0;
  z-index: 60;
  display: flex;
  justify-content: center;
  align-items: flex-start;
  padding-top: min(13vh, 110px);
  background: rgba(235, 229, 218, 0.45);
  backdrop-filter: blur(10px);
}
[data-theme='night'] .spotlight-backdrop {
  background: rgba(4, 6, 10, 0.48);
}

.spotlight-sheet {
  width: min(590px, calc(100vw - 28px));
  border-radius: 26px;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  max-height: 70vh;
}

.spot-input-row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 16px 18px;
  border-bottom: 1px solid var(--glass-outline);
}

.spot-ic {
  width: 18px;
  height: 18px;
  fill: none;
  stroke: var(--text-muted);
  stroke-width: 1.8;
  stroke-linecap: round;
  flex-shrink: 0;
}

.spot-input {
  flex: 1;
  border: none;
  outline: none;
  background: transparent;
  color: var(--text-primary);
  font-size: 15.5px;
  font-family: var(--font-sans);
}
.spot-input::placeholder {
  color: var(--text-muted);
}

.spot-clear {
  width: 22px;
  height: 22px;
  border-radius: 50%;
  border: none;
  background: rgba(148, 163, 184, 0.22);
  color: var(--text-primary);
  cursor: pointer;
}

.spot-kbd {
  font-family: var(--font-mono);
  font-size: 10px;
  padding: 3px 7px;
  border-radius: 6px;
  border: 1px solid var(--glass-outline);
  color: var(--text-muted);
}

.mood-chips {
  display: flex;
  flex-wrap: wrap;
  gap: 7px;
  padding: 12px 18px;
  border-bottom: 1px solid var(--glass-outline);
}

.mood-chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 12px;
  border-radius: 999px;
  border: 1px solid var(--glass-outline);
  background: rgba(148, 163, 184, 0.10);
  color: var(--text-secondary);
  font-size: 12px;
  cursor: pointer;
  transition: all 0.2s ease;
}
.mood-chip:hover,
.mood-chip.active {
  color: var(--text-primary);
  background: rgba(247, 199, 116, 0.20);
  border-color: rgba(247, 199, 116, 0.45);
}

.mc-ic {
  font-size: 11px;
  opacity: 0.85;
}

.spot-results {
  overflow-y: auto;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.spot-loading,
.spot-empty {
  padding: 28px 18px;
  text-align: center;
  font-size: 13px;
  color: var(--text-muted);
}

.spot-row {
  display: flex;
  align-items: center;
  gap: 13px;
  width: 100%;
  padding: 10px 12px;
  border-radius: 16px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--text-primary);
  text-align: left;
  cursor: pointer;
  transition: background 0.18s ease, border-color 0.18s ease;
}
.spot-row:hover {
  background: rgba(148, 163, 184, 0.14);
  border-color: rgba(255, 255, 255, 0.12);
}

.sr-thumb {
  width: 48px;
  height: 48px;
  border-radius: 12px;
  object-fit: cover;
  flex-shrink: 0;
}

.sr-main {
  flex: 1;
  min-width: 0;
}

.sr-top {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-bottom: 3px;
}

.sr-name {
  font-family: var(--font-rounded);
  font-size: 15px;
  font-weight: 800;
}

.sr-country {
  font-size: 11.5px;
  color: var(--text-muted);
}

.sr-phase {
  font-size: 10px;
  font-weight: 600;
  padding: 2px 7px;
  border-radius: 999px;
}
.sr-phase.p-golden_sunset {
  background: rgba(218, 134, 54, 0.16);
  color: #a65c1c;
}
.sr-phase.p-golden_dawn {
  background: rgba(196, 152, 42, 0.16);
  color: #8f6b18;
}
.sr-phase.p-night,
.sr-phase.p-twilight {
  background: rgba(104, 114, 198, 0.14);
  color: #4f589e;
}
.sr-phase.p-day {
  background: rgba(66, 138, 184, 0.14);
  color: #2e6d94;
}
[data-theme='night'] .sr-phase.p-golden_sunset { color: #fdba74; }
[data-theme='night'] .sr-phase.p-golden_dawn { color: #fde047; }
[data-theme='night'] .sr-phase.p-night,
[data-theme='night'] .sr-phase.p-twilight { color: #c7d2fe; }
[data-theme='night'] .sr-phase.p-day { color: #7dd3fc; }

.sr-reason {
  margin: 0;
  font-size: 12px;
  color: var(--text-secondary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.sr-telemetry {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 2px;
  flex-shrink: 0;
}

.sr-temp {
  font-family: var(--font-mono);
  font-size: 13.5px;
  font-weight: 600;
}

.sr-time {
  font-family: var(--font-mono);
  font-size: 10.5px;
  color: var(--text-muted);
}

.spot-fade-enter-active,
.spot-fade-leave-active {
  transition: opacity 0.22s ease;
}
.spot-fade-enter-active .spotlight-sheet,
.spot-fade-leave-active .spotlight-sheet {
  transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.22s ease;
}
.spot-fade-enter-from,
.spot-fade-leave-to {
  opacity: 0;
}
.spot-fade-enter-from .spotlight-sheet,
.spot-fade-leave-to .spotlight-sheet {
  transform: translateY(-14px) scale(0.96);
  opacity: 0;
}
</style>

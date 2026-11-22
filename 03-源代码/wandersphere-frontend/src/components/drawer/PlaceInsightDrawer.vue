<template>
  <Transition name="drawer-slide">
    <aside v-if="visible && place" class="insight-drawer glass-panel soft-scroll">
      <!-- Top Header -->
      <div class="drawer-header">
        <div class="header-titles">
          <div class="eyebrow-row">
            <span class="rarity-pill" :class="`r-${place.rarity || 'R'}`">{{ place.rarity || 'EXPLORE' }}</span>
            <span class="country-text">{{ place.country }}</span>
            <span v-if="!place.isFlagship" class="live-badge">实时解码</span>
          </div>
          <h2 class="drawer-place-name">{{ place.name }}</h2>
          <div class="drawer-en-coord">
            <template v-if="place.isFlagship">
              <span>{{ place.enName }}</span>
              <span>·</span>
            </template>
            <span class="mono-coord">{{ formatCoord(place.lat, 'N', 'S') }} {{ formatCoord(place.lng, 'E', 'W') }}</span>
          </div>
        </div>
        <button class="close-btn" type="button" title="关闭面板" @click="emit('close')">✕</button>
      </div>

      <!-- Loading state indicator when resolving live Geo/Weather -->
      <div v-if="loading" class="resolving-banner">
        <span class="pulse-dot"></span> 正在同步全球气象与高程信息...
      </div>

      <!-- Weather & Elevation Glass Capsules -->
      <div class="weather-strip">
        <div class="w-pill">
          <span class="w-label">实时天气</span>
          <span class="w-val">{{ place.liveTemp ?? '--' }}°C · {{ place.weatherText || '微风' }}</span>
        </div>
        <div class="w-pill">
          <span class="w-label">海拔 / 风速</span>
          <span class="w-val">{{ place.elevation ?? 0 }}m · {{ place.windSpeed ?? 8 }}km/h</span>
        </div>
        <div class="w-pill">
          <span class="w-label">当地时间</span>
          <span class="w-val">{{ place.localTime || '--:--' }}</span>
        </div>
      </div>

      <!-- Multi-Style Interactive Postcard Showcase (3 Styles + 3D Flip + Export) -->
      <div class="artwork-showcase">
        <div class="style-switcher-row">
          <span class="section-mini-label">视觉风物画框</span>
          <div v-if="place.hasMultiStyle" class="style-segmented">
            <button
              v-for="s in artStyles"
              :key="s.id"
              class="seg-btn"
              :class="{ active: activeStyle === s.id }"
              @click="activeStyle = s.id"
            >
              {{ s.shortLabel }}
            </button>
          </div>
          <span v-else-if="place.isFlagship" class="biome-style-pill">手绘水彩绘本 · 典藏画作</span>
          <span v-else class="biome-style-pill">通用地貌 · 立体微缩模型</span>
        </div>

        <div class="flip-stage">
          <div class="flip-inner" :class="{ 'is-flipped': isPostcardFlipped }">
            <!-- Front Artwork -->
            <div class="flip-front" :class="{ 'face-hidden': isPostcardFlipped }" @click="isPostcardFlipped = true">
              <img :src="currentArtwork" :alt="place.name" class="showcase-img" />
              <div class="artwork-caption-bar">
                <span>{{ currentStyleShort }}</span>
                <span class="flip-hint-chip">↻ 翻面</span>
              </div>
            </div>

            <!-- Back Postcard Editor -->
            <div class="flip-back" :class="{ 'face-hidden': !isPostcardFlipped }">
              <div class="back-paper">
                <div class="back-top-row">
                  <span class="back-stamp-title">WANDERSPHERE POSTCARD</span>
                  <button class="back-return-btn" type="button" @click.stop="isPostcardFlipped = false">
                    ↺ 看正面画作
                  </button>
                </div>
                <textarea
                  v-model="localNote"
                  class="back-note-textarea"
                  rows="4"
                  placeholder="在这里写下一段给自己的旅行寄语..."
                  @blur="saveNote"
                ></textarea>
                <div class="back-bottom-row">
                  <span>推荐季节：{{ place.bestMonths }}</span>
                  <button class="export-btn" type="button" :disabled="isExporting" @click.stop="handleExportPng">
                    {{ isExporting ? '生成中...' : '⬇ 保存高清明信片' }}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Streaming / Typewriter Cultural & Geographic Lore -->
      <div class="lore-section">
        <div class="lore-tabs">
          <button
            v-for="tab in loreTabs"
            :key="tab.key"
            class="lore-tab-btn"
            :class="{ active: activeLoreTab === tab.key }"
            @click="activeLoreTab = tab.key"
          >
            {{ tab.label }}
          </button>
        </div>
        <div class="lore-body">
          <p class="lore-text">{{ streamedText }}</p>
        </div>
        <div class="tags-row">
          <span v-for="tag in place.tags" :key="tag" class="lore-tag"># {{ tag }}</span>
        </div>
      </div>

      <!-- ECharts Climate Comfort Curve -->
      <div class="climate-section">
        <div class="climate-head">
          <span class="section-mini-label">四季气候舒适度趋势</span>
          <span class="best-season">最佳造访：{{ place.bestMonths }}</span>
        </div>
        <ClimateChart :climate="place.climate" :theme="theme" />
      </div>

      <!-- Bottom Action Dock -->
      <div class="drawer-actions">
        <button
          class="glass-btn action-flex"
          :class="{ active: isLit }"
          type="button"
          @click="emit('toggle-footprint', place)"
        >
          {{ isLit ? '★ 已点亮足迹' : '☆ 点亮此地足迹' }}
        </button>
        <button
          class="glass-btn action-flex primary-btn"
          type="button"
          @click="emit('add-to-route', place)"
        >
          {{ inRoute ? '✓ 已在漫游路线中' : '+ 加入漫游路线' }}
        </button>
      </div>
    </aside>
  </Transition>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { ART_STYLES } from '../../data/landmarks'
import { exportPostcardPng } from '../../utils/postcardExport'
import ClimateChart from './ClimateChart.vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  place: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  theme: { type: String, default: 'day' },
  isLit: { type: Boolean, default: false },
  inRoute: { type: Boolean, default: false },
  savedNote: { type: String, default: '' },
  initialStyle: { type: String, default: 'watercolor' }
})

const emit = defineEmits(['close', 'toggle-footprint', 'add-to-route', 'save-note'])

const artStyles = ART_STYLES
const activeStyle = ref(props.initialStyle || 'watercolor')
const isPostcardFlipped = ref(false)
const localNote = ref('')
const isExporting = ref(false)

const loreTabs = [
  { key: 'geology', label: '地貌成因' },
  { key: 'architecture', label: '特色建筑' },
  { key: 'travelNote', label: '漫游笔记' }
]
const activeLoreTab = ref('geology')
const streamedText = ref('')
let streamTimer = null

const currentArtwork = computed(() => {
  if (!props.place?.artworks) return '/artworks/guilin_watercolor.webp'
  return (
    props.place.artworks[activeStyle.value] ||
    props.place.artworks.watercolor ||
    props.place.artworks.diorama ||
    '/artworks/guilin_watercolor.webp'
  )
})

const currentStyleShort = computed(() => {
  if (!props.place?.isFlagship) {
    return '立体微缩地貌'
  }
  if (!props.place?.hasMultiStyle) {
    return '手绘水彩绘本'
  }
  const found = artStyles.find((s) => s.id === activeStyle.value)
  return found ? found.label : '手绘水彩绘本'
})

function startTypewriter(fullText) {
  if (streamTimer) clearInterval(streamTimer)
  if (!fullText) {
    streamedText.value = ''
    return
  }
  streamedText.value = ''
  const chars = Array.from(fullText)
  let idx = 0
  streamTimer = setInterval(() => {
    idx += 2
    streamedText.value = chars.slice(0, idx).join('')
    if (idx >= chars.length) {
      clearInterval(streamTimer)
      streamTimer = null
    }
  }, 18)
}

watch(
  () => [props.place?.id, activeLoreTab.value],
  () => {
    const text = props.place?.lore?.[activeLoreTab.value] || ''
    startTypewriter(text)
  },
  { immediate: true }
)

watch(
  () => props.place,
  (newPlace) => {
    isPostcardFlipped.value = false
    activeLoreTab.value = 'geology'
    localNote.value = props.savedNote || newPlace?.defaultNote || newPlace?.tagline || ''
  },
  { immediate: true }
)

watch(
  () => props.initialStyle,
  (val) => {
    if (val) activeStyle.value = val
  }
)

watch(
  () => props.savedNote,
  (val) => {
    if (val) localNote.value = val
  }
)

function saveNote() {
  if (props.place) {
    emit('save-note', { placeId: props.place.id, note: localNote.value })
  }
}

async function handleExportPng() {
  if (!props.place || isExporting.value) return
  isExporting.value = true
  saveNote()
  try {
    const found = artStyles.find((s) => s.id === activeStyle.value)
    await exportPostcardPng({
      place: props.place,
      styleLabel: found?.label || '风物景观',
      artworkUrl: currentArtwork.value,
      note: localNote.value
    })
  } finally {
    isExporting.value = false
  }
}

function formatCoord(val, pos, neg) {
  const n = Number(val || 0)
  return `${Math.abs(n).toFixed(2)}°${n >= 0 ? pos : neg}`
}

onUnmounted(() => {
  if (streamTimer) clearInterval(streamTimer)
})
</script>

<style scoped>
.insight-drawer {
  position: fixed;
  top: 74px;
  right: 18px;
  bottom: 18px;
  width: 422px;
  max-width: calc(100vw - 36px);
  z-index: 20;
  border-radius: 24px;
  padding: 18px 18px 16px;
  display: flex;
  flex-direction: column;
  gap: 13px;
  overflow-y: auto;
}

.drawer-header {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.eyebrow-row {
  display: flex;
  align-items: center;
  gap: 7px;
  margin-bottom: 4px;
}

.rarity-pill {
  font-size: 10px;
  font-weight: 800;
  padding: 2px 7px;
  border-radius: 99px;
}

.r-SSR {
  background: linear-gradient(135deg, #fce7a8, #eab45b);
  color: #4b2d03;
}

.r-SR {
  background: linear-gradient(135deg, #d7efff, #99c4f7);
  color: #16355c;
}

.r-R {
  background: #e1f2eb;
  color: #1e5745;
}

.country-text {
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
}

.live-badge {
  font-size: 10px;
  padding: 1px 6px;
  border-radius: 99px;
  background: var(--accent-soft);
  color: var(--accent-primary);
  font-weight: 600;
}

.drawer-place-name {
  margin: 0;
  font-family: var(--font-display);
  font-size: 22px;
  font-weight: 700;
  letter-spacing: 0.04em;
  color: var(--text-primary);
  line-height: 1.24;
}

.drawer-en-coord {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-family: var(--font-display);
  font-style: italic;
  font-size: 12px;
  color: var(--text-muted);
  margin-top: 3px;
}

.mono-coord {
  font-family: var(--font-mono);
  font-style: normal;
  color: var(--accent-primary);
}

.close-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid var(--glass-outline);
  background: rgba(255, 255, 255, 0.45);
  color: var(--text-secondary);
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.close-btn:hover {
  background: rgba(255, 255, 255, 0.85);
  color: var(--text-primary);
}

.resolving-banner {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 12px;
  color: var(--accent-primary);
  background: var(--accent-soft);
  padding: 6px 12px;
  border-radius: 10px;
}

.pulse-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: var(--accent-primary);
  animation: pulseAnim 1.1s infinite ease-in-out;
}

@keyframes pulseAnim {
  0%, 100% {
    opacity: 0.35;
    transform: scale(0.8);
  }
  50% {
    opacity: 1;
    transform: scale(1.25);
  }
}

.weather-strip {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 7px;
}

.w-pill {
  background: rgba(255, 255, 255, 0.45);
  border: 1px solid var(--glass-outline);
  border-radius: 12px;
  padding: 7px 9px;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

[data-theme='night'] .w-pill {
  background: rgba(255, 255, 255, 0.06);
}

.w-label {
  font-size: 10px;
  color: var(--text-muted);
}

.w-val {
  font-size: 11.5px;
  font-weight: 700;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.artwork-showcase {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.style-switcher-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.section-mini-label {
  font-size: 12px;
  font-weight: 700;
  color: var(--text-secondary);
}

.style-segmented {
  display: inline-flex;
  background: rgba(120, 148, 175, 0.14);
  padding: 3px;
  border-radius: 99px;
  gap: 2px;
}

.seg-btn {
  border: none;
  background: transparent;
  color: var(--text-secondary);
  font-size: 11px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 99px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.seg-btn.active {
  background: #ffffff;
  color: #1f3549;
  box-shadow: 0 2px 8px rgba(24, 48, 72, 0.12);
}

.flip-stage {
  perspective: 1100px;
  width: 100%;
  aspect-ratio: 4 / 3;
}

.flip-inner {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  will-change: transform;
  transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
}

.flip-inner.is-flipped {
  transform: rotateY(180deg);
}

.flip-front,
.flip-back {
  position: absolute;
  inset: 0;
  border-radius: 16px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
}

.flip-front {
  transform: rotateY(0deg) translateZ(1px);
  z-index: 2;
}

.face-hidden {
  pointer-events: none !important;
}

.biome-style-pill {
  font-size: 11px;
  font-weight: 600;
  color: var(--accent-primary);
  background: var(--accent-soft);
  padding: 3px 10px;
  border-radius: 99px;
}

.flip-front {
  cursor: pointer;
  background: #eef4f8;
  box-shadow: 0 10px 26px rgba(28, 56, 82, 0.12);
}

.showcase-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transition: transform 0.45s ease;
}

.flip-front:hover .showcase-img {
  transform: scale(1.025);
}

.artwork-caption-bar {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  padding: 6px 10px;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.78);
  backdrop-filter: blur(12px);
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 10.5px;
  color: #253646;
}

.flip-hint-chip {
  font-weight: 700;
  color: #2d7298;
}

.flip-back {
  transform: rotateY(180deg) translateZ(1px);
  z-index: 3;
  background: linear-gradient(145deg, #fcfaf4 0%, #f3eee1 100%);
  border: 2px solid #ffffff;
  box-shadow: 0 10px 26px rgba(28, 56, 82, 0.14);
  padding: 12px;
}

.back-paper {
  width: 100%;
  height: 100%;
  border: 1px dashed #d3cbb8;
  border-radius: 10px;
  padding: 11px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #263340;
}

.back-top-row,
.back-bottom-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
}

.back-stamp-title {
  font-family: var(--font-mono);
  font-weight: 700;
  color: #2d7298;
  letter-spacing: 0.7px;
}

.back-return-btn,
.export-btn {
  border: none;
  border-radius: 99px;
  padding: 4px 10px;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
}

.back-return-btn {
  background: rgba(45, 114, 152, 0.12);
  color: #2d7298;
}

.export-btn {
  background: #2d7298;
  color: #ffffff;
}

.back-note-textarea {
  width: 100%;
  border: 1px solid #dfd8c7;
  background: rgba(255, 255, 255, 0.78);
  border-radius: 10px;
  padding: 9px 11px;
  font-family: var(--font-sans);
  font-size: 12.5px;
  line-height: 1.6;
  color: #2c3a47;
  resize: none;
  outline: none;
}

.lore-section {
  background: rgba(255, 255, 255, 0.44);
  border: 1px solid var(--glass-outline);
  border-radius: 16px;
  padding: 11px 12px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

[data-theme='night'] .lore-section {
  background: rgba(255, 255, 255, 0.05);
}

.lore-tabs {
  display: flex;
  gap: 6px;
}

.lore-tab-btn {
  border: none;
  background: transparent;
  color: var(--text-muted);
  font-size: 12px;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 8px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.lore-tab-btn.active {
  background: var(--accent-soft);
  color: var(--accent-primary);
}

.lore-body {
  min-height: 68px;
}

.lore-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.65;
  color: var(--text-primary);
}

.tags-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.lore-tag {
  font-size: 10.5px;
  color: var(--accent-sage);
  background: rgba(74, 143, 122, 0.11);
  padding: 2px 8px;
  border-radius: 99px;
}

.climate-section {
  background: rgba(255, 255, 255, 0.44);
  border: 1px solid var(--glass-outline);
  border-radius: 16px;
  padding: 10px 12px 6px;
}

[data-theme='night'] .climate-section {
  background: rgba(255, 255, 255, 0.05);
}

.climate-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-bottom: 4px;
}

.best-season {
  font-size: 11px;
  color: var(--accent-warm);
  font-weight: 600;
}

.drawer-actions {
  display: flex;
  gap: 8px;
  margin-top: auto;
  padding-top: 2px;
}

.action-flex {
  flex: 1;
  padding: 10px 12px;
}

.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), opacity 0.32s ease;
}

.drawer-slide-enter-from,
.drawer-slide-leave-to {
  transform: translateX(36px);
  opacity: 0;
}
</style>

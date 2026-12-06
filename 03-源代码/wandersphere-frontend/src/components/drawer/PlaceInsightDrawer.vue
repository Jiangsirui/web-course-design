<template>
  <Transition name="drawer-slide">
    <aside v-if="visible && place" class="storybook-drawer spatial-glass" @pointerdown.stop>
      <div class="drawer-scroll soft-scroll">
        <!-- 1. FRAMED CARTOON-WATERCOLOR PICTURE WINDOW (flips into interactive Postcard!) -->
        <div class="picture-mat">
          <div class="hero-stage">
            <div class="hero-flipper" :class="{ 'is-flipped': isPostcardFlipped }">
              <!-- FRONT: Pure Bright Watercolor Illustration (ZERO dark overlay!) -->
              <div class="hero-face hero-front" :class="{ 'face-hidden': isPostcardFlipped }">
                <img :src="currentArtwork" :alt="place.name" class="hero-img" />
                <div class="watercolor-edge-vignette" aria-hidden="true"></div>

                <!-- Minimal Floating Corner Controls -->
                <div class="hero-top-bar">
                  <span class="tier-pill" :class="`r-${place.rarity || 'R'}`">
                    {{ place.rarity || 'R' }}
                  </span>

                  <div class="hero-top-actions">
                    <button
                      class="soft-float-pill"
                      type="button"
                      title="翻转写明信片"
                      @click="isPostcardFlipped = true"
                    >
                      <span>明信片</span>
                    </button>
                    <button class="soft-close-btn" type="button" title="关闭" @click="emit('close')">
                      <svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" /></svg>
                    </button>
                  </div>
                </div>

                <!-- Delicate bottom-left coordinate postmark badge -->
                <div class="hero-coord-pill">
                  <span class="hcp-pin">◎</span>
                  <span>{{ formatCoord(place.lat, 'N', 'S') }} · {{ formatCoord(place.lng, 'E', 'W') }}</span>
                </div>

                <!-- Discrete multi-style switch (only for flagship multi-style landmarks) -->
                <div v-if="place.hasMultiStyle" class="style-pills">
                  <button
                    v-for="s in artStyles"
                    :key="s.id"
                    type="button"
                    class="sp-btn"
                    :class="{ active: activeStyle === s.id }"
                    @click="activeStyle = s.id"
                  >
                    {{ s.id === 'watercolor' ? '水彩' : s.id === 'diorama' ? '微缩' : '胶片' }}
                  </button>
                </div>
              </div>

              <!-- BACK: Warm Watercolor Travel Postcard -->
              <div class="hero-face hero-back" :class="{ 'face-hidden': !isPostcardFlipped }">
                <div class="pc-paper">
                  <div class="pc-head">
                    <div>
                      <div class="pc-brand">漫游星球 · 明信片</div>
                      <div class="pc-place">{{ place.name }}</div>
                    </div>
                    <div class="pc-head-right">
                      <div class="pc-postmark">
                        <svg viewBox="0 0 88 88" aria-hidden="true">
                          <circle cx="44" cy="44" r="39" fill="none" stroke="currentColor" stroke-width="1.6" stroke-dasharray="3 3" />
                          <circle cx="44" cy="44" r="30" fill="none" stroke="currentColor" stroke-width="1" />
                        </svg>
                        <div class="pm-inner">
                          <span>{{ place.liveTemp ?? '--' }}°C</span>
                          <span>{{ todayStr }}</span>
                        </div>
                      </div>
                      <button class="soft-close-btn pc-close" type="button" title="关闭" @click="emit('close')">
                        <svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" /></svg>
                      </button>
                    </div>
                  </div>

                  <textarea
                    v-model="localNote"
                    class="pc-textarea"
                    rows="3"
                    maxlength="280"
                    placeholder="写下一句此刻的旅途心情…"
                    @blur="saveNote"
                  ></textarea>

                  <div class="pc-footer">
                    <button class="pc-link-btn" type="button" @click="isPostcardFlipped = false">← 画作</button>
                    <div class="pc-actions">
                      <button class="pc-btn secondary" type="button" :disabled="isExporting" @click="handleExportPng">
                        {{ isExporting ? '导出中' : '存图' }}
                      </button>
                      <button class="pc-btn primary" type="button" :disabled="publishing" @click="handlePublishPostcard">
                        {{ publishing ? '提交中' : '投稿画廊' }}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        <!-- 2. CLEAN STORYBOOK BODY (Minimal, Airy, Plump Bold Rounded!) -->
        <div class="drawer-body">
          <!-- Title + Clean Single-Line Weather Pill -->
          <div class="title-header">
            <h2 class="place-title">{{ place.name }}</h2>
            <div class="place-region">{{ cleanRegionLabel }}</div>
          </div>

          <div class="weather-ribbon">
            <span class="wr-chip">
              <span class="wr-dot"></span>
              <strong>{{ place.liveTemp ?? '--' }}°C</strong>
              <span>{{ place.weatherText || '晴间微云' }}</span>
            </span>
            <span class="wr-sep">·</span>
            <span class="wr-meta">{{ place.localTime || '--:--' }}</span>
            <template v-if="place.elevation && place.elevation > 0">
              <span class="wr-sep">·</span>
              <span class="wr-meta">{{ place.elevation }}m</span>
            </template>
            <span v-if="loading" class="wr-sync">同步中</span>
          </div>

          <!-- 3. SINGLE ROUNDED SEGMENTED SWITCHER (风物 | 气候 | 向导 — ZERO clutter!) -->
          <div class="view-segment" role="tablist">
            <button
              type="button"
              role="tab"
              class="seg-btn"
              :class="{ active: activePanel === 'story' }"
              @click="activePanel = 'story'"
            >
              风物
            </button>
            <button
              type="button"
              role="tab"
              class="seg-btn"
              :class="{ active: activePanel === 'climate' }"
              @click="activePanel = 'climate'"
            >
              气候
            </button>
            <button
              type="button"
              role="tab"
              class="seg-btn"
              :class="{ active: activePanel === 'guide' }"
              @click="activePanel = 'guide'"
            >
              向导
            </button>
          </div>

          <!-- TAB A: STORY (Airy Watercolor Travel Journal + Pastel Tags + Travel Stamp Card) -->
          <div v-if="activePanel === 'story'" class="panel-pane">
            <div class="lore-chips">
              <button
                v-for="tab in loreTabs"
                :key="tab.key"
                type="button"
                class="lore-chip"
                :class="{ active: activeLoreTab === tab.key }"
                @click="activeLoreTab = tab.key"
              >
                {{ tab.label }}
              </button>
            </div>

            <p class="story-text">
              {{ streamedText }}<span v-if="loreStreaming" class="lore-cursor"></span>
            </p>

            <!-- Soft Pastel Watercolor Feature Tags -->
            <div v-if="displayTags.length" class="wc-tags-row">
              <span
                v-for="(tag, idx) in displayTags"
                :key="tag"
                class="wc-tag"
                :class="`tint-${idx % 3}`"
              >
                # {{ tag }}
              </span>
            </div>

            <!-- Cozy Dotted Travel Journal Stamp Card (Fills rhythm naturally with soulful travel context!) -->
            <div class="journal-stamp-card">
              <div class="jsc-cell">
                <span class="jsc-k">最佳赏景</span>
                <strong class="jsc-v">{{ place.bestMonths || '四季皆宜' }}</strong>
              </div>
              <div class="jsc-divider" aria-hidden="true"></div>
              <div class="jsc-cell">
                <span class="jsc-k">{{ climateBeltLabel }}</span>
                <strong class="jsc-v">距赤道 {{ equatorDistanceKm }} km</strong>
              </div>
            </div>

            <!-- Soft Pastel Watercolor Creative Pills -->
            <div class="watercolor-actions">
              <button type="button" class="wc-pill peach" @click="emit('antipode-from-place', place)">
                <span class="wc-ico">⊕</span>
                <span>穿心对跖</span>
              </button>
              <button type="button" class="wc-pill sky" @click="emit('bury-capsule-at-place', place)">
                <span class="wc-ico">✦</span>
                <span>埋下胶囊</span>
              </button>
            </div>
          </div>

          <!-- TAB B: CLIMATE (On Demand) -->
          <div v-else-if="activePanel === 'climate'" class="panel-pane">
            <div class="climate-head">
              <span class="ch-label">四季气候</span>
              <span class="ch-best">{{ place.bestMonths || '春秋皆宜' }}</span>
            </div>
            <ClimateChart v-if="place.climate" :climate="place.climate" :theme="theme" />
            <div class="climate-whisper">
              <span class="cw-dot">✦</span>
              <span>{{ seasonalAdvice }}</span>
            </div>
          </div>

          <!-- TAB C: AI GUIDE (On Demand) -->
          <div v-else-if="activePanel === 'guide'" class="panel-pane">
            <AiChatBox :place="place" :user="user" @require-login="emit('require-login')" />
          </div>
        </div>
      </div>

      <!-- 4. CLEAN 2-BUTTON ROUNDED FOOTER -->
      <div class="drawer-footer">
        <button
          class="foot-btn soft"
          :class="{ 'is-lit': isLit }"
          type="button"
          @click="emit('toggle-footprint', place)"
        >
          <svg viewBox="0 0 24 24"><path d="M12 3l2.7 5.5 6.1.9-4.4 4.3 1 6.1L12 16.9 6.6 19.8l1-6.1-4.4-4.3 6.1-.9L12 3z" :fill="isLit ? 'currentColor' : 'none'" /></svg>
          <span>{{ isLit ? '已点亮' : '点亮' }}</span>
        </button>

        <button
          class="foot-btn primary"
          type="button"
          @click="emit('add-to-route', place)"
        >
          <svg v-if="inRoute" viewBox="0 0 24 24"><path d="M5 13l4 4L19 7" /></svg>
          <svg v-else viewBox="0 0 24 24"><path d="M12 5v14M5 12h14" /></svg>
          <span>{{ inRoute ? '已在航线' : '加入航线' }}</span>
        </button>
      </div>
    </aside>
  </Transition>
</template>

<script setup>
import { computed, onUnmounted, ref, watch } from 'vue'
import { ART_STYLES } from '../../data/landmarks'
import { api, readSseStream } from '../../api/client'
import { showToast } from '../../stores/appStore'
import { exportPostcardPng } from '../../utils/postcardExport'
import ClimateChart from './ClimateChart.vue'
import AiChatBox from './AiChatBox.vue'

const props = defineProps({
  visible: { type: Boolean, default: false },
  place: { type: Object, default: null },
  loading: { type: Boolean, default: false },
  theme: { type: String, default: 'day' },
  isLit: { type: Boolean, default: false },
  inRoute: { type: Boolean, default: false },
  savedNote: { type: String, default: '' },
  initialStyle: { type: String, default: 'watercolor' },
  user: { type: Object, default: null }
})

const emit = defineEmits([
  'close',
  'toggle-footprint',
  'add-to-route',
  'save-note',
  'require-login',
  'postcard-published',
  'antipode-from-place',
  'bury-capsule-at-place'
])

const artStyles = ART_STYLES
const loreTabs = [
  { key: 'geology', label: '地貌' },
  { key: 'architecture', label: '人文' },
  { key: 'travelNote', label: '贴士' }
]

// Remap legacy dark isometric biome cubes to warm hand-painted cartoon watercolor scenes!
const WATERCOLOR_BIOME_MAP = {
  '/artworks/biomes/ocean.webp': '/artworks/reef_watercolor.webp',
  '/artworks/biomes/coast.webp': '/artworks/santorini_watercolor.webp',
  '/artworks/biomes/desert.webp': '/artworks/morocco_watercolor.webp',
  '/artworks/biomes/forest.webp': '/artworks/lauterbrunnen_watercolor.webp',
  '/artworks/biomes/polar.webp': '/artworks/iceland_watercolor.webp'
}

const activePanel = ref('story') // 'story' | 'climate' | 'guide'
const activeStyle = ref(props.initialStyle || 'watercolor')
const activeLoreTab = ref('geology')
const isPostcardFlipped = ref(false)
const localNote = ref('')
const streamedText = ref('')
const loreStreaming = ref(false)
const isExporting = ref(false)
const publishing = ref(false)

let loreAbortCtrl = null
let fallbackTimer = null

const todayStr = new Date().toISOString().slice(5, 10)

const currentArtwork = computed(() => {
  if (!props.place) return ''
  const arts = props.place.artworks || {}
  const raw = arts[activeStyle.value] || arts.watercolor || arts.diorama || '/artworks/guilin_watercolor.webp'
  return WATERCOLOR_BIOME_MAP[raw] || raw
})

const cleanRegionLabel = computed(() => {
  if (!props.place) return ''
  const parts = [props.place.country, props.place.continent].filter(Boolean)
  // Deduplicate overlapping region labels
  const seen = new Set()
  const unique = []
  for (const p of parts) {
    if (!seen.has(p)) {
      seen.add(p)
      unique.push(p)
    }
  }
  return unique.join(' · ')
})

const displayTags = computed(() => {
  const raw = props.place?.tags || []
  if (raw.length > 0) return raw.slice(0, 3)
  return props.place?.rarity === 'SSR'
    ? ['传世秘境', '自然奇观', '水彩典藏']
    : ['地理风物', '自然画卷', '慢游灵感']
})

const climateBeltLabel = computed(() => {
  const lat = Math.abs(Number(props.place?.lat || 0))
  if (lat < 18) return '赤道热带圈'
  if (lat < 32) return '亚热带季风带'
  if (lat < 55) return '温带漫游带'
  return '高纬极光圈'
})

const equatorDistanceKm = computed(() => {
  const lat = Math.abs(Number(props.place?.lat || 0))
  return Math.round(lat * 111.32).toLocaleString('en-US')
})

const seasonalAdvice = computed(() => {
  const temps = props.place?.climate?.temp || []
  if (temps.length === 12) {
    const hi = Math.max(...temps)
    const lo = Math.min(...temps)
    return `年均温幅 ${lo}°C ~ ${hi}°C，推荐 ${props.place?.bestMonths || '春秋两季'} 轻装漫游。`
  }
  return `推荐 ${props.place?.bestMonths || '春秋晴朗季'} 造访，晨昏光影最为温柔。`
})

function formatCoord(val, pos, neg) {
  const n = Number(val || 0)
  return `${Math.abs(n).toFixed(2)}°${n >= 0 ? pos : neg}`
}

function stopLoreStream() {
  loreAbortCtrl?.abort()
  loreAbortCtrl = null
  if (fallbackTimer) {
    clearInterval(fallbackTimer)
    fallbackTimer = null
  }
  loreStreaming.value = false
}

function runLocalTypewriter(text) {
  stopLoreStream()
  const full = text || ''
  streamedText.value = ''
  if (!full) return
  loreStreaming.value = true
  let idx = 0
  fallbackTimer = setInterval(() => {
    idx += 3
    streamedText.value = full.slice(0, idx)
    if (idx >= full.length) {
      clearInterval(fallbackTimer)
      fallbackTimer = null
      loreStreaming.value = false
    }
  }, 16)
}

async function fetchLoreStream() {
  stopLoreStream()
  if (!props.place || !props.visible) return
  const fallbackText = props.place.lore?.[activeLoreTab.value] || props.place.tagline || ''

  if (!props.place.placeId) {
    runLocalTypewriter(fallbackText)
    return
  }

  streamedText.value = ''
  loreStreaming.value = true
  loreAbortCtrl = new AbortController()

  let gotAnyChunk = false
  await readSseStream(
    `/api/explore/lore/stream?placeId=${encodeURIComponent(props.place.placeId)}&section=${encodeURIComponent(activeLoreTab.value)}`,
    {
      signal: loreAbortCtrl.signal,
      onChunk: (data) => {
        const delta = typeof data === 'object' ? data.delta || '' : String(data)
        if (delta) {
          gotAnyChunk = true
          streamedText.value += delta
        }
      },
      onDone: () => {
        loreStreaming.value = false
      },
      onError: () => {
        if (!gotAnyChunk) {
          runLocalTypewriter(fallbackText)
        } else {
          loreStreaming.value = false
        }
      }
    }
  )
}

function saveNote() {
  if (!props.place) return
  emit('save-note', { placeId: props.place.id, note: localNote.value })
}

async function handleExportPng() {
  if (!props.place || isExporting.value) return
  isExporting.value = true
  try {
    const styleObj = artStyles.find((s) => s.id === activeStyle.value)
    await exportPostcardPng({
      place: props.place,
      styleLabel: styleObj?.label || '手绘水彩绘本',
      artworkUrl: currentArtwork.value,
      note: localNote.value || props.place.defaultNote || props.place.tagline
    })
    showToast('已导出风物明信片 PNG', 'success')
  } finally {
    isExporting.value = false
  }
}

async function handlePublishPostcard() {
  if (!props.place || publishing.value) return
  if (!props.user) {
    emit('require-login')
    return
  }
  const msg = (localNote.value || props.place.defaultNote || props.place.tagline || '').trim()
  if (!msg) {
    showToast('请先写下一句寄语', 'warn')
    return
  }
  publishing.value = true
  try {
    const res = await api.createPostcard({
      placeId: props.place.placeId || null,
      landmarkCode: props.place.landmarkCode || props.place.id,
      style: activeStyle.value,
      message: msg,
      stamp: {
        coord: `${formatCoord(props.place.lat, 'N', 'S')} ${formatCoord(props.place.lng, 'E', 'W')}`,
        weather: `${props.place.liveTemp ?? '--'}°C · ${props.place.weatherText || '晴朗'}`,
        date: new Date().toISOString().slice(0, 10)
      },
      isPublic: true
    })
    saveNote()
    showToast(res.auditStatus === 'PENDING' ? '已投稿至画廊，等待审核' : '明信片已保存', 'success')
    emit('postcard-published')
  } catch (err) {
    showToast(err?.message || '投稿失败，请稍后重试', 'warn')
  } finally {
    publishing.value = false
  }
}

watch(
  () => [props.place?.id, props.place?.placeId, props.visible],
  ([id, pid, vis]) => {
    if (!vis || !id) {
      stopLoreStream()
      return
    }
    activePanel.value = 'story'
    isPostcardFlipped.value = false
    activeLoreTab.value = 'geology'
    activeStyle.value = props.initialStyle || 'watercolor'
    localNote.value = props.savedNote || props.place?.defaultNote || props.place?.tagline || ''
    fetchLoreStream()
  },
  { immediate: true }
)

watch(activeLoreTab, () => {
  if (props.visible && props.place) fetchLoreStream()
})

watch(() => props.savedNote, (v) => {
  if (v) localNote.value = v
})

onUnmounted(() => stopLoreStream())
</script>

<style scoped>
/* =====================================================================
 * Minimalist Storybook Cartoon-Watercolor Postcard Drawer
 * ===================================================================== */
.storybook-drawer {
  position: fixed;
  top: 70px;
  right: 24px;
  max-height: calc(100vh - 88px);
  width: 378px;
  max-width: calc(100vw - 32px);
  z-index: 28;
  border-radius: 30px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background:
    radial-gradient(95% 45% at 15% 0%, rgba(255, 245, 224, 0.88) 0%, transparent 62%),
    radial-gradient(80% 42% at 92% 96%, rgba(212, 236, 246, 0.42) 0%, transparent 62%),
    linear-gradient(180deg, rgba(255, 253, 248, 0.96) 0%, rgba(250, 245, 235, 0.94) 100%);
  border: 1.5px solid rgba(255, 255, 255, 0.95);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 0 0 1px rgba(132, 110, 78, 0.10),
    0 26px 58px -18px rgba(56, 44, 28, 0.16),
    0 8px 20px -8px rgba(56, 44, 28, 0.06);
}

[data-theme='night'] .storybook-drawer {
  background:
    radial-gradient(90% 40% at 15% 0%, rgba(56, 86, 146, 0.30) 0%, transparent 60%),
    linear-gradient(180deg, rgba(22, 28, 44, 0.92) 0%, rgba(16, 20, 34, 0.94) 100%);
  border-color: rgba(232, 238, 252, 0.15);
}

.drawer-scroll {
  flex: 1 1 auto;
  overflow-y: auto;
  overflow-x: hidden;
}

/* 1. Framed Storybook Watercolor Picture Mat */
.picture-mat {
  padding: 11px 11px 0;
}

.hero-stage {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 10.4;
  perspective: 1200px;
}

.hero-flipper {
  position: relative;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 0.46s cubic-bezier(0.22, 1, 0.36, 1);
}

.hero-flipper.is-flipped {
  transform: rotateY(180deg);
}

.hero-face {
  position: absolute;
  inset: 0;
  border-radius: 22px;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
  box-shadow:
    0 10px 24px -10px rgba(68, 54, 34, 0.22),
    inset 0 0 0 1px rgba(255, 255, 255, 0.55);
}

.hero-face.face-hidden {
  pointer-events: none;
}

.hero-front {
  transform: rotateY(0deg);
  background: #efe9dc;
}

.hero-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Delicate warm storybook paper edge glow (NO dark black curtain!) */
.watercolor-edge-vignette {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  box-shadow:
    inset 0 0 0 2px rgba(255, 252, 245, 0.55),
    inset 0 18px 28px -18px rgba(42, 34, 22, 0.22);
}

.hero-top-bar {
  position: absolute;
  top: 10px;
  left: 10px;
  right: 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  z-index: 3;
}

.hero-top-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}

.tier-pill {
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 800;
  letter-spacing: 0.06em;
  padding: 4px 11px;
  border-radius: 999px;
  box-shadow: 0 4px 12px -4px rgba(36, 28, 16, 0.24);
}
.tier-pill.r-SSR {
  background: linear-gradient(135deg, #fde89c, #e2a430);
  color: #3a2302;
}
.tier-pill.r-SR {
  background: linear-gradient(135deg, #e8f5ff, #9ac7f5);
  color: #12305c;
}
.tier-pill.r-R {
  background: rgba(255, 253, 248, 0.90);
  color: #6b4b2a;
}

.soft-float-pill {
  height: 30px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid rgba(255, 255, 255, 0.72);
  background: rgba(255, 253, 248, 0.86);
  backdrop-filter: blur(10px);
  color: #2b251e;
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  box-shadow: 0 4px 12px -4px rgba(36, 28, 16, 0.20);
  transition: transform 0.18s ease, background 0.18s ease;
}
.soft-float-pill:hover {
  background: #ffffff;
  transform: translateY(-1px);
}

.soft-close-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(255, 255, 255, 0.72);
  background: rgba(255, 253, 248, 0.86);
  backdrop-filter: blur(10px);
  color: #2b251e;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 4px 12px -4px rgba(36, 28, 16, 0.20);
  transition: transform 0.18s ease, background 0.18s ease;
}
.soft-close-btn:hover {
  background: #ffffff;
  transform: scale(1.06);
}
.soft-close-btn svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
}

.hero-coord-pill {
  position: absolute;
  left: 10px;
  bottom: 10px;
  z-index: 3;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  height: 24px;
  padding: 0 10px;
  border-radius: 999px;
  background: rgba(255, 252, 245, 0.84);
  backdrop-filter: blur(10px);
  border: 1px solid rgba(255, 255, 255, 0.72);
  color: #3a3126;
  font-family: var(--font-rounded);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.03em;
  box-shadow: 0 4px 12px -4px rgba(36, 28, 16, 0.22);
}

.hcp-pin {
  color: #c28232;
  font-size: 11px;
}

.style-pills {
  position: absolute;
  right: 10px;
  bottom: 10px;
  z-index: 3;
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  border-radius: 999px;
  background: rgba(255, 253, 248, 0.84);
  backdrop-filter: blur(10px);
  box-shadow: 0 4px 12px -4px rgba(36, 28, 16, 0.20);
}

.sp-btn {
  border: none;
  background: transparent;
  color: #5e5549;
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  padding: 3.5px 9px;
  border-radius: 999px;
  cursor: pointer;
}
.sp-btn.active {
  background: #24201b;
  color: #faf6ed;
}

/* Postcard Back Face */
.hero-back {
  transform: rotateY(180deg);
  background: linear-gradient(160deg, #fffdf8 0%, #f4ecdc 100%);
  color: #24201b;
}

.pc-paper {
  height: 100%;
  padding: 14px 16px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 8px;
}

.pc-head {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.pc-head-right {
  display: flex;
  align-items: flex-start;
  gap: 6px;
}

.pc-close {
  width: 26px;
  height: 26px;
  border-color: rgba(132, 110, 78, 0.16);
  background: rgba(255, 255, 255, 0.78);
  box-shadow: none;
}

.pc-brand {
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  color: #a67c37;
  letter-spacing: 0.06em;
}

.pc-place {
  font-family: var(--font-rounded);
  font-size: 18px;
  font-weight: 800;
  margin-top: 2px;
  color: #24201b;
}

.pc-postmark {
  position: relative;
  width: 52px;
  height: 52px;
  color: rgba(166, 110, 56, 0.78);
  transform: rotate(-10deg);
  flex-shrink: 0;
}
.pc-postmark svg { width: 100%; height: 100%; }

.pm-inner {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-family: var(--font-rounded);
  font-size: 9px;
  font-weight: 800;
  line-height: 1.25;
}

.pc-textarea {
  flex: 1;
  width: 100%;
  resize: none;
  border: 1.5px solid rgba(166, 134, 82, 0.24);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.80);
  padding: 9px 12px;
  font-family: var(--font-rounded);
  font-size: 12.5px;
  line-height: 1.55;
  color: #24201b;
  outline: none;
}
.pc-textarea:focus {
  border-color: #b88a42;
}

.pc-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.pc-link-btn {
  border: none;
  background: transparent;
  color: #6b5e4b;
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}

.pc-actions {
  display: flex;
  gap: 6px;
}

.pc-btn {
  height: 30px;
  padding: 0 13px;
  border-radius: 999px;
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.pc-btn.secondary {
  border: 1px solid rgba(132, 108, 72, 0.24);
  background: #ffffff;
  color: #2c241b;
}
.pc-btn.primary {
  border: none;
  background: #24201b;
  color: #faf6ed;
}

/* 2. Clean Storybook Body */
.drawer-body {
  padding: 12px 16px 11px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.title-header {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.place-title {
  margin: 0;
  font-family: var(--font-rounded);
  font-size: 24px;
  font-weight: 800;
  letter-spacing: 0.02em;
  line-height: 1.2;
  color: var(--text-primary);
}

.place-region {
  font-family: var(--font-rounded);
  font-size: 12.5px;
  font-weight: 500;
  color: var(--text-muted);
}

/* Single Airy Watercolor Weather Whisper Strip */
.weather-ribbon {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 7px;
  padding: 9px 14px;
  border-radius: 18px;
  background: linear-gradient(135deg, rgba(244, 236, 220, 0.72) 0%, rgba(226, 240, 246, 0.62) 100%);
  border: 1px solid rgba(164, 146, 118, 0.14);
  font-family: var(--font-rounded);
  font-size: 12.5px;
  color: var(--text-secondary);
}

[data-theme='night'] .weather-ribbon {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.10);
}

.wr-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  color: var(--text-primary);
}
.wr-chip strong {
  font-weight: 800;
}

.wr-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: linear-gradient(135deg, #f3b558, #e08244);
  box-shadow: 0 0 8px rgba(235, 152, 74, 0.55);
}

.wr-sep {
  opacity: 0.35;
}

.wr-meta {
  font-weight: 700;
  color: var(--text-secondary);
}

.wr-sync {
  margin-left: auto;
  font-size: 11px;
  font-weight: 700;
  color: var(--accent-champagne);
}

/* 3. Single Rounded iOS-Style Segmented Switcher */
.view-segment {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 4px;
  padding: 4px;
  border-radius: 999px;
  background: rgba(164, 146, 118, 0.11);
}

[data-theme='night'] .view-segment {
  background: rgba(255, 255, 255, 0.06);
}

.seg-btn {
  height: 34px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--text-secondary);
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 700;
  cursor: pointer;
  transition: background 0.2s ease, color 0.18s ease, box-shadow 0.2s ease;
}

.seg-btn.active {
  background: #ffffff;
  color: #24201b;
  box-shadow: 0 3px 10px -4px rgba(42, 34, 22, 0.18);
}

[data-theme='night'] .seg-btn.active {
  background: rgba(255, 255, 255, 0.14);
  color: #ffffff;
}

.panel-pane {
  display: flex;
  flex-direction: column;
  gap: 9px;
}

/* Subtle Story Sub-Chips */
.lore-chips {
  display: flex;
  align-items: center;
  gap: 6px;
}

.lore-chip {
  height: 28px;
  padding: 0 12px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: rgba(164, 146, 118, 0.09);
  color: var(--text-muted);
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.18s ease;
}
.lore-chip.active {
  background: rgba(226, 184, 108, 0.20);
  border-color: rgba(186, 144, 72, 0.28);
  color: #7d591e;
}
[data-theme='night'] .lore-chip.active {
  color: #f3d796;
}

.story-text {
  margin: 0;
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 500;
  line-height: 1.62;
  color: var(--text-secondary);
  min-height: 46px;
}

.lore-cursor {
  display: inline-block;
  width: 2px;
  height: 14px;
  margin-left: 3px;
  vertical-align: -2px;
  background: var(--accent-champagne);
  animation: blinkCursor 0.8s steps(2) infinite;
}

@keyframes blinkCursor {
  50% { opacity: 0; }
}

/* Soft Pastel Watercolor Feature Tags */
.wc-tags-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.wc-tag {
  font-family: var(--font-rounded);
  font-size: 11.5px;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
  letter-spacing: 0.02em;
}
.wc-tag.tint-0 {
  background: rgba(212, 236, 248, 0.58);
  color: #2c6282;
}
.wc-tag.tint-1 {
  background: rgba(247, 232, 206, 0.68);
  color: #845922;
}
.wc-tag.tint-2 {
  background: rgba(218, 238, 222, 0.64);
  color: #2f6944;
}
[data-theme='night'] .wc-tag.tint-0 {
  background: rgba(124, 188, 235, 0.16);
  color: #a6daf5;
}
[data-theme='night'] .wc-tag.tint-1 {
  background: rgba(235, 186, 108, 0.16);
  color: #f3d294;
}
[data-theme='night'] .wc-tag.tint-2 {
  background: rgba(132, 212, 162, 0.16);
  color: #a4e4bc;
}

/* Cozy Hand-Drawn Dotted Watercolor Travel Stamp Card */
.journal-stamp-card {
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 10px;
  padding: 9px 12px;
  border-radius: 16px;
  background: linear-gradient(145deg, rgba(255, 252, 244, 0.88) 0%, rgba(246, 239, 224, 0.72) 100%);
  border: 1.5px dashed rgba(176, 146, 98, 0.34);
}
[data-theme='night'] .journal-stamp-card {
  background: rgba(255, 255, 255, 0.045);
  border-color: rgba(232, 238, 252, 0.16);
}

.jsc-cell {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.jsc-k {
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
}

.jsc-v {
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 800;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.jsc-divider {
  width: 1px;
  height: 28px;
  background: rgba(164, 142, 106, 0.24);
}

/* Climate Whisper Note */
.climate-whisper {
  display: flex;
  align-items: center;
  gap: 7px;
  padding: 9px 12px;
  border-radius: 16px;
  background: rgba(244, 236, 220, 0.56);
  border: 1px dashed rgba(176, 146, 98, 0.30);
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-secondary);
  line-height: 1.5;
}
[data-theme='night'] .climate-whisper {
  background: rgba(255, 255, 255, 0.05);
  border-color: rgba(255, 255, 255, 0.14);
}
.cw-dot {
  color: #c88c34;
  flex-shrink: 0;
}

/* Pastel Watercolor Quick Actions */
.watercolor-actions {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 9px;
  padding-top: 2px;
}

.wc-pill {
  height: 36px;
  border-radius: 16px;
  border: 1px solid transparent;
  font-family: var(--font-rounded);
  font-size: 12.5px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.wc-pill:hover {
  transform: translateY(-1.5px);
}
.wc-pill.peach {
  background: linear-gradient(135deg, #fdf1e2, #f8e3c8);
  border-color: rgba(208, 152, 86, 0.24);
  color: #7e5222;
}
.wc-pill.sky {
  background: linear-gradient(135deg, #eaf5fb, #d7ebf6);
  border-color: rgba(98, 162, 206, 0.24);
  color: #255b7c;
}
[data-theme='night'] .wc-pill.peach {
  background: rgba(235, 178, 108, 0.14);
  color: #f3cc90;
}
[data-theme='night'] .wc-pill.sky {
  background: rgba(114, 186, 232, 0.14);
  color: #a6daf5;
}

.wc-ico {
  font-size: 14px;
}

/* Climate Tab */
.climate-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}
.ch-label {
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 800;
  color: var(--text-primary);
}
.ch-best {
  font-family: var(--font-rounded);
  font-size: 11.5px;
  font-weight: 700;
  color: #7d591e;
  background: rgba(226, 184, 108, 0.20);
  padding: 3px 10px;
  border-radius: 999px;
}
[data-theme='night'] .ch-best {
  color: #f3d796;
}

/* 4. Sculpted 2-Button Rounded Footer */
.drawer-footer {
  padding: 10px 16px 12px;
  display: grid;
  grid-template-columns: 1fr 1.25fr;
  gap: 10px;
  border-top: 1px solid rgba(164, 146, 118, 0.12);
  background: rgba(255, 253, 248, 0.65);
}

[data-theme='night'] .drawer-footer {
  background: rgba(16, 20, 34, 0.72);
  border-top-color: rgba(255, 255, 255, 0.08);
}

.foot-btn {
  height: 44px;
  border-radius: 999px;
  border: 1px solid transparent;
  font-family: var(--font-rounded);
  font-size: 14px;
  font-weight: 800;
  letter-spacing: 0.03em;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 7px;
  cursor: pointer;
  transition: transform 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}
.foot-btn:hover {
  transform: translateY(-1.5px);
}
.foot-btn:active {
  transform: scale(0.97);
}
.foot-btn svg {
  width: 16px;
  height: 16px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.foot-btn.soft {
  background: #ffffff;
  border-color: rgba(132, 110, 78, 0.16);
  color: #2c251c;
  box-shadow: 0 4px 12px -6px rgba(42, 34, 22, 0.16);
}
.foot-btn.soft.is-lit {
  background: linear-gradient(135deg, #fdf3d8, #f4dca2);
  border-color: rgba(196, 148, 62, 0.35);
  color: #7c5414;
}
[data-theme='night'] .foot-btn.soft {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.14);
  color: #f4f1ea;
}

.foot-btn.primary {
  background: linear-gradient(155deg, #2b2932 0%, #19181e 100%);
  color: #faf6ed;
  border-color: rgba(226, 194, 132, 0.32);
  box-shadow: 0 10px 22px -8px rgba(24, 22, 28, 0.44);
}
[data-theme='night'] .foot-btn.primary {
  background: linear-gradient(145deg, #f6e6c0 0%, #dab674 100%);
  color: #1c150a;
}

/* Transitions */
.drawer-slide-enter-active,
.drawer-slide-leave-active {
  transition: opacity 0.28s ease, transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}
.drawer-slide-enter-from,
.drawer-slide-leave-to {
  opacity: 0;
  transform: translateX(26px) scale(0.98);
}

@media (max-width: 720px) {
  .storybook-drawer {
    left: 12px;
    right: 12px;
    width: auto;
    top: auto;
    bottom: 84px;
    max-height: 70vh;
  }
}
</style>

<template>
  <!-- LEFT FLOATING WATERCOLOR ESCAPE RADAR PANEL -->
  <Transition name="radar-slide">
    <aside v-if="visible" class="escape-radar-panel spatial-glass" @pointerdown.stop>
      <!-- 1. Compact Header + Origin City Selector -->
      <div class="radar-head">
        <div class="rh-left">
          <div class="rh-title-row">
            <span class="rh-live-dot" :class="{ live: liveSource === 'open-meteo' }"></span>
            <h2 class="rh-title">此刻逃离雷达</h2>
          </div>
          <span class="rh-sub">
            {{ liveSource === 'open-meteo' ? `全球 ${liveCount} 处实时气象在线` : '全球实时气候推演在线' }}
          </span>
        </div>

        <div class="rh-right">
          <div class="origin-wrap">
            <button
              type="button"
              class="origin-pill"
              title="切换出发城市以计算温差与飞行时间"
              @click="showOriginMenu = !showOriginMenu"
            >
              <span class="op-pin">◎</span>
              <span class="op-city">{{ originInfo.name }}</span>
              <span class="op-temp">{{ originInfo.temp }}°C</span>
            </button>

            <Transition name="pop-mini">
              <div v-if="showOriginMenu" class="origin-popover spatial-glass">
                <div class="op-head">选择你的出发城市</div>
                <div class="op-grid">
                  <button
                    v-for="c in ORIGIN_PRESETS"
                    :key="c.name"
                    type="button"
                    class="op-city-btn"
                    :class="{ active: originCity.name === c.name }"
                    @click="selectOriginCity(c)"
                  >
                    {{ c.name }}
                  </button>
                </div>
                <button type="button" class="op-geo-btn" :disabled="locating" @click="locateUserCity">
                  <span>{{ locating ? '定位中…' : '◎ 使用浏览器实时定位' }}</span>
                </button>
              </div>
            </Transition>
          </div>

          <button type="button" class="radar-close-btn" title="关闭逃离雷达" @click="emit('close')">
            <svg viewBox="0 0 24 24"><path d="M7 7l10 10M17 7L7 17" /></svg>
          </button>
        </div>
      </div>

      <!-- 2. One-Tap Mood Escape Presets -->
      <div class="preset-strip soft-scroll">
        <button
          v-for="p in VIBE_PRESETS"
          :key="p.id"
          type="button"
          class="preset-chip"
          :class="{ active: activePresetId === p.id }"
          @click="applyPreset(p)"
        >
          <span class="pc-ico">{{ p.icon }}</span>
          <span>{{ p.label }}</span>
        </button>
      </div>

      <!-- 3. Three Effortless Intuitive Controls -->
      <div class="controls-card">
        <!-- Control 1: Watercolor Dual-Handle Temperature Range -->
        <div class="ctrl-block">
          <div class="ctrl-top">
            <span class="ctrl-label">理想气温</span>
            <span class="ctrl-value temp-val">{{ tempMin }}°C — {{ tempMax }}°C</span>
          </div>
          <div class="dual-range-wrap">
            <div class="dr-track-bg"></div>
            <div class="dr-track-fill" :style="tempTrackStyle"></div>
            <input
              v-model.number="tempMin"
              type="range"
              :min="TEMP_FLOOR"
              :max="TEMP_CEIL"
              step="1"
              class="dr-input"
              aria-label="最低理想气温"
              @input="onTempMinInput"
            />
            <input
              v-model.number="tempMax"
              type="range"
              :min="TEMP_FLOOR"
              :max="TEMP_CEIL"
              step="1"
              class="dr-input"
              aria-label="最高理想气温"
              @input="onTempMaxInput"
            />
          </div>
        </div>

        <!-- Control 2: Current Sky / Weather Condition -->
        <div class="ctrl-block">
          <div class="ctrl-top">
            <span class="ctrl-label">此刻天色</span>
            <span v-if="seedHint" class="seed-hint-pill">{{ seedHint }}</span>
          </div>
          <div class="pill-row">
            <button
              v-for="w in WEATHER_OPTIONS"
              :key="w.id"
              type="button"
              class="mini-pill"
              :class="{ active: weatherFilter === w.id }"
              @click="setWeatherFilter(w.id)"
            >
              {{ w.label }}
            </button>
          </div>
        </div>

        <!-- Control 3: Landscape Vibe + Flight Radius -->
        <div class="ctrl-grid-2">
          <div class="ctrl-block">
            <span class="ctrl-label">向往地貌</span>
            <div class="pill-row compact">
              <button
                v-for="l in LANDSCAPE_OPTIONS"
                :key="l.id"
                type="button"
                class="mini-pill"
                :class="{ active: landscapeFilter === l.id }"
                @click="setLandscapeFilter(l.id)"
              >
                {{ l.label }}
              </button>
            </div>
          </div>

          <div class="ctrl-block">
            <span class="ctrl-label">飞行距离圈</span>
            <div class="pill-row compact">
              <button
                v-for="f in FLIGHT_OPTIONS"
                :key="f.id"
                type="button"
                class="mini-pill"
                :class="{ active: maxFlightHours === f.hours }"
                @click="setFlightLimit(f.hours)"
              >
                {{ f.label }}
              </button>
            </div>
          </div>
        </div>
      </div>

      <!-- 4. Live Results Header & Sort -->
      <div class="results-bar">
        <div class="rb-count">
          <template v-if="loading">正在扫描全球实时气象…</template>
          <template v-else-if="exactMatches.length > 0">
            此刻点亮 <strong>{{ exactMatches.length }}</strong> 处理想之地
          </template>
          <template v-else>
            条件较严格，为你找到 <strong>{{ displayResults.length }}</strong> 处最接近备选
          </template>
        </div>

        <div class="rb-sort">
          <button
            v-for="s in SORT_OPTIONS"
            :key="s.id"
            type="button"
            class="sort-chip"
            :class="{ active: sortBy === s.id }"
            @click="sortBy = s.id"
          >
            {{ s.label }}
          </button>
        </div>
      </div>

      <!-- 5. Scrollable Matched Treasure List -->
      <div class="results-list soft-scroll">
        <div v-if="loading && !allItems.length" class="loading-skeletons">
          <div v-for="i in 4" :key="i" class="skel-card"></div>
        </div>

        <template v-else>
          <div
            v-for="item in displayResults"
            :key="item.id"
            class="radar-card"
            :class="{
              'is-selected': activePlaceId === item.id,
              'is-compared': compareIds.includes(item.id)
            }"
            @click="emit('select-place', item)"
          >
            <div class="rc-thumb-wrap">
              <img :src="getThumb(item)" :alt="item.name" class="rc-thumb" loading="lazy" />
              <span class="rc-tier" :class="`r-${item.rarity || 'R'}`">{{ item.rarity || 'R' }}</span>
            </div>

            <div class="rc-main">
              <div class="rc-top-row">
                <span class="rc-name">{{ item.name }}</span>
                <span v-if="item.tasteLiked" class="rc-taste-pill">✦ 猜你喜欢</span>
                <span v-else-if="item.solarPhase === 'GOLDEN_SUNSET'" class="rc-sunset-pill">日落中</span>
              </div>

              <div class="rc-weather-row">
                <span class="rc-temp">{{ item.liveTemp }}°C</span>
                <span class="rc-wtext">{{ item.weatherText }}</span>
                <span class="rc-delta" :class="deltaClass(item.tempDelta)">
                  {{ formatDelta(item.tempDelta) }}
                </span>
              </div>

              <div class="rc-meta-row">
                <span>✈ {{ item.flightHours }}h</span>
                <span class="dot">·</span>
                <span>{{ formatTimeDiff(item.timeDiffHours) }}</span>
                <span class="dot">·</span>
                <span class="rc-season" :class="{ peak: item.seasonScore >= 95 }">{{ item.seasonComfort }}</span>
              </div>
            </div>

            <button
              type="button"
              class="rc-compare-btn"
              :class="{ active: compareIds.includes(item.id) }"
              :title="compareIds.includes(item.id) ? '移出横向对比' : '加入横向对比 (最多3城)'"
              @click.stop="toggleCompare(item.id)"
            >
              {{ compareIds.includes(item.id) ? '✓ 已选' : '对比' }}
            </button>
          </div>
        </template>
      </div>

      <!-- 6. Signature Bridge to 3D Gacha: Seal Matched Places Into Custom Booster Pack! -->
      <div class="radar-footer">
        <button
          type="button"
          class="gacha-bridge-btn"
          :disabled="displayResults.length === 0"
          @click="launchCustomGachaPack(displayResults, activePackLabel)"
        >
          <span class="gb-spark">✦</span>
          <span class="gb-text">将这 {{ Math.min(displayResults.length, 12) }} 处理想地装进 3D 卡包 · 抽一张决定去哪</span>
        </button>
      </div>
    </aside>
  </Transition>

  <!-- FLOATING BOTTOM-CENTER 2~3 CITY HORIZONTAL COMPARISON BAR -->
  <Transition name="compare-pop">
    <section
      v-if="visible && comparedPlaces.length > 0"
      class="compare-dock spatial-glass"
      :class="{ 'is-compact': comparedPlaces.length === 1 }"
      @pointerdown.stop
    >
      <div class="cd-head">
        <div class="cd-title-group">
          <span class="cd-title">横向对比</span>
          <span class="cd-sub">相对 {{ originInfo.name }}（{{ originInfo.temp }}°C · {{ originInfo.weatherText }}）</span>
        </div>
        <div class="cd-head-actions">
          <button
            v-if="comparedPlaces.length >= 2"
            type="button"
            class="cd-pack-btn"
            @click="launchCustomGachaPack(comparedPlaces, '心动对比 · 专属决定包')"
          >
            ✦ 抽这 {{ comparedPlaces.length }} 处决定
          </button>
          <button type="button" class="cd-clear-btn" @click="compareIds = []">清空</button>
        </div>
      </div>

      <div v-if="comparedPlaces.length === 1" class="cd-hint">
        已选 <strong>{{ comparedPlaces[0].name }}</strong>，再点选 1–2 个目的地即可并排对比温差、航时与时差。
      </div>

      <div v-else class="cd-grid" :style="{ gridTemplateColumns: `repeat(${comparedPlaces.length}, minmax(0, 1fr))` }">
        <div v-for="p in comparedPlaces" :key="p.id" class="cd-col">
          <div class="cd-col-top">
            <img :src="getThumb(p)" :alt="p.name" class="cd-thumb" />
            <div class="cd-col-name-wrap">
              <div class="cd-col-name">{{ p.name }}</div>
              <div class="cd-col-country">{{ p.country }}</div>
            </div>
            <button type="button" class="cd-remove" title="移出" @click="toggleCompare(p.id)">×</button>
          </div>

          <div class="cd-metrics">
            <div class="cd-m">
              <span class="cd-mk">气温 / 温差</span>
              <strong class="cd-mv">
                {{ p.liveTemp }}°C
                <em class="cd-delta" :class="deltaClass(p.tempDelta)">{{ formatDelta(p.tempDelta) }}</em>
              </strong>
            </div>
            <div class="cd-m">
              <span class="cd-mk">此刻天色</span>
              <strong class="cd-mv">{{ p.weatherText }} · {{ p.localTime }}</strong>
            </div>
            <div class="cd-m">
              <span class="cd-mk">直飞耗时</span>
              <strong class="cd-mv">约 {{ p.flightHours }}h（{{ p.distanceKm.toLocaleString() }} km）</strong>
            </div>
            <div class="cd-m">
              <span class="cd-mk">时差 / 当季</span>
              <strong class="cd-mv">{{ formatTimeDiff(p.timeDiffHours) }} · {{ p.seasonComfort }}</strong>
            </div>
          </div>

          <button type="button" class="cd-fly-btn" @click="emit('select-place', p)">
            <span>飞往查看</span>
            <span>→</span>
          </button>
        </div>
      </div>
    </section>
  </Transition>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { api } from '../../api/client'
import { LANDMARKS } from '../../data/landmarks'
import { showToast } from '../../stores/appStore'

const props = defineProps({
  visible: { type: Boolean, default: false },
  solarUtcHour: { type: Number, default: null },
  drawnIds: { type: Array, default: () => [] },
  litIds: { type: Array, default: () => [] },
  activePlaceId: { type: String, default: '' },
  seedFilter: { type: Object, default: null }
})

const emit = defineEmits([
  'close',
  'select-place',
  'radar-update',
  'open-custom-gacha'
])

const TEMP_FLOOR = -12
const TEMP_CEIL = 36

const ORIGIN_PRESETS = [
  { name: '上海', lat: 31.2304, lng: 121.4737 },
  { name: '北京', lat: 39.9042, lng: 116.4074 },
  { name: '广州', lat: 23.1291, lng: 113.2644 },
  { name: '成都', lat: 30.5728, lng: 104.0668 },
  { name: '杭州', lat: 30.2741, lng: 120.1551 },
  { name: '深圳', lat: 22.5431, lng: 114.0579 },
  { name: '香港', lat: 22.3193, lng: 114.1694 },
  { name: '东京', lat: 35.6762, lng: 139.6503 },
  { name: '伦敦', lat: 51.5072, lng: -0.1276 },
  { name: '纽约', lat: 40.7128, lng: -74.006 }
]

const VIBE_PRESETS = [
  { id: 'warm', icon: '☀', label: '逃去暖阳', tempMin: 19, tempMax: 30, weather: 'sunny', landscape: 'all', flight: 0 },
  { id: 'sea', icon: '🌊', label: '海边吹风', tempMin: 16, tempMax: 30, weather: 'all', landscape: 'coast', flight: 0 },
  { id: 'snow', icon: '❄', label: '看雪听冬', tempMin: -12, tempMax: 6, weather: 'all', landscape: 'mountain', flight: 0 },
  { id: 'sunset', icon: '🌅', label: '此刻日落', tempMin: -12, tempMax: 36, weather: 'sunset', landscape: 'all', flight: 0 },
  { id: 'weekend', icon: '✈', label: '4h 周末逃离', tempMin: 10, tempMax: 28, weather: 'all', landscape: 'all', flight: 4.8 }
]

const WEATHER_OPTIONS = [
  { id: 'all', label: '不限' },
  { id: 'sunny', label: '☀晴朗' },
  { id: 'partly', label: '⛅晴云' },
  { id: 'rain', label: '🌧听雨' },
  { id: 'snow', label: '❄飘雪' },
  { id: 'sunset', label: '🌅日落' }
]

const LANDSCAPE_OPTIONS = [
  { id: 'all', label: '全部' },
  { id: 'coast', label: '看海' },
  { id: 'mountain', label: '雪山山谷' },
  { id: 'town', label: '古镇人文' },
  { id: 'wild', label: '旷野奇观' }
]

const FLIGHT_OPTIONS = [
  { id: 'any', label: '全球', hours: 0 },
  { id: '4h', label: '4h 内', hours: 4.5 },
  { id: '8h', label: '8h 内', hours: 8.5 },
  { id: '12h', label: '12h 内', hours: 12.5 }
]

const SORT_OPTIONS = [
  { id: 'match', label: '综合' },
  { id: 'warm', label: '更暖' },
  { id: 'near', label: '更近' }
]

const originCity = ref(ORIGIN_PRESETS[0])
const originInfo = ref({ name: '上海', lat: 31.2304, lng: 121.4737, temp: 14, weatherText: '晴间多云' })
const showOriginMenu = ref(false)
const locating = ref(false)

const loading = ref(false)
const liveSource = ref('climate-model')
const liveCount = ref(0)
const allItems = ref([])

const activePresetId = ref('warm')
const tempMin = ref(18)
const tempMax = ref(28)
const weatherFilter = ref('all')
const landscapeFilter = ref('all')
const maxFlightHours = ref(0)
const sortBy = ref('match')
const seedHint = ref('')
const compareIds = ref([])

// Build fast lookup of local artworks/metadata so thumbnails are always crisp watercolor
const LOCAL_BY_ID = new Map(LANDMARKS.map((l) => [l.id, l]))

function getThumb(item) {
  const local = LOCAL_BY_ID.get(item.id)
  const arts = item.artworks || local?.artworks || {}
  return arts.watercolor || arts.diorama || local?.artworks?.watercolor || '/artworks/guilin_watercolor.webp'
}

const tempTrackStyle = computed(() => {
  const span = TEMP_CEIL - TEMP_FLOOR
  const leftPct = ((tempMin.value - TEMP_FLOOR) / span) * 100
  const rightPct = ((tempMax.value - TEMP_FLOOR) / span) * 100
  return {
    left: `${Math.max(0, leftPct)}%`,
    width: `${Math.max(2, rightPct - leftPct)}%`
  }
})

function onTempMinInput() {
  if (tempMin.value > tempMax.value - 2) {
    tempMin.value = Math.max(TEMP_FLOOR, tempMax.value - 2)
  }
  activePresetId.value = ''
  seedHint.value = ''
}

function onTempMaxInput() {
  if (tempMax.value < tempMin.value + 2) {
    tempMax.value = Math.min(TEMP_CEIL, tempMin.value + 2)
  }
  activePresetId.value = ''
  seedHint.value = ''
}

function setWeatherFilter(id) {
  weatherFilter.value = id
  activePresetId.value = ''
  seedHint.value = ''
}

function setLandscapeFilter(id) {
  landscapeFilter.value = id
  activePresetId.value = ''
  seedHint.value = ''
}

function setFlightLimit(hours) {
  maxFlightHours.value = hours
  activePresetId.value = ''
  seedHint.value = ''
}

function applyPreset(p) {
  activePresetId.value = p.id
  tempMin.value = p.tempMin
  tempMax.value = p.tempMax
  weatherFilter.value = p.weather
  landscapeFilter.value = p.landscape
  maxFlightHours.value = p.flight
  seedHint.value = ''
}

// Learn subtle personal taste from collected Gacha cards & lit footprints!
const tasteProfile = computed(() => {
  const favIds = new Set([...(props.drawnIds || []), ...(props.litIds || [])])
  const landCounts = { coast: 0, mountain: 0, town: 0, wild: 0 }
  const contCounts = {}
  allItems.value.forEach((it) => {
    if (!favIds.has(it.id)) return
    if (it.landscapeGroup && landCounts[it.landscapeGroup] != null) {
      landCounts[it.landscapeGroup] += 1
    }
    if (it.continent) {
      contCounts[it.continent] = (contCounts[it.continent] || 0) + 1
    }
  })
  const topLand = Object.entries(landCounts).sort((a, b) => b[1] - a[1])[0]
  return {
    favIds,
    favLandscape: topLand && topLand[1] >= 2 ? topLand[0] : ''
  }
})

function matchesWeather(item, filter) {
  if (filter === 'all') return true
  if (filter === 'sunny') return item.weatherGroup === 'sun' || item.weatherGroup === 'partly'
  if (filter === 'partly') return item.weatherGroup === 'partly' || item.weatherGroup === 'cloud'
  if (filter === 'rain') return item.weatherGroup === 'rain'
  if (filter === 'snow') return item.weatherGroup === 'snow' || item.liveTemp <= 2
  if (filter === 'sunset') return item.solarPhase === 'GOLDEN_SUNSET' || item.solarPhase === 'TWILIGHT'
  return true
}

function scoreCandidate(item, strict) {
  const midTemp = (tempMin.value + tempMax.value) * 0.5
  const tempDist = Math.abs((item.liveTemp ?? 18) - midTemp)
  let s = 100 - tempDist * (strict ? 2.4 : 3.2)

  if (item.liveTemp >= tempMin.value && item.liveTemp <= tempMax.value) s += 26
  if (matchesWeather(item, weatherFilter.value)) s += 22
  if (landscapeFilter.value === 'all' || item.landscapeGroup === landscapeFilter.value) s += 18
  if (maxFlightHours.value === 0 || item.flightHours <= maxFlightHours.value) s += 16
  else s -= Math.min(40, (item.flightHours - maxFlightHours.value) * 4.5)

  s += (item.seasonScore || 70) * 0.22
  if (item.rarity === 'SSR') s += 5
  if (item.rarity === 'SR') s += 2.5

  const tasteLiked = Boolean(
    tasteProfile.value.favLandscape &&
    item.landscapeGroup === tasteProfile.value.favLandscape &&
    !tasteProfile.value.favIds.has(item.id)
  )
  if (tasteLiked) s += 9

  return { score: s, tasteLiked }
}

const exactMatches = computed(() => {
  return allItems.value
    .filter((item) => {
      if (item.liveTemp < tempMin.value || item.liveTemp > tempMax.value) return false
      if (!matchesWeather(item, weatherFilter.value)) return false
      if (landscapeFilter.value !== 'all' && item.landscapeGroup !== landscapeFilter.value) return false
      if (maxFlightHours.value > 0 && item.flightHours > maxFlightHours.value) return false
      return true
    })
    .map((item) => {
      const { score, tasteLiked } = scoreCandidate(item, true)
      return { ...item, matchScore: score, tasteLiked }
    })
})

const displayResults = computed(() => {
  const list =
    exactMatches.value.length > 0
      ? [...exactMatches.value]
      : allItems.value
          .map((item) => {
            const { score, tasteLiked } = scoreCandidate(item, false)
            return { ...item, matchScore: score, tasteLiked }
          })
          .sort((a, b) => b.matchScore - a.matchScore)
          .slice(0, 8)

  if (sortBy.value === 'warm') {
    list.sort((a, b) => b.liveTemp - a.liveTemp)
  } else if (sortBy.value === 'near') {
    list.sort((a, b) => a.flightHours - b.flightHours)
  } else {
    list.sort((a, b) => b.matchScore - a.matchScore)
  }
  return list.slice(0, 18)
})

const comparedPlaces = computed(() => {
  const byId = new Map(allItems.value.map((it) => [it.id, it]))
  return compareIds.value.map((id) => byId.get(id)).filter(Boolean)
})

const activePackLabel = computed(() => {
  const preset = VIBE_PRESETS.find((p) => p.id === activePresetId.value)
  if (preset) return `${preset.label} · 定制风物包`
  if (seedHint.value) return `${seedHint.value} · 同频风物包`
  const land = LANDSCAPE_OPTIONS.find((l) => l.id === landscapeFilter.value)
  const landText = land && land.id !== 'all' ? land.label : `${tempMin.value}~${tempMax.value}°C`
  return `${landText} · 此刻逃离包`
})

function toggleCompare(id) {
  const idx = compareIds.value.indexOf(id)
  if (idx >= 0) {
    compareIds.value = compareIds.value.filter((x) => x !== id)
    return
  }
  if (compareIds.value.length >= 3) {
    showToast('最多同时横向对比 3 个目的地')
    return
  }
  compareIds.value = [...compareIds.value, id]
}

function launchCustomGachaPack(sourceList, title) {
  if (!sourceList || sourceList.length === 0) return
  // Guarantee at least 5 distinct pool IDs by gently padding with nearest display/all items
  const poolIds = []
  const seen = new Set()
  const addItems = (arr) => {
    for (const it of arr) {
      if (it?.id && !seen.has(it.id)) {
        seen.add(it.id)
        poolIds.push(it.id)
      }
    }
  }
  addItems(sourceList)
  if (poolIds.length < 5) addItems(displayResults.value)
  if (poolIds.length < 5) addItems(allItems.value.slice(0, 12))

  emit('open-custom-gacha', {
    poolIds: poolIds.slice(0, 18),
    title: title || '此刻逃离 · 定制风物包'
  })
}

function formatDelta(delta) {
  const d = Math.round(Number(delta || 0))
  if (d >= 2) return `+${d}°C 更暖`
  if (d <= -2) return `${d}°C 更凉`
  return '温差相近'
}

function deltaClass(delta) {
  const d = Number(delta || 0)
  if (d >= 2) return 'warmer'
  if (d <= -2) return 'cooler'
  return 'same'
}

function formatTimeDiff(hours) {
  const h = Number(hours || 0)
  if (Math.abs(h) < 0.25) return '无时差'
  const sign = h > 0 ? '+' : ''
  return `时差 ${sign}${Number.isInteger(h) ? h : h.toFixed(1)}h`
}

async function fetchRadarSnapshot() {
  loading.value = true
  try {
    const res = await api.escapeRadar({
      originLat: originCity.value.lat,
      originLng: originCity.value.lng,
      originName: originCity.value.name,
      utcHour: props.solarUtcHour
    })
    if (res?.origin) {
      originInfo.value = res.origin
    }
    liveSource.value = res?.liveSource || 'climate-model'
    liveCount.value = res?.liveCount || 0
    allItems.value = Array.isArray(res?.items) ? res.items : []
  } catch {
    // Graceful client-side fallback from local LANDMARKS if backend is busy
    const oLat = originCity.value.lat
    const oLng = originCity.value.lng
    const originEst = Math.round(24 - Math.abs(oLat) * 0.42)
    originInfo.value = { name: originCity.value.name, lat: oLat, lng: oLng, temp: originEst, weatherText: '晴间多云' }
    allItems.value = LANDMARKS.map((l) => {
      const estT = Math.round(26 - Math.abs(l.lat) * 0.48)
      const dKm = Math.round(Math.hypot((l.lat - oLat) * 111, (l.lng - oLng) * 95))
      const fh = Math.max(0.8, Math.round((dKm / 820 + 0.75) * 10) / 10)
      return {
        ...l,
        liveTemp: estT,
        tempDelta: estT - originEst,
        weatherText: estT <= 2 ? '静谧飘雪' : '晴间多云',
        weatherGroup: estT <= 2 ? 'snow' : 'sun',
        localTime: '14:20',
        timeDiffHours: Math.round((l.lng - oLng) / 15),
        solarPhase: 'DAY',
        distanceKm: dKm,
        flightHours: fh,
        landscapeGroup: l.biome === 'coast' || l.biome === 'ocean' ? 'coast' : l.biome === 'polar' || l.biome === 'forest' ? 'mountain' : 'town',
        seasonScore: 86,
        seasonComfort: '舒适宜游'
      }
    })
  } finally {
    loading.value = false
  }
}

function selectOriginCity(c) {
  originCity.value = c
  showOriginMenu.value = false
  fetchRadarSnapshot()
}

function locateUserCity() {
  if (!navigator.geolocation) {
    showToast('当前浏览器不支持定位，请手动选择城市')
    return
  }
  locating.value = true
  navigator.geolocation.getCurrentPosition(
    (pos) => {
      locating.value = false
      showOriginMenu.value = false
      originCity.value = {
        name: '当前位置',
        lat: Number(pos.coords.latitude.toFixed(4)),
        lng: Number(pos.coords.longitude.toFixed(4))
      }
      fetchRadarSnapshot()
    },
    () => {
      locating.value = false
      showToast('定位未获授权，已保留当前出发地')
    },
    { timeout: 5000 }
  )
}

// Broadcast live radar origin & highlighted destinations up to App.vue -> GlobeCanvas.vue (deduplicated by signature -> ZERO reactive loops!)
let lastRadarSig = ''
const radarPayloadSig = computed(() => {
  if (!props.visible) return 'OFF'
  const orig = originInfo.value
  const ids = displayResults.value.slice(0, 12).map((p) => p.id).join(',')
  return `ON|${orig.name}|${orig.lat}|${orig.lng}|${ids}`
})

watch(
  radarPayloadSig,
  (sig) => {
    if (sig === lastRadarSig) return
    lastRadarSig = sig
    if (!props.visible) {
      emit('radar-update', { origin: null, places: [] })
    } else {
      const orig = originInfo.value
      emit('radar-update', {
        origin: { name: orig.name, lat: orig.lat, lng: orig.lng },
        places: displayResults.value.slice(0, 12).map((p) => ({
          id: p.id,
          name: p.name,
          lat: p.lat,
          lng: p.lng
        }))
      })
    }
  },
  { immediate: true }
)

watch(
  () => props.visible,
  (vis) => {
    if (vis && allItems.value.length === 0) {
      fetchRadarSnapshot()
    }
  }
)

watch(
  () => props.seedFilter,
  (seed) => {
    if (!seed) return
    activePresetId.value = ''
    tempMin.value = seed.tempMin ?? 14
    tempMax.value = seed.tempMax ?? 26
    weatherFilter.value = seed.weather || 'all'
    landscapeFilter.value = seed.landscape || 'all'
    maxFlightHours.value = seed.flight ?? 0
    seedHint.value = seed.label || ''
    if (allItems.value.length === 0) {
      fetchRadarSnapshot()
    }
  },
  { immediate: true }
)

onMounted(() => {
  if (props.visible) {
    fetchRadarSnapshot()
  }
})
</script>

<style scoped>
.escape-radar-panel {
  position: fixed;
  top: 70px;
  left: 24px;
  width: 374px;
  max-width: calc(100vw - 32px);
  max-height: calc(100vh - 94px);
  z-index: 27;
  border-radius: 30px;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  background:
    radial-gradient(95% 45% at 15% 0%, rgba(255, 244, 220, 0.90) 0%, transparent 62%),
    radial-gradient(85% 42% at 92% 96%, rgba(212, 238, 248, 0.44) 0%, transparent 62%),
    linear-gradient(180deg, rgba(255, 253, 248, 0.96) 0%, rgba(250, 245, 235, 0.95) 100%);
  border: 1.5px solid rgba(255, 255, 255, 0.95);
  box-shadow:
    inset 0 1px 0 #ffffff,
    0 0 0 1px rgba(132, 110, 78, 0.10),
    0 26px 58px -18px rgba(56, 44, 28, 0.17),
    0 8px 20px -8px rgba(56, 44, 28, 0.06);
}

[data-theme='night'] .escape-radar-panel {
  background:
    radial-gradient(90% 40% at 15% 0%, rgba(56, 86, 146, 0.30) 0%, transparent 60%),
    linear-gradient(180deg, rgba(22, 28, 44, 0.94) 0%, rgba(16, 20, 34, 0.95) 100%);
  border-color: rgba(232, 238, 252, 0.15);
}

/* Header */
.radar-head {
  flex-shrink: 0;
  padding: 15px 16px 10px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rh-left {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.rh-title-row {
  display: flex;
  align-items: center;
  gap: 7px;
}

.rh-live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #d8a24a;
  box-shadow: 0 0 0 3px rgba(216, 162, 74, 0.22);
}
.rh-live-dot.live {
  background: #48a868;
  box-shadow: 0 0 0 3px rgba(72, 168, 104, 0.22);
}

.rh-title {
  margin: 0;
  font-family: var(--font-rounded);
  font-size: 18px;
  font-weight: 800;
  color: var(--text-primary);
  letter-spacing: 0.02em;
}

.rh-sub {
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}

.rh-right {
  display: flex;
  align-items: center;
  gap: 6px;
}

.origin-wrap {
  position: relative;
}

.origin-pill {
  height: 30px;
  padding: 0 10px;
  border-radius: 999px;
  border: 1px solid rgba(164, 142, 106, 0.24);
  background: rgba(255, 255, 255, 0.85);
  color: var(--text-primary);
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  cursor: pointer;
  transition: transform 0.16s ease, background 0.16s ease;
}
.origin-pill:hover {
  background: #ffffff;
  transform: translateY(-1px);
}
[data-theme='night'] .origin-pill {
  background: rgba(255, 255, 255, 0.10);
  border-color: rgba(255, 255, 255, 0.16);
}
.op-pin {
  color: #cc8636;
  font-size: 11px;
}
.op-temp {
  color: var(--text-muted);
  font-weight: 800;
}

.origin-popover {
  position: absolute;
  top: calc(100% + 8px);
  right: 0;
  width: 224px;
  padding: 11px;
  border-radius: 20px;
  z-index: 40;
  background: rgba(255, 253, 248, 0.98);
  border: 1px solid rgba(164, 142, 106, 0.20);
  box-shadow: 0 18px 40px -12px rgba(42, 34, 22, 0.24);
}
[data-theme='night'] .origin-popover {
  background: rgba(22, 28, 44, 0.98);
  border-color: rgba(255, 255, 255, 0.14);
}

.op-head {
  font-family: var(--font-rounded);
  font-size: 11.5px;
  font-weight: 800;
  color: var(--text-muted);
  margin-bottom: 8px;
}

.op-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 5px;
}

.op-city-btn {
  height: 30px;
  border-radius: 12px;
  border: 1px solid rgba(164, 142, 106, 0.16);
  background: rgba(164, 142, 106, 0.06);
  color: var(--text-primary);
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  cursor: pointer;
}
.op-city-btn.active {
  background: #24201b;
  color: #faf6ed;
  border-color: #24201b;
}

.op-geo-btn {
  width: 100%;
  margin-top: 8px;
  height: 32px;
  border-radius: 12px;
  border: 1px dashed rgba(176, 146, 98, 0.42);
  background: rgba(246, 236, 214, 0.55);
  color: #7e5222;
  font-family: var(--font-rounded);
  font-size: 11.5px;
  font-weight: 700;
  cursor: pointer;
}

.radar-close-btn {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(164, 142, 106, 0.20);
  background: rgba(255, 255, 255, 0.80);
  color: var(--text-primary);
  display: grid;
  place-items: center;
  cursor: pointer;
}
.radar-close-btn svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 2.2;
  stroke-linecap: round;
}
[data-theme='night'] .radar-close-btn {
  background: rgba(255, 255, 255, 0.10);
  border-color: rgba(255, 255, 255, 0.14);
}

/* One-tap Vibe Presets */
.preset-strip {
  flex-shrink: 0;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 2px 16px 10px;
  overflow-x: auto;
  scrollbar-width: none;
}
.preset-strip::-webkit-scrollbar {
  display: none;
}

.preset-chip {
  flex-shrink: 0;
  height: 30px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid rgba(164, 142, 106, 0.20);
  background: rgba(255, 255, 255, 0.78);
  color: var(--text-secondary);
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  cursor: pointer;
  transition: all 0.18s ease;
}
.preset-chip:hover {
  background: #ffffff;
}
.preset-chip.active {
  background: linear-gradient(135deg, #2b2932, #1b1920);
  color: #faf6ed;
  border-color: transparent;
  box-shadow: 0 6px 14px -6px rgba(28, 24, 20, 0.45);
}
[data-theme='night'] .preset-chip {
  background: rgba(255, 255, 255, 0.08);
  border-color: rgba(255, 255, 255, 0.12);
}
[data-theme='night'] .preset-chip.active {
  background: linear-gradient(135deg, #f6e4b8, #d8b26a);
  color: #1c150a;
}

/* Intuitive Controls Card */
.controls-card {
  flex-shrink: 0;
  margin: 0 14px 10px;
  padding: 12px 13px;
  border-radius: 22px;
  background: rgba(255, 252, 244, 0.78);
  border: 1px solid rgba(164, 146, 118, 0.16);
  display: flex;
  flex-direction: column;
  gap: 10px;
}
[data-theme='night'] .controls-card {
  background: rgba(255, 255, 255, 0.05);
  border-color: rgba(255, 255, 255, 0.10);
}

.ctrl-block {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.ctrl-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.ctrl-label {
  font-family: var(--font-rounded);
  font-size: 11.5px;
  font-weight: 800;
  color: var(--text-muted);
}

.ctrl-value {
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 800;
  color: #965e1e;
}
[data-theme='night'] .ctrl-value {
  color: #f4d38c;
}

.seed-hint-pill {
  font-family: var(--font-rounded);
  font-size: 10.5px;
  font-weight: 700;
  padding: 2px 8px;
  border-radius: 999px;
  background: rgba(232, 186, 102, 0.22);
  color: #825618;
}

/* Dual-Handle Watercolor Range Slider */
.dual-range-wrap {
  position: relative;
  height: 24px;
  display: flex;
  align-items: center;
}

.dr-track-bg {
  position: absolute;
  left: 0;
  right: 0;
  height: 6px;
  border-radius: 999px;
  background: rgba(164, 146, 118, 0.18);
}

.dr-track-fill {
  position: absolute;
  height: 6px;
  border-radius: 999px;
  background: linear-gradient(90deg, #74b8e2 0%, #86c996 46%, #efa058 100%);
}

.dr-input {
  position: absolute;
  left: 0;
  top: 0;
  width: 100%;
  height: 24px;
  margin: 0;
  background: transparent;
  pointer-events: none;
  -webkit-appearance: none;
  appearance: none;
}

.dr-input::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  pointer-events: auto;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: #ffffff;
  border: 2.5px solid #c98636;
  box-shadow: 0 3px 8px rgba(42, 34, 22, 0.22);
  cursor: pointer;
}

.pill-row {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.ctrl-grid-2 {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.mini-pill {
  height: 25px;
  padding: 0 7.5px;
  border-radius: 999px;
  border: 1px solid transparent;
  background: rgba(164, 146, 118, 0.10);
  color: var(--text-secondary);
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
  transition: all 0.16s ease;
}
.mini-pill.active {
  background: rgba(232, 186, 108, 0.26);
  border-color: rgba(190, 144, 68, 0.36);
  color: #7c5318;
}
[data-theme='night'] .mini-pill {
  background: rgba(255, 255, 255, 0.08);
}
[data-theme='night'] .mini-pill.active {
  background: rgba(242, 198, 116, 0.24);
  color: #f6dca0;
}

/* Results Bar */
.results-bar {
  flex-shrink: 0;
  padding: 0 16px 8px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rb-count {
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 600;
  color: var(--text-muted);
}
.rb-count strong {
  color: var(--text-primary);
  font-weight: 800;
}

.rb-sort {
  display: inline-flex;
  gap: 3px;
  padding: 2px;
  border-radius: 999px;
  background: rgba(164, 146, 118, 0.10);
}

.sort-chip {
  height: 22px;
  padding: 0 8px;
  border: none;
  border-radius: 999px;
  background: transparent;
  color: var(--text-muted);
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.sort-chip.active {
  background: #ffffff;
  color: #24201b;
  box-shadow: 0 2px 6px -2px rgba(42, 34, 22, 0.18);
}

/* Scrollable Matched List */
.results-list {
  flex: 1 1 auto;
  overflow-y: auto;
  padding: 2px 14px 10px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.loading-skeletons {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.skel-card {
  height: 76px;
  border-radius: 20px;
  background: linear-gradient(90deg, rgba(164, 146, 118, 0.08), rgba(164, 146, 118, 0.16), rgba(164, 146, 118, 0.08));
}

.radar-card {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 9px 10px;
  border-radius: 20px;
  background: rgba(255, 255, 255, 0.78);
  border: 1.5px solid rgba(164, 146, 118, 0.14);
  cursor: pointer;
  transition: transform 0.18s ease, box-shadow 0.18s ease, border-color 0.18s ease;
}
.radar-card:hover {
  transform: translateY(-1px);
  background: #ffffff;
  border-color: rgba(196, 152, 82, 0.36);
  box-shadow: 0 8px 20px -12px rgba(56, 44, 28, 0.20);
}
.radar-card.is-selected {
  border-color: #c98c38;
  background: #fffdf7;
}
.radar-card.is-compared {
  box-shadow: inset 0 0 0 1px rgba(82, 152, 198, 0.45);
}
[data-theme='night'] .radar-card {
  background: rgba(255, 255, 255, 0.06);
  border-color: rgba(255, 255, 255, 0.10);
}

.rc-thumb-wrap {
  position: relative;
  width: 56px;
  height: 56px;
  border-radius: 15px;
  overflow: hidden;
  flex-shrink: 0;
  background: #efe9dc;
}
.rc-thumb {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}
.rc-tier {
  position: absolute;
  left: 4px;
  top: 4px;
  font-family: var(--font-rounded);
  font-size: 9px;
  font-weight: 800;
  padding: 1px 5px;
  border-radius: 999px;
}
.rc-tier.r-SSR {
  background: linear-gradient(135deg, #fde89c, #e2a430);
  color: #3a2302;
}
.rc-tier.r-SR {
  background: linear-gradient(135deg, #e8f5ff, #9ac7f5);
  color: #12305c;
}
.rc-tier.r-R {
  background: rgba(255, 253, 248, 0.90);
  color: #6b4b2a;
}

.rc-main {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.rc-top-row {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.rc-name {
  font-family: var(--font-rounded);
  font-size: 14px;
  font-weight: 800;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.rc-taste-pill {
  flex-shrink: 0;
  font-family: var(--font-rounded);
  font-size: 10px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: linear-gradient(135deg, #fdf0cc, #f6d78a);
  color: #6d4708;
}

.rc-sunset-pill {
  flex-shrink: 0;
  font-family: var(--font-rounded);
  font-size: 10px;
  font-weight: 800;
  padding: 1.5px 6px;
  border-radius: 999px;
  background: rgba(242, 152, 86, 0.20);
  color: #a64d16;
}

.rc-weather-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-family: var(--font-rounded);
  font-size: 12px;
}
.rc-temp {
  font-weight: 800;
  color: var(--text-primary);
}
.rc-wtext {
  color: var(--text-secondary);
  font-weight: 600;
}
.rc-delta {
  font-size: 10.5px;
  font-weight: 800;
  padding: 1px 6px;
  border-radius: 999px;
}
.rc-delta.warmer {
  background: rgba(242, 166, 98, 0.22);
  color: #9e4f16;
}
.rc-delta.cooler {
  background: rgba(112, 182, 224, 0.22);
  color: #1f5c82;
}
.rc-delta.same {
  background: rgba(164, 146, 118, 0.14);
  color: var(--text-muted);
}

.rc-meta-row {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}
.rc-meta-row .dot {
  opacity: 0.45;
}
.rc-season.peak {
  color: #36764c;
  font-weight: 800;
}

.rc-compare-btn {
  flex-shrink: 0;
  height: 28px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid rgba(164, 146, 118, 0.24);
  background: rgba(255, 253, 248, 0.85);
  color: var(--text-secondary);
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}
.rc-compare-btn.active {
  background: #e4f2fb;
  border-color: rgba(78, 150, 198, 0.45);
  color: #1f5c82;
}

/* Footer Custom Gacha Pack Bridge */
.radar-footer {
  flex-shrink: 0;
  padding: 10px 14px 12px;
  border-top: 1px solid rgba(164, 146, 118, 0.14);
  background: rgba(255, 253, 248, 0.72);
}
[data-theme='night'] .radar-footer {
  background: rgba(16, 20, 34, 0.75);
  border-top-color: rgba(255, 255, 255, 0.08);
}

.gacha-bridge-btn {
  width: 100%;
  height: 42px;
  border-radius: 999px;
  border: 1px solid rgba(232, 196, 126, 0.40);
  background: linear-gradient(150deg, #2b2932 0%, #19181e 100%);
  color: #faf6ed;
  font-family: var(--font-rounded);
  font-size: 12.5px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  cursor: pointer;
  box-shadow: 0 10px 22px -10px rgba(24, 22, 28, 0.48);
  transition: transform 0.18s ease, box-shadow 0.18s ease;
}
.gacha-bridge-btn:hover:not(:disabled) {
  transform: translateY(-1.5px);
}
.gacha-bridge-btn:disabled {
  opacity: 0.5;
  cursor: not-allowed;
}
.gb-spark {
  color: #f4cc72;
}

/* FLOATING 2~3 CITY HORIZONTAL COMPARISON DOCK */
.compare-dock {
  position: fixed;
  left: 50%;
  bottom: 84px;
  transform: translateX(-50%);
  width: min(576px, calc(100vw - 840px));
  min-width: 380px;
  z-index: 26;
  padding: 12px 14px;
  border-radius: 26px;
  background: rgba(255, 253, 248, 0.96);
  border: 1.5px solid rgba(255, 255, 255, 0.95);
  box-shadow:
    0 0 0 1px rgba(132, 110, 78, 0.10),
    0 22px 48px -16px rgba(48, 38, 24, 0.22);
}
.compare-dock.is-compact {
  width: auto;
  min-width: 320px;
}
[data-theme='night'] .compare-dock {
  background: rgba(20, 26, 42, 0.95);
  border-color: rgba(232, 238, 252, 0.14);
}

.cd-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}
.cd-title-group {
  display: flex;
  align-items: baseline;
  gap: 8px;
}
.cd-title {
  font-family: var(--font-rounded);
  font-size: 13.5px;
  font-weight: 800;
  color: var(--text-primary);
}
.cd-sub {
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 600;
  color: var(--text-muted);
}
.cd-head-actions {
  display: flex;
  align-items: center;
  gap: 6px;
}
.cd-pack-btn {
  height: 26px;
  padding: 0 10px;
  border-radius: 999px;
  border: none;
  background: #24201b;
  color: #faf6ed;
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 800;
  cursor: pointer;
}
.cd-clear-btn {
  height: 26px;
  padding: 0 9px;
  border-radius: 999px;
  border: 1px solid rgba(164, 146, 118, 0.22);
  background: transparent;
  color: var(--text-muted);
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  cursor: pointer;
}

.cd-hint {
  font-family: var(--font-rounded);
  font-size: 12px;
  color: var(--text-secondary);
}

.cd-grid {
  display: grid;
  gap: 9px;
}

.cd-col {
  padding: 9px 10px;
  border-radius: 18px;
  background: rgba(246, 240, 228, 0.62);
  border: 1px solid rgba(164, 146, 118, 0.16);
  display: flex;
  flex-direction: column;
  gap: 7px;
}
[data-theme='night'] .cd-col {
  background: rgba(255, 255, 255, 0.05);
  border-color: rgba(255, 255, 255, 0.10);
}

.cd-col-top {
  display: flex;
  align-items: center;
  gap: 7px;
}
.cd-thumb {
  width: 34px;
  height: 34px;
  border-radius: 10px;
  object-fit: cover;
  flex-shrink: 0;
}
.cd-col-name-wrap {
  flex: 1;
  min-width: 0;
}
.cd-col-name {
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 800;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cd-col-country {
  font-family: var(--font-rounded);
  font-size: 10.5px;
  color: var(--text-muted);
}
.cd-remove {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(164, 146, 118, 0.16);
  color: var(--text-muted);
  font-size: 13px;
  cursor: pointer;
  line-height: 1;
}

.cd-metrics {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.cd-m {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 6px;
  font-family: var(--font-rounded);
}
.cd-mk {
  font-size: 10.5px;
  color: var(--text-muted);
  flex-shrink: 0;
}
.cd-mv {
  font-size: 11.5px;
  font-weight: 800;
  color: var(--text-primary);
  text-align: right;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.cd-delta {
  font-style: normal;
  font-size: 10px;
  margin-left: 3px;
}
.cd-delta.warmer {
  color: #b45a1a;
}
.cd-delta.cooler {
  color: #1f6692;
}

.cd-fly-btn {
  height: 28px;
  border-radius: 999px;
  border: 1px solid rgba(164, 146, 118, 0.24);
  background: #ffffff;
  color: #24201b;
  font-family: var(--font-rounded);
  font-size: 11.5px;
  font-weight: 800;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 4px;
  cursor: pointer;
}

/* Transitions */
.radar-slide-enter-active,
.radar-slide-leave-active {
  transition: opacity 0.26s ease, transform 0.34s cubic-bezier(0.22, 1, 0.36, 1);
}
.radar-slide-enter-from,
.radar-slide-leave-to {
  opacity: 0;
  transform: translateX(-24px) scale(0.98);
}

.compare-pop-enter-active,
.compare-pop-leave-active {
  transition: opacity 0.24s ease, transform 0.30s cubic-bezier(0.22, 1, 0.36, 1);
}
.compare-pop-enter-from,
.compare-pop-leave-to {
  opacity: 0;
  transform: translate(-50%, 16px) scale(0.97);
}

.pop-mini-enter-active,
.pop-mini-leave-active {
  transition: opacity 0.18s ease, transform 0.2s ease;
}
.pop-mini-enter-from,
.pop-mini-leave-to {
  opacity: 0;
  transform: translateY(-6px) scale(0.97);
}

@media (max-width: 1380px) {
  .escape-radar-panel {
    max-height: calc(100vh - 152px);
  }
}

@media (max-width: 1120px) {
  .compare-dock {
    display: none;
  }
}
</style>

<template>
  <div class="app-shell" :class="{ 'is-focus': focusMode }">
    <!-- 1. Centered Hand-Painted Watercolor 3D Earth (Unified with Watercolor Collector Cards!) -->
    <GlobeCanvas
      ref="globeRef"
      :style="showGacha ? 'visibility: hidden' : undefined"
      :theme="theme"
      :solar-utc-hour="solarUtcHour"
      :editorial-shift="false"
      :auto-rotate="focusMode || (!showGacha && !drawerVisible && !antipodeVisible && !capsuleVisible && activeView === 'explore')"
      :focus-mode="focusMode"
      :paused="showGacha || showCollection || activeView !== 'explore'"
      :drawer-open="drawerVisible"
      :lit-ids="footprints"
      :route-stops="routeStops"
      :capsules="capsules"
      :show-capsules="showCapsules"
      :highlight-places="highlightPlaces"
      :radar-origin="radarOrigin"
      :selected-coords="selectedCoords"
      @pick-coordinate="handlePickCoordinate"
      @select-landmark="handleSelectLandmark"
      @select-capsule="handleSelectCapsule"
      @antipode-trigger="handleAntipodeTrigger"
      @hover-coords="handleHoverCoords"
    />

    <!-- 2. Minimal Floating Porcelain Top Bar (3 Ultra-Clean Rounded Pills — 大道至简!) -->
    <Transition name="ui-fade">
      <header v-if="!showGacha && !focusMode && activeView === 'explore'" class="minimal-topbar">
        <!-- Left: Sculpted Rounded Brand Pill -->
        <button type="button" class="brand-pill spatial-pill" title="回到漫游星球" @click="returnToEditorialHome">
          <span class="brand-star" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M12 2.5L14.5 9.5L21.5 12L14.5 14.5L12 21.5L9.5 14.5L2.5 12L9.5 9.5Z" fill="currentColor" /></svg>
          </span>
          <span class="brand-name">漫游星球</span>
        </button>

        <!-- Center: Single Jewel-Like Live Sunset Island -->
        <button
          v-if="goldenDispatch"
          type="button"
          class="sunset-island spatial-pill"
          title="飞往此刻正在日落的地方"
          @click="flyToGoldenDispatch"
        >
          <span class="si-dot" aria-hidden="true"></span>
          <span class="si-tag">此刻日落</span>
          <span class="si-place">{{ goldenDispatch.landmark.name }}</span>
          <span class="si-arrow" aria-hidden="true">→</span>
        </button>
        <div v-else></div>

        <!-- Right: Compact Rounded Icon Capsule (Theme + Avatar Menu) -->
        <div class="right-capsule spatial-pill" @pointerdown.stop>
          <button
            type="button"
            class="rc-icon-btn"
            :title="theme === 'day' ? '切换星夜水彩' : '切换白昼水彩'"
            @click="toggleTheme"
          >
            <svg v-if="theme === 'day'" viewBox="0 0 24 24" class="rc-svg">
              <path d="M20.5 14.5A8.5 8.5 0 0 1 9.5 3.5a8.5 8.5 0 1 0 11 11z" />
            </svg>
            <svg v-else viewBox="0 0 24 24" class="rc-svg">
              <circle cx="12" cy="12" r="4.2" />
              <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4" />
            </svg>
          </button>

          <div class="account-wrap">
            <button
              type="button"
              class="rc-avatar-btn"
              :title="authState.user ? (authState.user.nickname || authState.user.username) : '旅人菜单'"
              @click="showProfileMenu = !showProfileMenu"
            >
              <span>{{ authState.user ? (authState.user.nickname || authState.user.username).slice(0, 1) : '旅' }}</span>
            </button>

            <Transition name="menu-pop">
              <div v-if="showProfileMenu" class="profile-popover spatial-glass">
                <div v-if="authState.user" class="pp-user">
                  <div class="pp-name">{{ authState.user.nickname || authState.user.username }}</div>
                  <div class="pp-role">{{ authState.user.role === 'ADMIN' ? '星球策展人' : '云端已同步' }}</div>
                </div>
                <button v-else type="button" class="pp-item primary" @click="showProfileMenu = false; showAuthModal = true">
                  <span>登录同步足迹</span>
                </button>

                <div class="pp-divider"></div>

                <button type="button" class="pp-item" @click="showProfileMenu = false; showCollection = true">
                  <span>足迹图鉴</span>
                  <span class="pp-meta">{{ footprints.length }}/100</span>
                </button>
                <button type="button" class="pp-item" @click="showProfileMenu = false; toggleRoutePanel()">
                  <span>航线巡礼</span>
                  <span class="pp-meta">{{ routeStops.length > 0 ? `${routeStops.length} 站` : '精选' }}</span>
                </button>
                <button type="button" class="pp-item" @click="showProfileMenu = false; activeView = 'gallery'">
                  <span>风物画廊</span>
                  <span class="pp-meta">→</span>
                </button>
                <button type="button" class="pp-item" @click="showProfileMenu = false; triggerAntipodeDemo()">
                  <span>地心穿洞</span>
                  <span class="pp-meta">长按球面</span>
                </button>
                <button
                  v-if="authState.user?.role === 'ADMIN'"
                  type="button"
                  class="pp-item admin-item"
                  @click="showProfileMenu = false; activeView = 'admin'"
                >
                  <span>管理台</span>
                  <span class="pp-meta">ADMIN</span>
                </button>

                <template v-if="authState.user">
                  <div class="pp-divider"></div>
                  <button type="button" class="pp-item danger" @click="showProfileMenu = false; handleLogout()">
                    <span>退出登录</span>
                  </button>
                </template>
              </div>
            </Transition>
          </div>
        </div>
      </header>
    </Transition>

    <!-- 3. Centered Minimalist Rounded Porcelain Dock -->
    <Transition name="ui-fade">
      <LiquidDock
        v-if="!showGacha && !focusMode && activeView === 'explore'"
        ref="dockRef"
        :solar-utc-hour="solarUtcHour"
        :is-solar-live="isSolarLive"
        :sound-on="soundOn"
        :sound-title="soundTitle"
        :sound-subtitle="soundSubtitle"
        :show-capsules="showCapsules"
        :capsule-count="capsules.length"
        :lit-count="footprints.length"
        :route-count="routeStops.length"
        :radar-active="showEscapeRadar"
        :discovery-banner="(antipodeVisible || capsuleVisible) ? '' : discoveryBanner"
        @toggle-radar="toggleEscapeRadar"
        @open-spotlight="showSpotlight = true"
        @update-solar-hour="onSolarDialScrub"
        @reset-solar-live="resetSolarToLive"
        @chase-golden="handleChaseGoldenHour"
        @toggle-sound="toggleSound"
        @enter-focus="enterFocusMode"
        @toggle-capsules="showCapsules = !showCapsules"
        @open-bury-capsule="openBuryCapsuleModal()"
        @pick-random-capsule="pickRandomCapsule"
        @open-pack="openPackFromBanner"
        @open-routes="toggleRoutePanel"
        @open-atlas="showCollection = true"
        @open-antipode-demo="triggerAntipodeDemo"
      />
    </Transition>

    <!-- 6. SPOTLIGHT MOOD TELEPORT (⌘K) -->
    <SpotlightModal
      :visible="showSpotlight"
      :solar-utc-hour="solarUtcHour"
      @close="showSpotlight = false"
      @select-place="handleSelectMoodPlace"
      @highlights-change="highlightPlaces = $event"
    />

    <!-- 7. LONG-PRESS ANTIPODE CORE TUNNEL OVERLAY -->
    <AntipodeOverlay
      :visible="antipodeVisible"
      :loading="antipodeLoading"
      :data="antipodeData"
      :xray-active="xrayActive"
      @close="closeAntipode"
      @toggle-xray="toggleXray"
      @land-antipode="landOnAntipode"
      @return-origin="returnToOrigin"
    />

    <!-- 8. GEO TIME CAPSULE READER & COMPOSER SHEET -->
    <CapsuleSheet
      :visible="capsuleVisible"
      :mode="capsuleMode"
      :capsule="activeCapsule"
      :target-place="capsuleTargetPlace"
      :solar-utc-hour="solarUtcHour"
      :user="authState.user"
      @close="capsuleVisible = false"
      @align-sun-to-unlock="animateSolarToUnlock"
      @explore-place="exploreFromCapsule"
      @capsule-buried="onCapsuleBuried"
      @capsule-resonated="onCapsuleResonated"
    />

    <!-- 9. MINIMALIST FOCUS ORBIT SANCTUARY -->
    <FocusOrbitOverlay
      :visible="focusMode"
      :place-name="activePlace?.name || '漫游星球'"
      :weather-summary="soundSubtitle"
      :sound-on="soundOn"
      @exit="exitFocusMode"
      @toggle-sound="toggleSound"
    />

    <!-- 10. RIGHT SPATIAL PLACE INSIGHT DRAWER -->
    <PlaceInsightDrawer
      :visible="!showGacha && !focusMode && activeView === 'explore' && drawerVisible"
      :place="activePlace"
      :loading="resolvingPlace"
      :theme="theme"
      :is-lit="isCurrentLit"
      :in-route="isCurrentInRoute"
      :saved-note="activePlace ? notesMap[activePlace.id] || '' : ''"
      :initial-style="preferredStyle"
      :user="authState.user"
      @close="drawerVisible = false"
      @toggle-footprint="toggleFootprint"
      @add-to-route="addToRoute"
      @save-note="savePlaceNote"
      @require-login="showAuthModal = true"
      @postcard-published="loadCapsules(); galleryRef?.reload?.()"
      @antipode-from-place="triggerAntipodeFromPlace"
      @bury-capsule-at-place="openBuryCapsuleModal"
    />

    <!-- 11. LEFT SPATIAL ESCAPE RADAR (Live Weather & Vibe Reverse Finder!) -->
    <EscapeRadarPanel
      :visible="!showGacha && !focusMode && activeView === 'explore' && showEscapeRadar"
      :solar-utc-hour="solarUtcHour"
      :drawn-ids="footprintIds"
      :lit-ids="footprintIds"
      :active-place-id="activePlace?.id || ''"
      :seed-filter="radarSeedFilter"
      @close="showEscapeRadar = false"
      @select-place="handleSelectRadarPlace"
      @radar-update="handleRadarUpdate"
      @open-custom-gacha="openCustomRadarPack"
    />

    <!-- 11B. LEFT SPATIAL ROUTE PLANNER & OFFICIAL CURATED TOURS -->
    <RoutePlannerPanel
      :visible="!showGacha && !focusMode && activeView === 'explore' && showRoutePanel"
      :stops="routeStops"
      :total-km="routeTotalKm"
      :tour-playing="tourPlaying"
      :official-routes="officialRoutes"
      :saved-routes="savedRoutes"
      :active-route-id="activeRouteId"
      :route-title="activeRouteTitle"
      :user="authState.user"
      @close="showRoutePanel = false"
      @focus-stop="focusRouteStop"
      @remove-stop="removeRouteStop"
      @optimize="optimizeRoute"
      @clear="clearRoute"
      @play-tour="toggleRouteTour"
      @save-cloud="saveRouteToCloud"
      @load-official-route="loadOfficialRoute"
      @load-saved-route="loadSavedRoute"
    />

    <!-- 12. PUBLIC POSTCARD GALLERY VIEW -->
    <Transition name="view-fade">
      <GalleryView
        v-if="!showGacha && activeView === 'gallery'"
        ref="galleryRef"
        :user="authState.user"
        @close="activeView = 'explore'"
        @fly-to-place="flyFromGallery"
        @require-login="showAuthModal = true"
      />
    </Transition>

    <!-- 13. CURATOR ADMIN CONSOLE VIEW -->
    <Transition name="view-fade">
      <AdminView
        v-if="!showGacha && activeView === 'admin' && authState.user?.role === 'ADMIN'"
        @close="activeView = 'explore'"
        @routes-updated="loadOfficialRoutes"
        @gallery-updated="loadCapsules(); galleryRef?.reload?.()"
      />
    </Transition>

    <!-- 14. FOOTPRINTS STATS & 100-CARD COLLECTOR ATLAS MODAL -->
    <CollectionModal
      :visible="showCollection"
      :footprints="footprints"
      :notes-map="notesMap"
      :card-style-map="cardStyleMap"
      @close="showCollection = false"
      @fly-to-place="handleSelectLandmark"
    />

    <!-- 15. AUTH LOGIN / REGISTER MODAL -->
    <AuthModal
      :visible="showAuthModal"
      :guest-footprints="footprints"
      @close="showAuthModal = false"
      @authenticated="onAuthenticated"
    />

    <!-- 16. COLLECTOR FOIL CARD PACK CEREMONY OVERLAY (R / SR / SSR + Custom Escape Radar Pack!) -->
    <Transition name="gacha-fade">
      <PackOpeningOverlay
        v-if="showGacha"
        :drawn-ids="footprintIds"
        :custom-pool-ids="customGachaPoolIds"
        :custom-pack-title="customGachaTitle"
        @skip="closeGachaOverlay"
        @card-drawn="onPackCardDrawn"
        @fly-to-place="onFlyFromPack"
        @find-similar="openRadarSimilarToCard"
      />
    </Transition>

    <!-- Global Soft Porcelain Toast -->
    <Transition name="toast-pop">
      <div v-if="toastState.visible" class="global-toast spatial-pill" :class="`t-${toastState.type}`">
        <span>{{ toastState.text }}</span>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import gsap from 'gsap'
import { LANDMARKS } from './data/landmarks'
import { optimizeRouteStops, resolveCoordinate } from './services/geoService'
import { api } from './api/client'
import {
  authState,
  isLoggedIn,
  loadGuestSnapshot,
  performLogout,
  restoreSession,
  saveGuestSnapshot,
  showToast,
  toastState
} from './stores/appStore'
import { ambientAudio } from './utils/ambientAudio'
import {
  findGoldenHourPlaces,
  formatUtcHour,
  getCurrentUtcHour,
  getSolarInfo
} from './utils/astronomy'
import GlobeCanvas from './components/globe/GlobeCanvas.vue'
import LiquidDock from './components/spatial/LiquidDock.vue'
import EscapeRadarPanel from './components/spatial/EscapeRadarPanel.vue'
import SpotlightModal from './components/spatial/SpotlightModal.vue'
import AntipodeOverlay from './components/spatial/AntipodeOverlay.vue'
import CapsuleSheet from './components/spatial/CapsuleSheet.vue'
import FocusOrbitOverlay from './components/spatial/FocusOrbitOverlay.vue'
import PackOpeningOverlay from './components/gacha/PackOpeningOverlay.vue'
import PlaceInsightDrawer from './components/drawer/PlaceInsightDrawer.vue'
import CollectionModal from './components/panels/CollectionModal.vue'
import RoutePlannerPanel from './components/panels/RoutePlannerPanel.vue'
import AuthModal from './components/panels/AuthModal.vue'
import GalleryView from './views/GalleryView.vue'
import AdminView from './views/AdminView.vue'

const globeRef = ref(null)
const dockRef = ref(null)
const galleryRef = ref(null)

// Default to Soft Pearl-White Porcelain Studio (100% harmonized with Card Pack!)
const theme = ref('day')
const editorialPinned = ref(true)
const soundOn = ref(false)
const focusMode = ref(false)
const activeView = ref('explore')
const showGacha = ref(false)
const drawerVisible = ref(false)
const showCollection = ref(false)
const showRoutePanel = ref(false)
const showEscapeRadar = ref(false)
const showAuthModal = ref(false)
const showSpotlight = ref(false)
const showProfileMenu = ref(false)

// Escape Radar + Custom Gacha Bridge State
const radarOrigin = ref(null)
const radarSeedFilter = ref(null)
const customGachaPoolIds = ref([])
const customGachaTitle = ref('')

// Live Astronomical Solar Engine
const solarUtcHour = ref(getCurrentUtcHour())
const isSolarLive = ref(true)
let solarTickTimer = null

// Creative Overlays
const antipodeVisible = ref(false)
const antipodeLoading = ref(false)
const antipodeData = ref(null)
const xrayActive = ref(false)

const capsules = ref([])
const showCapsules = ref(true)
const capsuleVisible = ref(false)
const capsuleMode = ref('read')
const activeCapsule = ref(null)
const capsuleTargetPlace = ref(null)

const highlightPlaces = ref([])
const discoveryBanner = ref('')
let bannerTimer = null

// Core Exploration State
const activePlace = ref(null)
const preferredStyle = ref('watercolor')
const resolvingPlace = ref(false)
const selectedCoords = ref(null)
const liveCoords = ref({ lat: 25.27, lng: 110.29, label: '' })

const footprints = ref([])
const footprintIds = computed(() => footprints.value.map((f) => f.id))
const notesMap = ref({})
const cardStyleMap = ref({})
const rawRouteStops = ref([])
const activeRouteId = ref(null)
const activeRouteTitle = ref('我的全球漫游航线')
const savedRoutes = ref([])
const officialRoutes = ref([])
const tourPlaying = ref(false)
let tourTimer = null

const saved = loadGuestSnapshot()
if (saved) {
  if (Array.isArray(saved.footprints)) footprints.value = saved.footprints
  if (saved.notesMap) notesMap.value = saved.notesMap
  if (saved.cardStyleMap) cardStyleMap.value = saved.cardStyleMap
  if (Array.isArray(saved.routeStops)) rawRouteStops.value = saved.routeStops
  if (saved.themeV4 === 'day' || saved.themeV4 === 'night') theme.value = saved.themeV4
}

watch(
  [footprints, notesMap, cardStyleMap, rawRouteStops, theme],
  () => {
    saveGuestSnapshot({
      footprints: footprints.value,
      notesMap: notesMap.value,
      cardStyleMap: cardStyleMap.value,
      routeStops: rawRouteStops.value,
      themeV4: theme.value
    })
  },
  { deep: true }
)

watch(
  theme,
  (val) => {
    document.documentElement.setAttribute('data-theme', val)
  },
  { immediate: true }
)

const isEditorialOpen = computed(() => {
  return (
    editorialPinned.value &&
    !drawerVisible.value &&
    !antipodeVisible.value &&
    !capsuleVisible.value &&
    !showRoutePanel.value &&
    !focusMode.value &&
    !showGacha.value &&
    activeView.value === 'explore'
  )
})

const goldenDispatch = computed(() => {
  const ranked = findGoldenHourPlaces(LANDMARKS, solarUtcHour.value, 'SUNSET')
  const top = ranked[0]
  if (!top) return null
  return {
    landmark: top.landmark,
    solar: top.solar,
    artwork: top.landmark.artworks?.watercolor || top.landmark.artworks?.diorama || ''
  }
})

function formatCoord(val, pos, neg) {
  const n = Number(val || 0)
  return `${Math.abs(n).toFixed(2)}°${n >= 0 ? pos : neg}`
}

const soundTitle = computed(() => {
  if (!activePlace.value) return '海洋与微风声景'
  return `${activePlace.value.name} · 实时声景`
})

const soundSubtitle = computed(() => {
  if (!activePlace.value) return '温和潮汐 · 10 km/h 微风'
  const t = activePlace.value.liveTemp != null ? `${activePlace.value.liveTemp}°C` : '18°C'
  const w = activePlace.value.weatherText || '清朗微风'
  const ws = activePlace.value.windSpeed != null ? `风速 ${activePlace.value.windSpeed} km/h` : ''
  return [t, w, ws].filter(Boolean).join(' · ')
})

const routeSummary = computed(() => {
  let totalKm = 0
  const list = rawRouteStops.value
  const annotated = list.map((s, idx) => {
    if (idx === 0) return { ...s, segmentKm: 0 }
    const res = optimizeRouteStops([list[idx - 1], s])
    const seg = s.segmentKm || res.stops[1]?.segmentKm || 0
    totalKm += seg
    return { ...s, segmentKm: seg }
  })
  return { stops: annotated, totalKm }
})

const routeStops = computed(() => routeSummary.value.stops)
const routeTotalKm = computed(() => routeSummary.value.totalKm)

const isCurrentLit = computed(() => {
  if (!activePlace.value) return false
  return footprints.value.some((f) => f.id === activePlace.value.id || (f.placeId && f.placeId === activePlace.value.placeId))
})

const isCurrentInRoute = computed(() => {
  if (!activePlace.value) return false
  return rawRouteStops.value.some((s) => s.id === activePlace.value.id)
})

function toggleEditorialStage() {
  if (drawerVisible.value || antipodeVisible.value || capsuleVisible.value || showRoutePanel.value) {
    drawerVisible.value = false
    closeAntipode()
    capsuleVisible.value = false
    showRoutePanel.value = false
    editorialPinned.value = true
    return
  }
  editorialPinned.value = !editorialPinned.value
}

function returnToEditorialHome() {
  activeView.value = 'explore'
  drawerVisible.value = false
  closeAntipode()
  capsuleVisible.value = false
  showRoutePanel.value = false
  showEscapeRadar.value = false
  editorialPinned.value = true
  selectedCoords.value = { lat: 22, lng: 88, distance: 464, shiftForDrawer: false, _ts: Date.now() }
}

function triggerDiscoveryBanner(text) {
  discoveryBanner.value = text
  clearTimeout(bannerTimer)
  bannerTimer = setTimeout(() => {
    discoveryBanner.value = ''
  }, 11000)
}

function openPackFromBanner() {
  discoveryBanner.value = ''
  customGachaPoolIds.value = []
  customGachaTitle.value = ''
  showGacha.value = true
}

function closeGachaOverlay() {
  showGacha.value = false
  customGachaPoolIds.value = []
  customGachaTitle.value = ''
}

function toggleEscapeRadar() {
  showEscapeRadar.value = !showEscapeRadar.value
  if (showEscapeRadar.value) {
    showRoutePanel.value = false
    antipodeVisible.value = false
    capsuleVisible.value = false
  }
}

function handleRadarUpdate({ origin, places }) {
  radarOrigin.value = origin || null
  highlightPlaces.value = Array.isArray(places) ? places : []
}

async function handleSelectRadarPlace(item) {
  if (!item) return
  activeView.value = 'explore'
  const known = LANDMARKS.find((l) => l.id === (item.landmarkCode || item.id)) || item
  await openPlaceDetail(item.lat, item.lng, known)
}

function openCustomRadarPack({ poolIds, title }) {
  customGachaPoolIds.value = Array.isArray(poolIds) ? poolIds : []
  customGachaTitle.value = title || '此刻逃离 · 定制风物包'
  discoveryBanner.value = ''
  showGacha.value = true
}

function openRadarSimilarToCard(card) {
  if (!card) return
  showGacha.value = false
  customGachaPoolIds.value = []
  customGachaTitle.value = ''
  activeView.value = 'explore'
  showRoutePanel.value = false
  const biome = String(card.biome || '').toLowerCase()
  const landscape =
    biome === 'coast' || biome === 'ocean' || biome === 'island'
      ? 'coast'
      : biome === 'polar' || biome === 'mountain' || biome === 'forest' || biome === 'glacier'
        ? 'mountain'
        : biome === 'heritage' || biome === 'town'
          ? 'town'
          : 'all'
  const estT = Math.round(25 - Math.abs(Number(card.lat || 25)) * 0.45)
  radarSeedFilter.value = {
    landscape,
    weather: 'all',
    tempMin: Math.max(-12, estT - 8),
    tempMax: Math.min(36, estT + 8),
    flight: 0,
    label: `相似 · ${card.name}`,
    _ts: Date.now()
  }
  showEscapeRadar.value = true
  showToast(`已为你按「${card.name}」的气候与风物特征展开全球搜寻`, 'success')
}

function handleHoverCoords(coords) {
  if (coords && typeof coords.lat === 'number') {
    liveCoords.value = coords
  }
}

/* 1. Solar Dial & Golden Hour */
function onSolarDialScrub(hour) {
  isSolarLive.value = false
  solarUtcHour.value = hour
}

function resetSolarToLive() {
  isSolarLive.value = true
  const proxy = { h: solarUtcHour.value }
  const target = getCurrentUtcHour()
  gsap.to(proxy, {
    h: target,
    duration: 0.75,
    ease: 'power2.out',
    onUpdate: () => { solarUtcHour.value = proxy.h }
  })
  showToast('已同步至此刻真实天文太阳位置')
}

function animateSolarToUnlock(targetUtc) {
  isSolarLive.value = false
  let start = solarUtcHour.value
  let diff = targetUtc - start
  if (diff > 12) diff -= 24
  if (diff < -12) diff += 24
  const proxy = { v: 0 }
  gsap.to(proxy, {
    v: diff,
    duration: 1.45,
    ease: 'power2.inOut',
    onUpdate: () => {
      let next = (start + proxy.v) % 24
      if (next < 0) next += 24
      solarUtcHour.value = next
    },
    onComplete: () => {
      triggerDiscoveryBanner('天光秘钥已开启 · 获得一枚珍稀风物封缄')
    }
  })
}

async function flyToGoldenDispatch() {
  if (!goldenDispatch.value) return
  const lm = goldenDispatch.value.landmark
  showToast(`正飞往此刻黄金暮光：${lm.name}（${goldenDispatch.value.solar.localTime}）`, 'success')
  await openPlaceDetail(lm.lat, lm.lng, lm)
  triggerDiscoveryBanner(`追光奇遇 · 在${lm.name}邂逅一枚风物封缄`)
}

async function handleChaseGoldenHour(kind = 'SUNSET') {
  dockRef.value?.closeTray?.()
  antipodeVisible.value = false
  capsuleVisible.value = false
  const ranked = findGoldenHourPlaces(LANDMARKS, solarUtcHour.value, kind)
  const pick = ranked[0]
  if (!pick) return
  const lm = pick.landmark
  const label = kind === 'SUNSET' ? '黄金日落' : '破晓晨光'
  showToast(`正为你飞往此刻的${label}：${lm.name}（当地时间 ${pick.solar.localTime}）`, 'success')
  await openPlaceDetail(lm.lat, lm.lng, lm)
  triggerDiscoveryBanner(`追光奇遇 · 在${lm.name}邂逅一枚珍稀风物封缄`)
}

/* 2. Antipode Core Tunnel */
async function handleAntipodeTrigger({ lat, lng, originCode = null }) {
  drawerVisible.value = false
  capsuleVisible.value = false
  showRoutePanel.value = false
  antipodeVisible.value = true
  antipodeLoading.value = true
  antipodeData.value = null
  xrayActive.value = true
  ambientAudio.playAntipodeDive()

  try {
    const res = await api.resolveAntipode(lat, lng, originCode || '')
    antipodeData.value = res
    triggerDiscoveryBanner('地心穿越达成 · 发现一枚对跖风物封缄')
  } catch (err) {
    showToast(err?.message || '解析对跖点失败，请稍后重试', 'warn')
    antipodeVisible.value = false
  } finally {
    antipodeLoading.value = false
  }
}

function triggerAntipodeFromPlace(place) {
  if (!place) return
  globeRef.value?.diveToAntipode(place.lat, place.lng)
  handleAntipodeTrigger({ lat: place.lat, lng: place.lng, originCode: place.landmarkCode || (place.isFlagship ? place.id : null) })
}

function triggerAntipodeDemo() {
  const base = activePlace.value || LANDMARKS.find((l) => l.id === 'guilin') || LANDMARKS[0]
  globeRef.value?.diveToAntipode(base.lat, base.lng)
  handleAntipodeTrigger({ lat: base.lat, lng: base.lng, originCode: base.landmarkCode || base.id })
}

function toggleXray() {
  xrayActive.value = !xrayActive.value
  globeRef.value?.setXrayMode(xrayActive.value)
}

function closeAntipode() {
  antipodeVisible.value = false
  if (xrayActive.value) {
    xrayActive.value = false
    globeRef.value?.setXrayMode(false)
  }
}

async function landOnAntipode(antiPlace) {
  closeAntipode()
  if (!antiPlace) return
  const known = LANDMARKS.find((l) => l.id === antiPlace.landmarkCode) || null
  await openPlaceDetail(antiPlace.lat, antiPlace.lng, known)
}

function returnToOrigin(origin) {
  closeAntipode()
  if (!origin) return
  selectedCoords.value = { lat: origin.lat, lng: origin.lng, distance: 230, shiftForDrawer: false, _ts: Date.now() }
}

/* 3. Geo Time Capsules */
async function loadCapsules() {
  try {
    const list = await api.listCapsules()
    if (Array.isArray(list)) capsules.value = list
  } catch { /* ignore */ }
}

function handleSelectCapsule(cap) {
  drawerVisible.value = false
  closeAntipode()
  activeCapsule.value = cap
  capsuleMode.value = 'read'
  capsuleVisible.value = true
  selectedCoords.value = { lat: cap.lat, lng: cap.lng, distance: 205, shiftForDrawer: false, _ts: Date.now() }
  ambientAudio.playCapsuleBloom()
}

function pickRandomCapsule() {
  dockRef.value?.closeTray?.()
  if (!capsules.value.length) {
    showToast('当前地球上暂无漂浮胶囊，先埋下第一枚吧')
    return
  }
  const pool = capsules.value.filter((c) => c.id !== activeCapsule.value?.id)
  const pick = pool[Math.floor(Math.random() * pool.length)] || capsules.value[0]
  handleSelectCapsule(pick)
}

function openBuryCapsuleModal(place = null) {
  dockRef.value?.closeTray?.()
  closeAntipode()
  drawerVisible.value = false
  capsuleTargetPlace.value = place || activePlace.value || {
    lat: liveCoords.value.lat,
    lng: liveCoords.value.lng,
    name: liveCoords.value.label || '此刻坐标'
  }
  capsuleMode.value = 'bury'
  capsuleVisible.value = true
}

function onCapsuleBuried(created) {
  capsuleVisible.value = false
  if (created && created.lat != null) {
    capsules.value = [created, ...capsules.value]
    showCapsules.value = true
    selectedCoords.value = { lat: created.lat, lng: created.lng, distance: 210, shiftForDrawer: false, _ts: Date.now() }
  }
  showToast('时空胶囊已封缄入轨', 'success')
  triggerDiscoveryBanner('封缄留声 · 获得一枚风物珍藏卡包')
}

function onCapsuleResonated({ id, likeCount }) {
  const target = capsules.value.find((c) => c.id === id)
  if (target) target.likeCount = likeCount
}

async function exploreFromCapsule(cap) {
  capsuleVisible.value = false
  const known = LANDMARKS.find((l) => l.id === cap.landmarkCode) || null
  await openPlaceDetail(cap.lat, cap.lng, known)
}

/* 4. Soundscape & Focus Orbit */
function syncSoundscapeForPlace(place) {
  if (!place) return
  const solar = getSolarInfo(place.lat, place.lng, solarUtcHour.value)
  ambientAudio.updateSoundscape({
    biome: place.biome || 'ocean',
    audioType: place.audioType || 'ocean',
    windSpeed: place.windSpeed ?? 10,
    weatherText: place.weatherText || '微风晴朗',
    isNight: solar.phase === 'NIGHT' || solar.phase === 'TWILIGHT',
    placeName: place.name
  })
}

function toggleSound() {
  const p = activePlace.value
  const solar = p ? getSolarInfo(p.lat, p.lng, solarUtcHour.value) : { phase: 'DAY' }
  soundOn.value = ambientAudio.toggle(p?.audioType || 'ocean', {
    biome: p?.biome || 'ocean',
    windSpeed: p?.windSpeed ?? 10,
    weatherText: p?.weatherText || '温和微风',
    isNight: solar.phase === 'NIGHT' || solar.phase === 'TWILIGHT',
    placeName: p?.name || '漫游星球'
  })
}

function enterFocusMode() {
  dockRef.value?.closeTray?.()
  drawerVisible.value = false
  closeAntipode()
  capsuleVisible.value = false
  showRoutePanel.value = false
  showEscapeRadar.value = false
  focusMode.value = true
  if (!soundOn.value) toggleSound()
}

function exitFocusMode() {
  focusMode.value = false
}

/* 5. Exploration, Cloud Sync & Routes */
async function handleSelectMoodPlace(item) {
  activeView.value = 'explore'
  const known = LANDMARKS.find((l) => l.id === (item.landmarkCode || item.id)) || item
  await openPlaceDetail(item.lat, item.lng, known)
}

async function loadOfficialRoutes() {
  try {
    const list = await api.listOfficialRoutes()
    if (Array.isArray(list)) officialRoutes.value = list
  } catch { /* ignore */ }
}

async function loadCloudUserData() {
  if (!isLoggedIn.value) return
  try {
    const [cloudFps, cloudRoutes] = await Promise.all([api.listFootprints(), api.listMyRoutes()])
    if (Array.isArray(cloudFps)) {
      footprints.value = cloudFps.map((f) => ({
        id: f.landmarkCode || f.id,
        placeId: f.placeId,
        name: f.name,
        country: f.country,
        continent: f.continent,
        lat: f.lat,
        lng: f.lng
      }))
      cloudFps.forEach((f) => {
        const key = f.landmarkCode || f.id
        if (f.note) notesMap.value[key] = f.note
        if (f.preferredStyle) cardStyleMap.value[key] = f.preferredStyle
      })
    }
    if (Array.isArray(cloudRoutes)) savedRoutes.value = cloudRoutes
  } catch { /* ignore */ }
}

async function onAuthenticated(user) {
  showToast(`欢迎回来，${user.nickname || user.username} · 云端足迹已同步`, 'success')
  await loadCloudUserData()
}

function handleLogout() {
  performLogout()
  savedRoutes.value = []
  activeRouteId.value = null
  if (activeView.value === 'admin') activeView.value = 'explore'
  showToast('已切换回游客漫游模式')
}

async function lightPlace(place, style = 'watercolor') {
  if (!place) return
  const key = place.landmarkCode || place.id
  if (!footprints.value.some((f) => f.id === key)) {
    footprints.value.push({
      id: key,
      placeId: place.placeId || null,
      name: place.name,
      country: place.country,
      continent: place.continent,
      lat: place.lat,
      lng: place.lng
    })
  }
  if (style) cardStyleMap.value[key] = style
  if (isLoggedIn.value) {
    try {
      await api.upsertFootprint({
        placeId: place.placeId || null,
        landmarkCode: place.landmarkCode || place.id,
        preferredStyle: style,
        note: notesMap.value[key] || ''
      })
    } catch { /* ignore */ }
  }
}

function onPackCardDrawn(place) {
  lightPlace(place, 'watercolor')
}

async function onFlyFromPack({ place, style, note }) {
  showGacha.value = false
  activeView.value = 'explore'
  preferredStyle.value = style || 'watercolor'
  if (note) notesMap.value[place.id] = note
  await lightPlace(place, preferredStyle.value)
  await openPlaceDetail(place.lat, place.lng, place)
}

async function flyFromGallery(card) {
  activeView.value = 'explore'
  const known = LANDMARKS.find((l) => l.id === card.landmarkCode) || null
  await openPlaceDetail(card.lat, card.lng, known)
}

async function handleSelectLandmark(lm) {
  activeView.value = 'explore'
  await openPlaceDetail(lm.lat, lm.lng, lm)
}

async function handlePickCoordinate({ lat, lng }) {
  activeView.value = 'explore'
  await openPlaceDetail(lat, lng, null)
}

async function openPlaceDetail(lat, lng, knownLandmark = null) {
  closeAntipode()
  capsuleVisible.value = false
  if (window.innerWidth < 1100) showRoutePanel.value = false
  drawerVisible.value = true
  resolvingPlace.value = true
  selectedCoords.value = { lat, lng, distance: 196, shiftForDrawer: true, _ts: Date.now() }

  if (knownLandmark) {
    activePlace.value = {
      ...knownLandmark,
      isFlagship: true,
      liveTemp: knownLandmark.climate?.temp?.[new Date().getMonth()] ?? 18,
      weatherText: '晴间微云',
      windSpeed: 9,
      localTime: getSolarInfo(lat, lng, solarUtcHour.value).localTime
    }
    syncSoundscapeForPlace(activePlace.value)
  }

  try {
    const resolved = await resolveCoordinate(lat, lng, knownLandmark)
    activePlace.value = resolved
    syncSoundscapeForPlace(resolved)
  } finally {
    resolvingPlace.value = false
  }
}

async function toggleFootprint(place) {
  const key = place.landmarkCode || place.id
  const idx = footprints.value.findIndex((f) => f.id === key)
  if (idx >= 0) {
    footprints.value.splice(idx, 1)
    if (isLoggedIn.value) {
      try { await api.deleteFootprint(place.placeId || key) } catch { /* ignore */ }
    }
    showToast(`已取消点亮「${place.name}」`)
  } else {
    await lightPlace(place, preferredStyle.value)
    showToast(`已点亮「${place.name}」足迹微光`, 'success')
  }
}

async function savePlaceNote({ placeId, note }) {
  notesMap.value[placeId] = note
  if (isLoggedIn.value && activePlace.value) {
    try {
      await api.upsertFootprint({
        placeId: activePlace.value.placeId || null,
        landmarkCode: activePlace.value.landmarkCode || placeId,
        preferredStyle: preferredStyle.value,
        note
      })
    } catch { /* ignore */ }
  }
}

function toggleRoutePanel() {
  activeView.value = 'explore'
  const next = !showRoutePanel.value
  showRoutePanel.value = next
  if (next) showEscapeRadar.value = false
  if (next && window.innerWidth < 1100) drawerVisible.value = false
}

function addToRoute(place) {
  const key = place.landmarkCode || place.id
  if (!rawRouteStops.value.some((s) => s.id === key)) {
    rawRouteStops.value.push({
      id: key,
      placeId: place.placeId || null,
      landmarkCode: place.landmarkCode || key,
      name: place.name,
      country: place.country,
      lat: place.lat,
      lng: place.lng
    })
    showToast(`已将「${place.name}」加入漫游航线`, 'success')
  }
  if (window.innerWidth >= 1100 && !showEscapeRadar.value) showRoutePanel.value = true
}

function focusRouteStop(stop) {
  const lm = LANDMARKS.find((l) => l.id === (stop.landmarkCode || stop.id)) || null
  openPlaceDetail(stop.lat, stop.lng, lm)
}

function removeRouteStop(id) {
  rawRouteStops.value = rawRouteStops.value.filter((s) => s.id !== id)
}

async function optimizeRoute() {
  if (rawRouteStops.value.length < 2) return
  try {
    const res = await api.optimizeRoute(
      rawRouteStops.value.map((s) => ({
        placeId: s.placeId || null,
        name: s.name,
        country: s.country,
        lat: s.lat,
        lng: s.lng,
        stayDays: s.stayDays || 2
      }))
    )
    if (res?.stops?.length) {
      rawRouteStops.value = res.stops.map((st, idx) => {
        const match = rawRouteStops.value.find((o) => (o.placeId && o.placeId === st.placeId) || o.name === st.name)
        return { ...(match || {}), ...st, id: match?.id || st.placeId || `stop_${idx}` }
      })
      showToast(`球面顺路优化完成 · 总航程 ${res.totalKm.toLocaleString()} km`, 'success')
      return
    }
  } catch { /* local fallback */ }
  const { stops, totalKm } = optimizeRouteStops(rawRouteStops.value)
  rawRouteStops.value = stops
  showToast(`顺路优化完成 · 总航程 ${totalKm.toLocaleString()} km`, 'success')
}

async function saveRouteToCloud(title) {
  if (!isLoggedIn.value) {
    showAuthModal.value = true
    return
  }
  if (rawRouteStops.value.length === 0) return
  try {
    const payload = {
      title,
      description: `包含 ${rawRouteStops.value.length} 个站点的全球慢游航线`,
      daysEst: rawRouteStops.value.length * 2,
      stops: rawRouteStops.value.map((s) => ({
        placeId: s.placeId || null,
        landmarkCode: s.landmarkCode || s.id,
        stayDays: s.stayDays || 2
      }))
    }
    const savedRoute = activeRouteId.value
      ? await api.updateRoute(activeRouteId.value, payload)
      : await api.createRoute(payload)
    activeRouteId.value = savedRoute.id
    activeRouteTitle.value = savedRoute.title
    savedRoutes.value = await api.listMyRoutes()
    showToast(`航线「${savedRoute.title}」已保存至云端`, 'success')
  } catch (err) {
    showToast(err?.message || '保存航线失败', 'warn')
  }
}

function loadSavedRoute(route) {
  stopTour()
  activeRouteId.value = route.id
  activeRouteTitle.value = route.title
  rawRouteStops.value = (route.stops || []).map((st) => ({ ...st, id: st.landmarkCode || st.id }))
  if (rawRouteStops.value[0]) focusRouteStop(rawRouteStops.value[0])
}

function loadOfficialRoute(tour) {
  stopTour()
  activeRouteId.value = null
  activeRouteTitle.value = tour.title
  rawRouteStops.value = (tour.stops || []).map((st) => ({ ...st, id: st.landmarkCode || st.id }))
  showToast(`已载入官方巡礼「${tour.title}」`, 'success')
  toggleRouteTour()
}

function clearRoute() {
  stopTour()
  activeRouteId.value = null
  rawRouteStops.value = []
}

function stopTour() {
  tourPlaying.value = false
  if (tourTimer) { clearInterval(tourTimer); tourTimer = null }
}

function toggleRouteTour() {
  if (tourPlaying.value) { stopTour(); return }
  if (rawRouteStops.value.length === 0) return
  tourPlaying.value = true
  let idx = 0
  const visitNext = () => {
    const stop = rawRouteStops.value[idx]
    if (!stop) { stopTour(); return }
    focusRouteStop(stop)
    idx = (idx + 1) % rawRouteStops.value.length
  }
  visitNext()
  tourTimer = setInterval(visitNext, 4400)
}

function toggleTheme() {
  theme.value = theme.value === 'day' ? 'night' : 'day'
}

function onGlobalKeydown(e) {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    if (!showGacha.value && !focusMode.value) showSpotlight.value = !showSpotlight.value
  } else if (e.key === 'Escape') {
    if (focusMode.value) focusMode.value = false
    else if (showSpotlight.value) showSpotlight.value = false
    else if (showProfileMenu.value) showProfileMenu.value = false
  }
}

function onGlobalPointerDown() {
  if (showProfileMenu.value) showProfileMenu.value = false
}

onMounted(async () => {
  document.documentElement.setAttribute('data-theme', theme.value)
  window.addEventListener('keydown', onGlobalKeydown)
  window.addEventListener('pointerdown', onGlobalPointerDown)

  solarTickTimer = setInterval(() => {
    if (isSolarLive.value) solarUtcHour.value = getCurrentUtcHour()
  }, 30000)

  await Promise.all([restoreSession(), loadOfficialRoutes(), loadCapsules()])
  if (isLoggedIn.value) {
    await loadCloudUserData()
  }
})

onUnmounted(() => {
  window.removeEventListener('keydown', onGlobalKeydown)
  window.removeEventListener('pointerdown', onGlobalPointerDown)
  if (solarTickTimer) clearInterval(solarTickTimer)
  clearTimeout(bannerTimer)
  stopTour()
  ambientAudio.stopAmbient()
})
</script>

<style scoped>
.app-shell {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
}

/* =====================================================================
 * 1. Ultra-Clean Floating Porcelain Top Bar (3 Rounded Elements — 大道至简!)
 * ===================================================================== */
.minimal-topbar {
  position: fixed;
  top: 22px;
  left: 32px;
  right: 32px;
  z-index: 36;
  display: grid;
  grid-template-columns: 1fr auto 1fr;
  align-items: center;
  gap: 14px;
  pointer-events: none;
}

.brand-pill {
  justify-self: start;
  pointer-events: auto;
  height: 42px;
  padding: 0 18px 0 10px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--text-primary);
  cursor: pointer;
}
.brand-pill:hover {
  transform: translateY(-1px);
}

.brand-star {
  width: 26px;
  height: 26px;
  border-radius: 50%;
  background: linear-gradient(145deg, #fdf3dc, #edd9b1);
  color: #a6782e;
  display: grid;
  place-items: center;
  box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.9);
}
[data-theme='night'] .brand-star {
  background: rgba(236, 206, 146, 0.16);
  color: #ebd096;
}
.brand-star svg {
  width: 13px;
  height: 13px;
}

.brand-name {
  font-family: var(--font-rounded);
  font-size: 15.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--text-primary);
}

/* Jewel-Like Top-Center Live Sunset Island */
.sunset-island {
  justify-self: center;
  pointer-events: auto;
  height: 40px;
  padding: 0 16px 0 13px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 9px;
  color: var(--text-primary);
  cursor: pointer;
}
.sunset-island:hover {
  transform: translateY(-1.5px);
}
.sunset-island:hover .si-arrow {
  transform: translateX(3px);
}

.si-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: linear-gradient(135deg, #f5b358, #e07b42);
  box-shadow: 0 0 10px rgba(235, 148, 72, 0.65);
  flex-shrink: 0;
}

.si-tag {
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  color: var(--accent-champagne);
  letter-spacing: 0.04em;
}

.si-place {
  font-family: var(--font-rounded);
  font-size: 13.5px;
  font-weight: 800;
  color: var(--text-primary);
  letter-spacing: 0.02em;
  max-width: 220px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.si-arrow {
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 800;
  color: var(--text-muted);
  transition: transform 0.2s ease, color 0.2s ease;
}
.sunset-island:hover .si-arrow {
  color: var(--text-primary);
}

/* Compact Right Icon Capsule */
.right-capsule {
  justify-self: end;
  pointer-events: auto;
  height: 42px;
  padding: 4px;
  border-radius: 999px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.rc-icon-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: transparent;
  color: var(--text-secondary);
  display: grid;
  place-items: center;
  cursor: pointer;
  transition: background 0.18s ease, color 0.18s ease, transform 0.18s ease;
}
.rc-icon-btn:hover {
  background: rgba(164, 146, 118, 0.14);
  color: var(--text-primary);
}
.rc-icon-btn:active {
  transform: scale(0.94);
}
.rc-svg {
  width: 17px;
  height: 17px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.account-wrap {
  position: relative;
}

.rc-avatar-btn {
  width: 34px;
  height: 34px;
  border-radius: 50%;
  border: none;
  background: linear-gradient(145deg, #2b2932, #18171d);
  color: #f6e7c6;
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 800;
  display: grid;
  place-items: center;
  cursor: pointer;
  box-shadow: 0 4px 12px -4px rgba(24, 22, 28, 0.36);
  transition: transform 0.2s ease, box-shadow 0.2s ease;
}
.rc-avatar-btn:hover {
  transform: scale(1.05);
}
[data-theme='night'] .rc-avatar-btn {
  background: linear-gradient(145deg, #f3e2be, #d7b476);
  color: #1a150c;
}

/* =====================================================================
 * 2. Rounded Porcelain Profile Popover & Global Toast
 * ===================================================================== */
.profile-popover {
  position: absolute;
  top: 46px;
  right: 0;
  width: 214px;
  border-radius: 24px;
  padding: 8px;
  display: flex;
  flex-direction: column;
  gap: 2px;
  z-index: 45;
}

.pp-user {
  padding: 8px 12px;
}
.pp-name {
  font-family: var(--font-rounded);
  font-size: 14.5px;
  font-weight: 800;
  color: var(--text-primary);
}
.pp-role {
  font-size: 11px;
  font-weight: 500;
  color: var(--text-muted);
  margin-top: 2px;
}

.pp-divider {
  height: 1px;
  background: var(--glass-outline);
  margin: 4px 8px;
}

.pp-item {
  width: 100%;
  height: 38px;
  padding: 0 12px;
  border-radius: 14px;
  border: none;
  background: transparent;
  color: var(--text-primary);
  font-family: var(--font-rounded);
  font-size: 13.5px;
  font-weight: 700;
  display: flex;
  align-items: center;
  justify-content: space-between;
  cursor: pointer;
  transition: background 0.16s ease;
}
.pp-item:hover {
  background: rgba(164, 146, 118, 0.12);
}
.pp-item.primary {
  background: linear-gradient(155deg, #2b2932, #19181e);
  color: #faf6ed;
  justify-content: center;
  font-weight: 700;
  border-radius: 999px;
}
.pp-item.admin-item .pp-meta {
  color: var(--accent-champagne);
}
.pp-item.danger {
  color: #c25757;
}

.pp-meta {
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  color: var(--text-muted);
}

.global-toast {
  position: fixed;
  top: 74px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 90;
  padding: 9px 18px;
  border-radius: 999px;
  font-family: var(--font-rounded);
  font-size: 13px;
  font-weight: 700;
  color: var(--text-primary);
  pointer-events: none;
}

/* Transitions */
.ui-fade-enter-active,
.ui-fade-leave-active {
  transition: opacity 0.36s ease;
}
.ui-fade-enter-from,
.ui-fade-leave-to {
  opacity: 0;
}

.menu-pop-enter-active,
.menu-pop-leave-active {
  transition: opacity 0.18s ease, transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
  transform-origin: top right;
}
.menu-pop-enter-from,
.menu-pop-leave-to {
  opacity: 0;
  transform: translateY(-8px) scale(0.95);
}

.toast-pop-enter-active,
.toast-pop-leave-active {
  transition: opacity 0.22s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.toast-pop-enter-from,
.toast-pop-leave-to {
  opacity: 0;
  transform: translate(-50%, -10px);
}

.view-fade-enter-active,
.view-fade-leave-active,
.gacha-fade-enter-active,
.gacha-fade-leave-active {
  transition: opacity 0.32s ease;
}
.view-fade-enter-from,
.view-fade-leave-to,
.gacha-fade-enter-from,
.gacha-fade-leave-to {
  opacity: 0;
}

@media (max-width: 780px) {
  .minimal-topbar { left: 16px; right: 16px; top: 16px; }
  .sunset-island { display: none; }
}
</style>

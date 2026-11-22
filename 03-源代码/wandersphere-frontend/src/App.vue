<template>
  <div class="app-shell">
    <!-- 3D Soft Realistic Apple Maps-style Earth Canvas -->
    <GlobeCanvas
      ref="globeRef"
      :theme="theme"
      :auto-rotate="showGacha || !drawerVisible"
      :drawer-open="drawerVisible"
      :lit-ids="footprints"
      :route-stops="routeStops"
      :selected-coords="selectedCoords"
      @pick-coordinate="handlePickCoordinate"
      @select-landmark="handleSelectLandmark"
    />

    <!-- Top Floating Glass Nav -->
    <TopNavBar
      v-if="!showGacha"
      :theme="theme"
      :sound-on="soundOn"
      :lit-count="footprints.length"
      :route-count="routeStops.length"
      @select-landmark="handleSelectLandmark"
      @random-roam="handleRandomRoam"
      @open-collection="showCollection = true"
      @open-route="toggleRoutePanel"
      @toggle-sound="toggleSound"
      @toggle-theme="toggleTheme"
      @reset-globe="resetGlobeView"
    />

    <!-- Bottom-right Re-open Pack FAB (clean unobstructed 3D Earth canvas) -->
    <div v-if="!showGacha" class="bottom-dock">
      <button class="pack-fab glass-pill" type="button" @click="showGacha = true">
        <span class="fab-icon">✦</span>
        <span>开启风物卡包</span>
      </button>
    </div>

    <!-- Right Frosted Glass Place Insight Drawer -->
    <PlaceInsightDrawer
      :visible="!showGacha && drawerVisible"
      :place="activePlace"
      :loading="resolvingPlace"
      :theme="theme"
      :is-lit="isCurrentLit"
      :in-route="isCurrentInRoute"
      :saved-note="activePlace ? notesMap[activePlace.id] || '' : ''"
      :initial-style="preferredStyle"
      @close="drawerVisible = false"
      @toggle-footprint="toggleFootprint"
      @add-to-route="addToRoute"
      @save-note="savePlaceNote"
    />

    <!-- Left Route Planner Panel -->
    <RoutePlannerPanel
      :visible="!showGacha && showRoutePanel"
      :stops="routeStops"
      :total-km="routeTotalKm"
      :tour-playing="tourPlaying"
      @close="showRoutePanel = false"
      @focus-stop="focusRouteStop"
      @remove-stop="removeRouteStop"
      @optimize="optimizeRoute"
      @clear="clearRoute"
      @play-tour="toggleRouteTour"
    />

    <!-- Collection & Footprints Modal -->
    <CollectionModal
      :visible="showCollection"
      :footprints="footprints"
      :notes-map="notesMap"
      :card-style-map="cardStyleMap"
      @close="showCollection = false"
      @fly-to-place="handleSelectLandmark"
    />

    <!-- Opening Ceremony: Holographic Card Pack Gacha Overlay -->
    <Transition name="gacha-fade">
      <PackOpeningOverlay
        v-if="showGacha"
        :drawn-ids="footprints.map((f) => f.id)"
        @skip="showGacha = false"
        @card-drawn="onPackCardDrawn"
        @fly-to-place="onFlyFromPack"
      />
    </Transition>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref, watch } from 'vue'
import { LANDMARKS } from './data/landmarks'
import { optimizeRouteStops, resolveCoordinate } from './services/geoService'
import { ambientAudio } from './utils/ambientAudio'
import GlobeCanvas from './components/globe/GlobeCanvas.vue'
import PackOpeningOverlay from './components/gacha/PackOpeningOverlay.vue'
import PlaceInsightDrawer from './components/drawer/PlaceInsightDrawer.vue'
import TopNavBar from './components/panels/TopNavBar.vue'
import CollectionModal from './components/panels/CollectionModal.vue'
import RoutePlannerPanel from './components/panels/RoutePlannerPanel.vue'

const STORAGE_KEY = 'wandersphere_user_state_v1'

const globeRef = ref(null)
const theme = ref('day')
const soundOn = ref(false)
const showGacha = ref(true)
const drawerVisible = ref(false)
const showCollection = ref(false)
const showRoutePanel = ref(false)

const activePlace = ref(null)
const preferredStyle = ref('watercolor')
const resolvingPlace = ref(false)
const selectedCoords = ref(null)

const footprints = ref([])
const notesMap = ref({})
const cardStyleMap = ref({})
const rawRouteStops = ref([])
const tourPlaying = ref(false)
let tourTimer = null

// Restore user state from localStorage
try {
  const saved = localStorage.getItem(STORAGE_KEY)
  if (saved) {
    const parsed = JSON.parse(saved)
    if (Array.isArray(parsed.footprints)) footprints.value = parsed.footprints
    if (parsed.notesMap) notesMap.value = parsed.notesMap
    if (parsed.cardStyleMap) cardStyleMap.value = parsed.cardStyleMap
    if (Array.isArray(parsed.routeStops)) rawRouteStops.value = parsed.routeStops
    if (parsed.theme === 'night' || parsed.theme === 'day') theme.value = parsed.theme
  }
} catch {
  // ignore corrupted local storage
}

function persistState() {
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        footprints: footprints.value,
        notesMap: notesMap.value,
        cardStyleMap: cardStyleMap.value,
        routeStops: rawRouteStops.value,
        theme: theme.value
      })
    )
  } catch {
    // ignore storage limits
  }
}

watch([footprints, notesMap, cardStyleMap, rawRouteStops, theme], persistState, { deep: true })

watch(
  theme,
  (val) => {
    document.documentElement.setAttribute('data-theme', val)
  },
  { immediate: true }
)

const routeSummary = computed(() => {
  let totalKm = 0
  const list = rawRouteStops.value
  const annotated = list.map((s, idx) => {
    if (idx === 0) return { ...s, segmentKm: 0 }
    const res = optimizeRouteStops([list[idx - 1], s])
    const seg = res.stops[1]?.segmentKm || 0
    totalKm += seg
    return { ...s, segmentKm: seg }
  })
  return { stops: annotated, totalKm }
})

const routeStops = computed(() => routeSummary.value.stops)
const routeTotalKm = computed(() => routeSummary.value.totalKm)

const isCurrentLit = computed(() => {
  if (!activePlace.value) return false
  return footprints.value.some((f) => f.id === activePlace.value.id)
})

const isCurrentInRoute = computed(() => {
  if (!activePlace.value) return false
  return rawRouteStops.value.some((s) => s.id === activePlace.value.id)
})

function lightPlace(place, style = 'diorama') {
  if (!place) return
  if (!footprints.value.some((f) => f.id === place.id)) {
    footprints.value.push({
      id: place.id,
      name: place.name,
      country: place.country,
      continent: place.continent,
      lat: place.lat,
      lng: place.lng
    })
  }
  if (style) {
    cardStyleMap.value[place.id] = style
  }
}

function onPackCardDrawn(place) {
  lightPlace(place, 'watercolor')
}

async function onFlyFromPack({ place, style, note }) {
  showGacha.value = false
  preferredStyle.value = style || 'watercolor'
  if (note) {
    notesMap.value[place.id] = note
  }
  lightPlace(place, preferredStyle.value)
  await openPlaceDetail(place.lat, place.lng, place)
}

async function handleSelectLandmark(lm) {
  await openPlaceDetail(lm.lat, lm.lng, lm)
}

async function handlePickCoordinate({ lat, lng }) {
  await openPlaceDetail(lat, lng, null)
}

async function openPlaceDetail(lat, lng, knownLandmark = null) {
  if (window.innerWidth < 980) {
    showRoutePanel.value = false
  }
  drawerVisible.value = true
  resolvingPlace.value = true
  selectedCoords.value = { lat, lng, distance: 176, _ts: Date.now() }

  if (knownLandmark) {
    activePlace.value = {
      ...knownLandmark,
      isFlagship: true,
      liveTemp: knownLandmark.climate.temp[new Date().getMonth()] ?? 18,
      weatherText: '晴间微光',
      windSpeed: 8,
      localTime: '--:--'
    }
    ambientAudio.setBiome(knownLandmark.audioType || 'ocean')
  }

  try {
    const resolved = await resolveCoordinate(lat, lng, knownLandmark)
    activePlace.value = resolved
    ambientAudio.setBiome(resolved.audioType || 'ocean')
  } finally {
    resolvingPlace.value = false
  }
}

function handleRandomRoam() {
  const pool = LANDMARKS.filter((l) => l.id !== activePlace.value?.id)
  const target = pool[Math.floor(Math.random() * pool.length)] || LANDMARKS[0]
  openPlaceDetail(target.lat, target.lng, target)
}

function toggleFootprint(place) {
  const idx = footprints.value.findIndex((f) => f.id === place.id)
  if (idx >= 0) {
    footprints.value.splice(idx, 1)
  } else {
    lightPlace(place, preferredStyle.value)
  }
}

function savePlaceNote({ placeId, note }) {
  notesMap.value[placeId] = note
}

function toggleRoutePanel() {
  const next = !showRoutePanel.value
  showRoutePanel.value = next
  if (next && window.innerWidth < 980) {
    drawerVisible.value = false
  }
}

function addToRoute(place) {
  if (!rawRouteStops.value.some((s) => s.id === place.id)) {
    rawRouteStops.value.push({
      id: place.id,
      name: place.name,
      country: place.country,
      lat: place.lat,
      lng: place.lng
    })
  }
  if (window.innerWidth >= 980) {
    showRoutePanel.value = true
  }
}

function focusRouteStop(stop) {
  const lm = LANDMARKS.find((l) => l.id === stop.id) || null
  openPlaceDetail(stop.lat, stop.lng, lm)
}

function removeRouteStop(id) {
  rawRouteStops.value = rawRouteStops.value.filter((s) => s.id !== id)
}

function optimizeRoute() {
  const { stops } = optimizeRouteStops(rawRouteStops.value)
  rawRouteStops.value = stops
}

function clearRoute() {
  stopTour()
  rawRouteStops.value = []
}

function stopTour() {
  tourPlaying.value = false
  if (tourTimer) {
    clearInterval(tourTimer)
    tourTimer = null
  }
}

function toggleRouteTour() {
  if (tourPlaying.value) {
    stopTour()
    return
  }
  if (rawRouteStops.value.length === 0) return
  tourPlaying.value = true
  let idx = 0
  const visitNext = () => {
    const stop = rawRouteStops.value[idx]
    if (!stop) {
      stopTour()
      return
    }
    focusRouteStop(stop)
    idx = (idx + 1) % rawRouteStops.value.length
  }
  visitNext()
  tourTimer = setInterval(visitNext, 3800)
}

function toggleSound() {
  const audioType = activePlace.value?.audioType || 'ocean'
  soundOn.value = ambientAudio.toggle(audioType)
}

function toggleTheme() {
  theme.value = theme.value === 'day' ? 'night' : 'day'
}

function resetGlobeView() {
  drawerVisible.value = false
  selectedCoords.value = { lat: 28, lng: 105, distance: 268, _ts: Date.now() }
}

onMounted(() => {
  // Set gentle default ambient theme
  document.documentElement.setAttribute('data-theme', theme.value)
})

onUnmounted(() => {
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

.bottom-dock {
  position: fixed;
  right: 18px;
  bottom: 18px;
  z-index: 18;
  display: flex;
  align-items: center;
  justify-content: flex-end;
  pointer-events: none;
}

.pack-fab {
  pointer-events: auto;
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 9px 18px;
  border-radius: 999px;
  font-family: var(--font-display);
  font-size: 13.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--text-primary);
  cursor: pointer;
}

.fab-icon {
  color: var(--accent-primary);
  font-size: 14px;
}

.gacha-fade-enter-active,
.gacha-fade-leave-active {
  transition: opacity 0.55s ease, transform 0.55s cubic-bezier(0.22, 1, 0.36, 1);
}
.gacha-fade-enter-from,
.gacha-fade-leave-to {
  opacity: 0;
  transform: scale(1.03);
}

@media (max-width: 768px) {
  .hint-pill {
    display: none;
  }
}
</style>

<template>
  <div class="gacha-overlay" :class="{ 'animate-shake': isShaking }">
    <!-- Warm Museum Cream Studio Cyclorama + subtle theatrical gallery vignette during emergence -->
    <div
      class="gacha-backdrop"
      :class="[
        phase !== 'pack' ? `aura-${backdropRarity}` : '',
        { 'is-emerging': phase === 'emerging' }
      ]"
    ></div>

    <!-- Backstage High-DPI 2D Volumetric Cathedral God-Rays & Radial Light Blooms (strictly BEHIND 3D pack & cards!) -->
    <canvas ref="backFxCanvasRef" class="fx-back-canvas"></canvas>

    <!-- Full-stage Tap Skip Capture Layer (active after 480ms grace guard during emerging) -->
    <div
      v-if="phase === 'emerging' && canTapSkip"
      class="tap-skip-capture"
      title="点击任意处跳过动画"
      @click="handleSkipEmergence"
    ></div>

    <!-- Full-stage Three.js 3D Physical Foil Pack + 5-Card Stack Renderer -->
    <div class="stage3d-fullscreen" :class="{ 'stage-hidden-pointer': phase === 'summary' }">
      <HoloPackStage3D
        ref="stage3dRef"
        :pack="activePack"
        :cards="drawnCards"
        :active-index="activeCardIndex"
        :peak-rarity="peakRarity"
        :active-style="activeStyle"
        :note="currentCardNote"
        :phase="phase"
        :flipped="cardFlipped"
        @tear-complete="handleTearComplete"
        @tear-slash="handleTearSlash"
        @charge-start="handleChargeStart"
        @charge-pulse="handleChargePulse"
        @rarity-upgrade="handleRarityUpgrade"
        @burst-climax="handleBurstClimax"
        @confetti-blizzard="handleConfettiBlizzard"
        @emerge-done="handleEmergeDone"
        @advance-card="handleAdvanceCard"
        @card-swiped="handleCardSwiped"
        @pack-entrance="handlePackEntrance"
        @pack-flip-change="handlePackFlipChange"
        @update:flipped="handleCardFlipUpdate"
      />
    </div>

    <!-- MUSEUM 5-CARD GALLERY SPREAD (All 5 drawn cards swaying gently in 3D, ZERO small text!) -->
    <Transition name="summary-fade">
      <div v-if="phase === 'summary'" class="summary-gallery-layer">
        <div class="summary-spread-row">
          <div
            v-for="(card, idx) in drawnCards"
            :key="`sum-${card.id}-${idx}`"
            class="summary-card-slot"
            :class="[`slot-tier-${card.rarity || 'R'}`, `slot-pos-${idx}`]"
            :style="{ '--delay': `${idx * 65}ms` }"
          >
            <div v-if="card.rarity === 'SSR' || card.rarity === 'SR'" class="slot-tier-halo"></div>
            <HoloRegionCard
              :place="card"
              :active-style="activeStyle"
              :note="notesById[card.id] || card.defaultNote || card.tagline"
              :compact="true"
              @card-click="inspectSummaryCard(idx)"
            />
          </div>
        </div>
      </div>
    </Transition>

    <!-- Fullscreen High-DPI 2D Particle, Multi-Shockwave & Foil Ribbon FX Layer -->
    <canvas ref="fxCanvasRef" class="fx-overlay-canvas"></canvas>

    <!-- Fullscreen Radial Rarity Flash Telegraph -->
    <div
      class="flash-overlay"
      :class="{ 'flash-burst': flashActive }"
      :style="flashStyle"
    ></div>

    <!-- 5-Card Stack Progress Pips (clean tactile indicator during 1..5 stack swipe) -->
    <Transition name="fade-fast">
      <div v-if="phase === 'stack'" class="deck-pips-track">
        <button
          v-for="(card, idx) in drawnCards"
          :key="`pip-${card.id}-${idx}`"
          type="button"
          class="deck-pip"
          :class="[
            idx <= maxRevealedIndex ? `pip-${card.rarity || 'R'}` : 'pip-sealed',
            { 'pip-active': idx === activeCardIndex, 'pip-seen': idx < activeCardIndex }
          ]"
          :disabled="idx > maxRevealedIndex"
          :title="idx <= maxRevealedIndex ? card.name : `第 ${idx + 1} 张`"
          @click.stop="jumpToStackIndex(idx)"
        >
          <span v-if="idx <= maxRevealedIndex && card.rarity === 'SSR'">✧</span>
          <span v-else-if="idx <= maxRevealedIndex && card.rarity === 'SR'">✦</span>
          <span v-else>{{ idx + 1 }}</span>
        </button>
      </div>
    </Transition>

    <!-- Fleeting Climax Rarity Signal -->
    <Transition name="climax-pop">
      <div v-if="climaxBanner" class="climax-signal-pill" :class="`sig-${climaxBanner.rarity}`">
        {{ climaxBanner.text }}
      </div>
    </Transition>

    <!-- Single-Row Editorial Floating Header (Spacious ZCOOL XiaoWei Chinese, ZERO small clutter!) -->
    <div class="gacha-header">
      <div class="gacha-brand glass-pill">
        <svg class="brand-star-svg" viewBox="0 0 24 24" aria-hidden="true">
          <path d="M12 2.5L14.4 9.6L21.5 12L14.4 14.4L12 21.5L9.6 14.4L2.5 12L9.6 9.6Z" fill="currentColor" />
        </svg>
        <span class="brand-title">漫游星球</span>
      </div>

      <div class="header-center-title">
        <template v-if="phase === 'pack'">
          <span class="editorial-title">{{ customPackTitle || '风物启封' }}</span>
        </template>
        <template v-else-if="phase === 'emerging'">
          <span class="header-rarity-chip" :class="`chip-${peakRarity}`">
            {{ peakRarity === 'SSR' ? '✧ 传世典藏 · SSR' : peakRarity === 'SR' ? '✦ 极光珍藏 · SR' : '◇ 启封五览' }}
          </span>
        </template>
        <template v-else-if="phase === 'stack' && activeCard">
          <span class="header-rarity-chip" :class="`chip-${activeCard.rarity || 'R'}`">
            {{ activeCard.rarity === 'SSR' ? '✧ SSR' : activeCard.rarity === 'SR' ? '✦ SR' : '◇ R' }}
          </span>
          <span class="editorial-title">{{ activeCard.name }}</span>
        </template>
        <template v-else-if="phase === 'inspect' && activeCard">
          <span class="header-rarity-chip" :class="`chip-${activeCard.rarity || 'R'}`">
            {{ activeCard.rarity === 'SSR' ? '✧ SSR' : activeCard.rarity === 'SR' ? '✦ SR' : '◇ R' }}
          </span>
          <span class="editorial-title">{{ activeCard.name }}</span>
        </template>
        <template v-else-if="phase === 'summary'">
          <span class="editorial-title">典藏五览</span>
          <span v-if="summaryTierText" class="header-rarity-chip" :class="`chip-${peakRarity}`">
            {{ summaryTierText }}
          </span>
        </template>
      </div>

      <div class="header-right-actions">
        <button
          v-if="phase === 'emerging'"
          class="glass-btn btn-sm"
          type="button"
          title="跳过启封动画"
          @click.stop="handleSkipEmergence"
        >
          <span>跳过</span>
          <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M5 5l8 7-8 7V5zM15 5l6 7-6 7" />
          </svg>
        </button>

        <button
          v-if="phase === 'stack'"
          class="glass-btn btn-sm"
          type="button"
          title="查看五张典藏卡"
          @click.stop="openSummarySpread"
        >
          <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
            <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
            <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
            <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
          </svg>
          <span>总览</span>
        </button>

        <button
          class="glass-btn icon-only"
          type="button"
          :title="sfxOn ? '静音音效' : '开启音效'"
          @click.stop="toggleSfx"
        >
          <svg v-if="sfxOn" class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 5L6 9H3v6h3l5 4V5z" />
            <path d="M15.5 8.5a5 5 0 0 1 0 7" />
            <path d="M18.5 5.8a9 9 0 0 1 0 12.4" />
          </svg>
          <svg v-else class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path d="M11 5L6 9H3v6h3l5 4V5z" />
            <path d="M22 9l-6 6M16 9l6 6" />
          </svg>
        </button>

        <button class="glass-btn btn-sm" type="button" @click.stop="emit('skip')">
          <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="12" r="9" />
            <path d="M3.5 12h17M12 3a13 13 0 0 1 0 18M12 3a13 13 0 0 0 0 18" />
          </svg>
          <span>漫游地球</span>
        </button>
      </div>
    </div>

    <!-- Bottom Controls Dock (ZERO note/寄语 input bar, pure sculpted rounded Chinese controls!) -->
    <div class="gacha-bottom-dock">
      <!-- PACK PHASE: Flip to inspect authentic barcode back or rip open cleanly -->
      <div v-if="phase === 'pack'" class="revealed-dock pack-action-dock">
        <div class="dock-capsule">
          <button class="glass-btn btn-lg" type="button" @click="togglePackBackView">
            <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 0 1 15.4-6.3L21 8" />
              <path d="M21 3v5h-5" />
              <path d="M21 12a9 9 0 0 1-15.4 6.3L3 16" />
              <path d="M3 21v-5h5" />
            </svg>
            <span>{{ packShowingBack ? '翻回正面' : '翻看背面' }}</span>
          </button>

          <button class="glass-btn btn-lg primary-btn" type="button" @click="triggerQuickRip">
            <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3l2.2 6.2L20.5 11.5l-6.3 2.3L12 20l-2.2-6.2-6.3-2.3 6.3-2.3L12 3z" />
            </svg>
            <span>划开卡包</span>
          </button>
        </div>
      </div>

      <!-- STACK PHASE: Click card face to flip; clean engraved NEXT button (no counter!) -->
      <div v-else-if="phase === 'stack' && activeCard" class="revealed-dock">
        <div class="dock-capsule">
          <button class="glass-btn btn-lg primary-btn next-hero-btn" type="button" @click="triggerNextCard">
            <span>{{ activeCardIndex < 4 ? '下一张' : '五卡总览' }}</span>
            <svg v-if="activeCardIndex < 4" class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
            <svg v-else class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <rect x="3.5" y="3.5" width="7" height="7" rx="1.5" />
              <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
              <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
              <rect x="13.5" y="13.5" width="7" height="7" rx="1.5" />
            </svg>
          </button>
        </div>
      </div>

      <!-- SUMMARY PHASE: All 5 cards swaying together -->
      <div v-else-if="phase === 'summary'" class="revealed-dock">
        <div class="dock-capsule">
          <button class="glass-btn btn-lg" type="button" @click="redraw">
            <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M3 12a9 9 0 1 0 2.6-6.4L3 8" />
              <path d="M3 3v5h5" />
            </svg>
            <span>再抽一包</span>
          </button>

          <button
            v-if="highlightCard"
            class="glass-btn btn-lg"
            type="button"
            title="打开此刻逃离雷达，寻找与这张卡气候/地貌相似的全球宝藏地"
            @click="emit('find-similar', highlightCard)"
          >
            <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 12l4.5-4.5" />
            </svg>
            <span>找相似风物</span>
          </button>

          <button
            v-if="highlightCard"
            class="glass-btn btn-lg primary-btn fly-btn"
            type="button"
            @click="flyToPlace(highlightCard)"
          >
            <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 3L10 14" />
              <path d="M21 3l-7 18-4-7-7-4 18-7z" />
            </svg>
            <span>飞往 · {{ highlightCard.name }}</span>
          </button>
        </div>
      </div>

      <!-- INSPECT PHASE: Fullscreen single card zoomed from 5-card gallery (click card face to flip!) -->
      <div v-else-if="phase === 'inspect' && activeCard" class="revealed-dock">
        <div class="dock-capsule">
          <button class="glass-btn btn-lg" type="button" @click="returnToSummary">
            <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M19 12H5M11 6l-6 6 6 6" />
            </svg>
            <span>五卡总览</span>
          </button>

          <button
            class="glass-btn btn-lg"
            type="button"
            title="打开此刻逃离雷达，寻找与这张卡风格相似的全球目的地"
            @click="emit('find-similar', activeCard)"
          >
            <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="12" r="8.5" />
              <path d="M12 12l4.5-4.5" />
            </svg>
            <span>找相似风物</span>
          </button>

          <button class="glass-btn btn-lg primary-btn fly-btn" type="button" @click="flyToPlace(activeCard)">
            <svg class="btn-icon" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M21 3L10 14" />
              <path d="M21 3l-7 18-4-7-7-4 18-7z" />
            </svg>
            <span>飞往 · {{ activeCard.name }}</span>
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
import HoloRegionCard from './HoloRegionCard.vue'

const props = defineProps({
  drawnIds: { type: Array, default: () => [] },
  customPoolIds: { type: Array, default: () => [] },
  customPackTitle: { type: String, default: '' }
})

const emit = defineEmits(['skip', 'fly-to-place', 'card-drawn', 'find-similar'])

const stage3dRef = ref(null)
const backFxCanvasRef = ref(null)
const fxCanvasRef = ref(null)
let fxEngine = null

const activePack = CARD_PACKS[0]
const phase = ref('pack') // 'pack' | 'emerging' | 'stack' | 'summary' | 'inspect'
const activeStyle = ref('watercolor')
const cardFlipped = ref(false)
const packShowingBack = ref(false)
const sfxOn = ref(ambientAudio.sfxEnabled)

const RARITY_ORDER = { R: 0, SR: 1, SSR: 2 }

/**
 * Draws 5 completely distinct landmark cards from the 100-card flagship set
 * (5% SSR / 15% SR / 80% R per card, preferring uncollected landmarks, sorted R -> SR -> SSR for pack suspense!)
 */
function pickFiveFromPack(pack, excludeIds = []) {
  const customSet = Array.isArray(props.customPoolIds) && props.customPoolIds.length > 0 ? new Set(props.customPoolIds) : null
  const customPool = customSet ? LANDMARKS.filter((l) => customSet.has(l.id)) : []
  const basePool = LANDMARKS.filter((l) => pack.poolIds.includes(l.id))
  const pool = customPool.length >= 5 ? customPool : customPool.length > 0 ? [...customPool, ...basePool.filter((l) => !customSet.has(l.id))] : basePool
  const picked = []
  const pickedIds = new Set()

  // If custom Radar pool was sealed, prioritize drawing straight from the user's matched climate spots!
  if (customPool.length > 0) {
    const shuffledCustom = [...customPool].sort(() => Math.random() - 0.5)
    for (const c of shuffledCustom) {
      if (picked.length >= 5) break
      if (!pickedIds.has(c.id)) {
        picked.push(c)
        pickedIds.add(c.id)
      }
    }
  }

  for (let slot = picked.length; slot < 5; slot++) {
    const roll = Math.random()
    const targetRarity = roll < 0.05 ? 'SSR' : roll < 0.20 ? 'SR' : 'R'
    const tierPool = pool.filter((l) => l.rarity === targetRarity && !pickedIds.has(l.id))
    const fallbackPool = pool.filter((l) => !pickedIds.has(l.id))
    const effectivePool = tierPool.length > 0 ? tierPool : fallbackPool

    const uncollected = effectivePool.filter((l) => !props.drawnIds.includes(l.id) && !excludeIds.includes(l.id))
    const fresh = effectivePool.filter((l) => !excludeIds.includes(l.id))
    const candidates = uncollected.length > 0 ? uncollected : fresh.length > 0 ? fresh : effectivePool
    const chosen = candidates[Math.floor(Math.random() * candidates.length)] || LANDMARKS[slot]
    picked.push(chosen)
    pickedIds.add(chosen.id)
  }

  // Authentic TCG ordering: common R cards first, saving SR / SSR hits for the thrilling finale cards!
  picked.sort((a, b) => (RARITY_ORDER[a.rarity || 'R'] || 0) - (RARITY_ORDER[b.rarity || 'R'] || 0))
  return picked
}

const drawnCards = ref(pickFiveFromPack(activePack))
const activeCardIndex = ref(0)
const maxRevealedIndex = ref(0)
const notesById = ref({})

function seedNotesForPack(cards) {
  const next = { ...notesById.value }
  cards.forEach((c) => {
    if (!next[c.id]) {
      next[c.id] = c.defaultNote || c.tagline || ''
    }
  })
  notesById.value = next
}
seedNotesForPack(drawnCards.value)

const activeCard = computed(() => drawnCards.value[activeCardIndex.value] || drawnCards.value[0])

const peakRarity = computed(() => {
  if (drawnCards.value.some((c) => c.rarity === 'SSR')) return 'SSR'
  if (drawnCards.value.some((c) => c.rarity === 'SR')) return 'SR'
  return 'R'
})

// Flagship hit card for the summary "Fly to..." button (highest rarity card, i.e., card #5)
const highlightCard = computed(() => drawnCards.value[drawnCards.value.length - 1] || drawnCards.value[0])

const backdropRarity = computed(() => {
  if (phase.value === 'stack' || phase.value === 'inspect') {
    return activeCard.value?.rarity || 'R'
  }
  return peakRarity.value
})

const summaryTierText = computed(() => {
  const ssrCount = drawnCards.value.filter((c) => c.rarity === 'SSR').length
  const srCount = drawnCards.value.filter((c) => c.rarity === 'SR').length
  const parts = []
  if (ssrCount > 0) parts.push(`SSR ×${ssrCount}`)
  if (srCount > 0) parts.push(`SR ×${srCount}`)
  return parts.join(' · ')
})

const currentCardNote = computed({
  get() {
    const c = activeCard.value
    if (!c) return ''
    return notesById.value[c.id] ?? (c.defaultNote || c.tagline || '')
  },
  set(val) {
    const c = activeCard.value
    if (!c) return
    notesById.value = { ...notesById.value, [c.id]: val }
  }
})

// Climax visual FX state
const isShaking = ref(false)
const flashActive = ref(false)
const flashStyle = ref({})
const climaxBanner = ref(null)
const canTapSkip = ref(false)
let shakeTimer = null
let flashTimer = null
let climaxTimer = null
let tapSkipTimer = null
let packCardsCommitted = false

function commitPackCardsDeferred() {
  if (packCardsCommitted) return
  packCardsCommitted = true
  const cardsSnapshot = [...drawnCards.value]
  // Defer unlocking footprints until after emergence climax settles -> 0ms main-thread spike on tear rupture!
  setTimeout(() => {
    cardsSnapshot.forEach((card) => emit('card-drawn', card))
  }, 180)
}

function sealNextFiveCards() {
  const prevIds = drawnCards.value.map((c) => c.id)
  const nextFive = pickFiveFromPack(activePack, prevIds)
  drawnCards.value = nextFive
  seedNotesForPack(nextFive)
  activeStyle.value = 'watercolor'
  activeCardIndex.value = 0
  maxRevealedIndex.value = 0
  cardFlipped.value = false
  packCardsCommitted = false
}

function handleTearComplete() {
  canTapSkip.value = false
  clearTimeout(tapSkipTimer)
  tapSkipTimer = setTimeout(() => {
    if (phase.value === 'emerging') canTapSkip.value = true
  }, 480)
  activeCardIndex.value = 0
  maxRevealedIndex.value = 0
  phase.value = 'emerging'
  fxEngine?.setAmbientMode('emerging', peakRarity.value)
}

function handleTearSlash(rarity) {
  fxEngine?.spawnTearSlash(rarity, window.innerHeight * 0.30)
}

function handleChargeStart(rarity) {
  fxEngine?.spawnSingularityVortex(rarity, rarity === 'SSR' ? 48 : rarity === 'SR' ? 38 : 26)
  fxEngine?.spawnRadialBeams(rarity, window.innerHeight * 0.38)
}

function handleChargePulse(rarity) {
  // Upgrade vortex comets smoothly without stacking duplicate fullscreen god-ray sets!
  fxEngine?.spawnSingularityVortex(rarity, rarity === 'SSR' ? 34 : 26)
  if (rarity === 'SSR') {
    fxEngine?.spawnRadialBeams('SSR', window.innerHeight * 0.38)
  }
}

function handleRarityUpgrade(rarity) {
  // Classic Genshin / Star-Rail Gold Upgrade Flash (replaces beams smoothly in-place!)
  fxEngine?.spawnTearSlash(rarity, window.innerHeight * 0.42)
  triggerRarityFlashAndShake(rarity, window.innerHeight * 0.38, false)
}

function handleCardSwiped({ dir, rarity }) {
  fxEngine?.spawnSwipeTrail(dir, rarity)
}

function triggerRarityFlashAndShake(rarity, burstY = window.innerHeight * 0.44, showBanner = true) {
  const cx = window.innerWidth / 2
  fxEngine?.spawnBurst(rarity, cx, burstY, rarity === 'SSR' ? 1.25 : 0.96)

  const bg =
    rarity === 'SSR'
      ? 'radial-gradient(circle, rgba(254, 240, 138, 0.90) 0%, rgba(217, 119, 87, 0.40) 52%, transparent 100%)'
      : rarity === 'SR'
        ? 'radial-gradient(circle, rgba(147, 197, 253, 0.68) 0%, rgba(167, 139, 250, 0.28) 54%, transparent 100%)'
        : 'radial-gradient(circle, rgba(241, 245, 249, 0.34) 0%, transparent 72%)'
  flashStyle.value = { background: bg }
  flashActive.value = false
  requestAnimationFrame(() => {
    flashActive.value = true
  })
  clearTimeout(flashTimer)
  flashTimer = setTimeout(() => {
    flashActive.value = false
  }, 860)

  // Skip root DOM .animate-shake rotation on SSR (Three.js GPU camera shake handles impact smoothly without tearing down fullscreen backdrop-filter layers!)
  clearTimeout(shakeTimer)
  isShaking.value = false

  if (showBanner && (rarity === 'SSR' || rarity === 'SR')) {
    climaxBanner.value = {
      rarity,
      text: rarity === 'SSR' ? '✧ 传世鎏金 · SSR ✧' : '✦ 银辉镭射 · SR ✦'
    }
    clearTimeout(climaxTimer)
    climaxTimer = setTimeout(() => {
      climaxBanner.value = null
    }, 1150)
  }
}

function handleBurstClimax(rarity) {
  // Opening burst centered at open pouch mouth (y = 34%); only show rarity banner if card #1 itself is SR/SSR
  const firstIsHit = drawnCards.value[0]?.rarity === 'SSR' || drawnCards.value[0]?.rarity === 'SR'
  triggerRarityFlashAndShake(rarity, window.innerHeight * 0.34, firstIsHit)
}

function handleConfettiBlizzard(rarity) {
  fxEngine?.spawnConfettiBlizzard(rarity, rarity === 'SSR' ? 68 : 42)
}

function handleSkipEmergence() {
  if (phase.value !== 'emerging') return
  canTapSkip.value = false
  clearTimeout(tapSkipTimer)
  stage3dRef.value?.skipEmergence()
  fxEngine?.clear()
  isShaking.value = false
  flashActive.value = false
  climaxBanner.value = null
  clearTimeout(shakeTimer)
  clearTimeout(flashTimer)
  clearTimeout(climaxTimer)
  phase.value = 'stack'
  commitPackCardsDeferred()
}

function handleEmergeDone() {
  canTapSkip.value = false
  clearTimeout(tapSkipTimer)
  phase.value = 'stack'
  maxRevealedIndex.value = 0
  fxEngine?.setAmbientMode('stack', drawnCards.value[0]?.rarity || 'R')
  commitPackCardsDeferred()
}

function celebrateUncoveredCard(card) {
  if (!card) return
  const r = card.rarity || 'R'
  fxEngine?.setAmbientMode('stack', r)
  ambientAudio.playCardSlide(r)
  if (r === 'SSR') {
    triggerRarityFlashAndShake('SSR', window.innerHeight * 0.48, true)
    fxEngine?.spawnConfettiBlizzard('SSR', 64)
  } else if (r === 'SR') {
    triggerRarityFlashAndShake('SR', window.innerHeight * 0.48, true)
    fxEngine?.spawnConfettiBlizzard('SR', 42)
  } else {
    fxEngine?.spawnBurst('R', window.innerWidth / 2, window.innerHeight * 0.48, 0.55)
  }
}

function handleAdvanceCard() {
  if (phase.value !== 'stack') return
  cardFlipped.value = false
  if (activeCardIndex.value < drawnCards.value.length - 1) {
    activeCardIndex.value += 1
    maxRevealedIndex.value = Math.max(maxRevealedIndex.value, activeCardIndex.value)
    celebrateUncoveredCard(drawnCards.value[activeCardIndex.value])
  } else {
    openSummarySpread()
  }
}

function triggerNextCard() {
  if (phase.value !== 'stack') return
  cardFlipped.value = false
  stage3dRef.value?.advanceNextCard(1)
}

function jumpToStackIndex(idx) {
  if (phase.value !== 'stack' || idx > maxRevealedIndex.value || idx === activeCardIndex.value) return
  cardFlipped.value = false
  activeCardIndex.value = idx
  ambientAudio.playCardSlide('R')
}

function openSummarySpread() {
  cardFlipped.value = false
  maxRevealedIndex.value = drawnCards.value.length - 1
  phase.value = 'summary'
  fxEngine?.setAmbientMode('summary', peakRarity.value)
  ambientAudio.playCardSlide(peakRarity.value)
  fxEngine?.spawnGalleryFinale(peakRarity.value)
}

function inspectSummaryCard(idx) {
  activeCardIndex.value = idx
  cardFlipped.value = false
  phase.value = 'inspect'
  ambientAudio.playCardFlip(drawnCards.value[idx]?.rarity || 'R')
}

function returnToSummary() {
  cardFlipped.value = false
  phase.value = 'summary'
}

function handleCardFlipUpdate(val) {
  cardFlipped.value = val
}

function handlePackEntrance() {
  fxEngine?.spawnBurst('SR', window.innerWidth / 2, window.innerHeight * 0.50, 0.42)
}

function handlePackFlipChange(isBack) {
  packShowingBack.value = Boolean(isBack)
}

function togglePackBackView() {
  stage3dRef.value?.togglePackBack()
}

function triggerQuickRip() {
  stage3dRef.value?.openPackQuick()
}

function toggleFlip() {
  const rarity = activeCard.value?.rarity || 'R'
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
  fxEngine?.setAmbientMode('pack', 'SR')
  sealNextFiveCards()
  phase.value = 'pack'
}

function flyToPlace(place) {
  if (!place) return
  const note = notesById.value[place.id] || place.defaultNote || place.tagline || ''
  if (phase.value === 'inspect' && stage3dRef.value) {
    stage3dRef.value.playFlyOutTransition(() => {
      emit('fly-to-place', { place, style: activeStyle.value, note })
    })
  } else {
    emit('fly-to-place', { place, style: activeStyle.value, note })
  }
}

function onKeyDown(e) {
  const tag = e.target?.tagName
  if (tag === 'INPUT' || tag === 'TEXTAREA') return
  if (e.code === 'Space' || e.code === 'Enter') {
    if (phase.value === 'pack') {
      e.preventDefault()
      stage3dRef.value?.openPackQuick()
    } else if (phase.value === 'emerging' && canTapSkip.value) {
      e.preventDefault()
      handleSkipEmergence()
    } else if (phase.value === 'stack' && !cardFlipped.value) {
      e.preventDefault()
      triggerNextCard()
    }
  } else if (e.code === 'ArrowRight' && phase.value === 'stack' && !cardFlipped.value) {
    e.preventDefault()
    triggerNextCard()
  } else if ((e.key === 'f' || e.key === 'F') && (phase.value === 'stack' || phase.value === 'inspect')) {
    e.preventDefault()
    toggleFlip()
  } else if (e.code === 'Escape' && phase.value === 'inspect') {
    e.preventDefault()
    returnToSummary()
  }
}

onMounted(() => {
  if (fxCanvasRef.value) {
    fxEngine = createPackFxEngine(fxCanvasRef.value, backFxCanvasRef.value)
  }
  window.addEventListener('keydown', onKeyDown)
})

onUnmounted(() => {
  window.removeEventListener('keydown', onKeyDown)
  clearTimeout(shakeTimer)
  clearTimeout(flashTimer)
  clearTimeout(climaxTimer)
  clearTimeout(tapSkipTimer)
  fxEngine?.destroy()
})
</script>

<style scoped>
.gacha-overlay {
  --text-primary: #181715;
  --text-secondary: #524e47;
  --text-muted: #7d786f;
  --glass-bg: rgba(255, 255, 255, 0.86);
  --glass-border: rgba(24, 20, 14, 0.09);
  --shadow-pill: 0 2px 6px rgba(24, 20, 14, 0.06), 0 10px 24px -10px rgba(24, 20, 14, 0.18);
  position: fixed;
  inset: 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  padding: 18px 24px 22px;
  pointer-events: none;
  color: #181715;
}

.gacha-backdrop {
  position: absolute;
  inset: 0;
  background: radial-gradient(
    120% 90% at 50% 38%,
    #f7f4ee 0%,
    #ebe7df 58%,
    #dad5ca 100%
  );
  pointer-events: none;
  z-index: 0;
}

.gacha-backdrop.aura-SSR {
  background: radial-gradient(
    115% 88% at 50% 42%,
    #fbf6e4 0%,
    #efe9da 54%,
    #dcd5c6 100%
  );
}

.gacha-backdrop.aura-SR {
  background: radial-gradient(
    115% 88% at 50% 42%,
    #f4f6fa 0%,
    #ece8e0 54%,
    #dbd6cb 100%
  );
}

.gacha-backdrop.aura-R {
  background: radial-gradient(
    120% 90% at 50% 38%,
    #f7f4ee 0%,
    #ebe7df 58%,
    #dad5ca 100%
  );
}

/* Theatrical AAA Gallery Spotlight Dim during brief 2-4s opening climax so golden god-rays, comets & flares BLAZE! */
.gacha-backdrop.is-emerging.aura-SSR {
  background: radial-gradient(
    86% 74% at 50% 42%,
    #fff4cc 0%,
    #d4b47c 36%,
    #4c3718 76%,
    #1e1408 100%
  );
}

.gacha-backdrop.is-emerging.aura-SR {
  background: radial-gradient(
    86% 74% at 50% 42%,
    #e8f3ff 0%,
    #9eb5e6 38%,
    #2e3c72 78%,
    #141b3c 100%
  );
}

.gacha-backdrop.is-emerging.aura-R {
  background: radial-gradient(
    90% 78% at 50% 42%,
    #fffaf0 0%,
    #e5dac6 52%,
    #b6a68c 100%
  );
}

[data-theme='night'] .gacha-backdrop {
  background: radial-gradient(
    120% 90% at 50% 38%,
    #f5f2eb 0%,
    #eae5dc 58%,
    #d9d3c8 100%
  );
}

.stage3d-fullscreen {
  position: absolute;
  inset: 0;
  z-index: 2;
  pointer-events: auto;
}

.stage3d-fullscreen.stage-hidden-pointer {
  pointer-events: none;
}

/* ========================================================================= */
/* MUSEUM 5-CARD GALLERY SPREAD (All 5 drawn cards displayed cleanly!)      */
/* ========================================================================= */
.summary-gallery-layer {
  position: absolute;
  inset: 0;
  z-index: 4;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 86px 28px 104px;
  pointer-events: auto;
}

.summary-spread-row {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: clamp(12px, 1.8vw, 24px);
  width: 100%;
  max-width: 1200px;
}

.summary-card-slot {
  position: relative;
  width: clamp(138px, 16.5vw, 206px);
  flex-shrink: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  animation: cardDealIn 0.56s cubic-bezier(0.22, 1, 0.36, 1) backwards;
  animation-delay: var(--delay, 0ms);
  transition: transform 0.32s cubic-bezier(0.22, 1, 0.36, 1);
}

.slot-pos-0 { transform: translateY(10px) rotate(-2.2deg); }
.slot-pos-1 { transform: translateY(3px) rotate(-1deg); }
.slot-pos-2 { transform: translateY(0px) rotate(0deg); }
.slot-pos-3 { transform: translateY(3px) rotate(1deg); }
.slot-pos-4 { transform: translateY(10px) rotate(2.2deg); }

.summary-card-slot:hover {
  transform: translateY(-14px) scale(1.06) rotate(0deg);
  z-index: 12;
}

.slot-tier-halo {
  position: absolute;
  inset: -26px -22px;
  border-radius: 34px;
  pointer-events: none;
  z-index: -1;
}

/* Pure feathered radial gradients (ZERO GPU filter:blur repaints -> 60fps silky!) */
.slot-tier-SSR .slot-tier-halo {
  background: radial-gradient(ellipse at 50% 50%, rgba(245, 184, 46, 0.52) 0%, rgba(232, 160, 28, 0.22) 48%, rgba(245, 184, 50, 0) 76%);
  animation: haloPulse 2.8s ease-in-out infinite;
}

.slot-tier-SR .slot-tier-halo {
  background: radial-gradient(ellipse at 50% 50%, rgba(132, 188, 250, 0.56) 0%, rgba(164, 208, 255, 0.24) 48%, rgba(140, 192, 248, 0) 76%);
  animation: haloPulse 3.0s ease-in-out infinite;
}

@keyframes haloPulse {
  0%, 100% { transform: scale(0.96); opacity: 0.82; }
  50% { transform: scale(1.06); opacity: 1; }
}

.slot-caption {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 11.5px;
  color: var(--text-secondary);
  letter-spacing: 0.04em;
}

.slot-index {
  font-family: var(--font-mono);
  font-size: 10px;
  font-weight: 700;
  color: var(--text-muted);
}

.slot-country {
  font-family: var(--font-display);
  font-weight: 500;
}

.summary-hint {
  margin: 24px 0 0;
  font-family: var(--font-en-display);
  font-size: 10.5px;
  font-weight: 500;
  color: var(--text-muted);
  letter-spacing: 0.22em;
}

@keyframes cardDealIn {
  0% {
    opacity: 0;
    transform: translateY(36px) scale(0.86);
  }
  100% {
    opacity: 1;
  }
}

@media (max-width: 880px) {
  .summary-spread-row {
    flex-wrap: wrap;
    max-width: 560px;
    gap: 14px;
  }
  .summary-card-slot {
    width: clamp(118px, 28vw, 154px);
    transform: none !important;
  }
  .summary-card-slot:hover {
    transform: translateY(-8px) scale(1.04) !important;
  }
}

.summary-fade-enter-active {
  transition: opacity 0.36s ease;
}
.summary-fade-leave-active {
  transition: opacity 0.22s ease;
}
.summary-fade-enter-from,
.summary-fade-leave-to {
  opacity: 0;
}

/* 5-Card Stack Progress Pips */
.deck-pips-track {
  position: absolute;
  top: 70px;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 9px;
  z-index: 15;
  pointer-events: auto;
}

.deck-pip {
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid rgba(28, 24, 18, 0.14);
  background: rgba(255, 255, 255, 0.88);
  color: rgba(28, 24, 18, 0.45);
  font-family: var(--font-mono);
  font-size: 11px;
  font-weight: 700;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), background 0.25s ease, box-shadow 0.25s ease;
}

.deck-pip:disabled {
  cursor: default;
  opacity: 0.56;
}

.deck-pip.pip-R {
  background: linear-gradient(135deg, #e9c29e 0%, #b57242 100%);
  color: #2b1506;
  border-color: rgba(246, 218, 190, 0.85);
}

.deck-pip.pip-SR {
  background: linear-gradient(135deg, #eef7ff 0%, #98c3f2 100%);
  color: #102642;
  border-color: rgba(232, 246, 255, 0.92);
  box-shadow: 0 2px 11px rgba(102, 162, 232, 0.42);
}

.deck-pip.pip-SSR {
  background: linear-gradient(135deg, #fbe296 0%, #d4982a 100%);
  color: #241602;
  border-color: rgba(255, 244, 200, 0.9);
  box-shadow: 0 2px 12px rgba(232, 174, 48, 0.55);
}

.deck-pip.pip-active {
  transform: scale(1.2);
  box-shadow: 0 4px 14px rgba(24, 20, 14, 0.22);
}

.deck-pip.pip-seen {
  opacity: 0.78;
}

.fx-back-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  pointer-events: none;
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
  0% { opacity: 0; }
  20% { opacity: 0.92; }
  100% { opacity: 0; }
}

.flash-burst {
  animation: flashBurst 0.85s cubic-bezier(0.16, 1, 0.3, 1) forwards;
}

@keyframes screenShake {
  0%, 100% { transform: translate3d(0, 0, 0); }
  15% { transform: translate3d(-7px, 5px, 0) rotate(-0.35deg); }
  30% { transform: translate3d(7px, -6px, 0) rotate(0.35deg); }
  45% { transform: translate3d(-5px, -4px, 0) rotate(-0.25deg); }
  60% { transform: translate3d(5px, 5px, 0) rotate(0.25deg); }
  75% { transform: translate3d(-3px, 2px, 0); }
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
  white-space: nowrap;
}

.sig-SSR {
  background: linear-gradient(135deg, rgba(254, 240, 138, 0.92) 0%, rgba(217, 152, 56, 0.92) 100%);
  color: #1c1203;
  border: 1px solid rgba(255, 250, 224, 0.85);
  box-shadow: 0 8px 32px rgba(251, 191, 36, 0.55);
}

.sig-SR {
  background: linear-gradient(135deg, rgba(238, 247, 255, 0.95) 0%, rgba(148, 194, 244, 0.94) 100%);
  color: #10243d;
  border: 1px solid rgba(242, 250, 255, 0.92);
  box-shadow: 0 8px 28px rgba(104, 164, 236, 0.46);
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
  height: 36px;
  padding: 0 15px;
  border-radius: 999px;
}

.brand-star-svg {
  width: 13px;
  height: 13px;
  color: #b88a3e;
  flex-shrink: 0;
}

.header-right-actions {
  justify-self: end;
  display: inline-flex;
  align-items: center;
  gap: 8px;
  pointer-events: auto;
}

.brand-title {
  font-family: var(--font-rounded);
  font-weight: 800;
  font-size: 15px;
  letter-spacing: 0.06em;
  line-height: 1;
  color: #24201b;
}

.header-center-title {
  justify-self: center;
  display: inline-flex;
  align-items: center;
  gap: 10px;
  pointer-events: none;
  white-space: nowrap;
}

.header-rarity-chip {
  font-family: var(--font-rounded);
  font-size: 12.5px;
  font-weight: 800;
  letter-spacing: 0.06em;
  padding: 5px 13px;
  border-radius: 999px;
  border: 1px solid transparent;
  line-height: 1;
}

.chip-SSR {
  background: linear-gradient(135deg, #f8df94 0%, #cc9326 100%);
  color: #1c1304;
  border-color: rgba(255, 245, 214, 0.82);
  box-shadow: 0 2px 12px rgba(226, 178, 82, 0.45);
}

.chip-SR {
  background: linear-gradient(135deg, #eef7ff 0%, #99c4f2 100%);
  color: #10243e;
  border-color: rgba(236, 248, 255, 0.92);
  box-shadow: 0 2px 11px rgba(102, 162, 232, 0.42);
}

.chip-R {
  background: linear-gradient(135deg, #ecc9a8 0%, #bd7a49 100%);
  color: #291406;
  border-color: rgba(246, 222, 198, 0.8);
  box-shadow: 0 2px 8px rgba(176, 110, 62, 0.28);
}

.editorial-title {
  font-family: var(--font-rounded);
  font-size: 20px;
  font-weight: 800;
  letter-spacing: 0.06em;
  color: var(--text-primary);
}

.editorial-sep {
  color: #b49a6c;
  font-size: 14px;
}

.editorial-region-en {
  font-family: var(--font-en-serif);
  font-style: italic;
  font-size: 16.5px;
  font-weight: 600;
  letter-spacing: 0.04em;
  color: var(--text-secondary);
}

.pack-action-dock {
  animation: packDockRise 0.56s cubic-bezier(0.22, 1, 0.36, 1) 0.36s both;
}

@keyframes packDockRise {
  from {
    opacity: 0;
    transform: translateY(16px) scale(0.96);
  }
  to {
    opacity: 1;
    transform: translateY(0) scale(1);
  }
}

@media (max-width: 780px) {
  .editorial-sep,
  .editorial-region-en {
    display: none;
  }
  .editorial-title {
    font-size: 16.5px;
    letter-spacing: 0.08em;
  }
}

.tap-skip-capture {
  position: absolute;
  inset: 0;
  z-index: 5;
  pointer-events: auto;
  cursor: pointer;
}

.gacha-bottom-dock {
  position: relative;
  z-index: 10;
  display: flex;
  flex-direction: column;
  align-items: center;
  min-height: 58px;
  pointer-events: none;
}

.revealed-dock {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  pointer-events: auto;
}

.next-hero-btn {
  min-width: 156px;
}

.fly-btn {
  max-width: min(400px, 64vw);
}

.fly-btn > span {
  display: block;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.note-edit-pill {
  display: inline-flex;
  align-items: center;
  gap: 10px;
  height: 40px;
  padding: 0 18px;
  border-radius: 999px;
  width: min(440px, 86vw);
  background: linear-gradient(180deg, rgba(255, 254, 251, 0.94) 0%, rgba(248, 244, 236, 0.88) 100%);
  border: 1px solid rgba(36, 30, 20, 0.11);
  box-shadow:
    inset 0 1px 0 rgba(255, 255, 255, 0.96),
    0 10px 26px -12px rgba(24, 20, 14, 0.22);
}

.note-edit-label {
  font-size: 11.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: #9e7532;
  flex-shrink: 0;
}

.note-edit-input {
  flex: 1;
  border: none;
  background: transparent;
  outline: none;
  font-family: var(--font-serif-note);
  font-size: 13.5px;
  color: var(--text-primary);
}

.fade-fast-enter-active,
.fade-fast-leave-active {
  transition: opacity 0.24s ease;
}
.fade-fast-enter-from,
.fade-fast-leave-to {
  opacity: 0;
}

.fade-up-enter-active,
.fade-up-leave-active {
  transition: opacity 0.24s ease, transform 0.28s cubic-bezier(0.22, 1, 0.36, 1);
}
.fade-up-enter-from,
.fade-up-leave-to {
  opacity: 0;
  transform: translateY(10px);
}
</style>

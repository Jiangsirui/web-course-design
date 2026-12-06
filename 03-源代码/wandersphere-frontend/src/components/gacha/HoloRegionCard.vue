<template>
  <div
    ref="sceneRef"
    class="holo-card-scene"
    :class="[`holo-rarity-${place.rarity || 'SR'}`, `hrc-tier-${place.rarity || 'SR'}`, compact ? 'is-compact' : 'is-full', { 'is-grabbing': isDraggingTilt }]"
    :style="holoVars"
    @pointermove="onPointerMove"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @pointerleave="onPointerLeave"
  >
    <div class="holo-card-tilt" :class="{ 'no-tilt': isFlipped }">
      <div class="holo-card-flipper" :class="{ 'is-flipped': isFlipped }">
        <!-- FRONT FACE: Pure Full-Bleed Sculpted Filigree + Physical Paper / Live Dynamic Foil -->
        <div
          class="holo-face holo-face-front"
          :class="{ 'face-inactive': isFlipped }"
          @click.stop="handleFrontClick"
        >
          <CollectorCardFront
            :place="place"
            :artwork="currentArtwork"
            :style-key="activeStyle"
            :compact="compact"
            :rx="phys.rx"
            :ry="phys.ry"
            :px="phys.px"
            :py="phys.py"
            :hyp="phys.hyp"
            :paused="isFlipped"
            :freeze-foil="compact && !isInteractive && place.rarity !== 'SSR'"
          />
        </div>

        <!-- BACK FACE: Spacious Museum-Grade Chinese Collector Back (ZERO small clutter!) -->
        <div
          class="holo-face holo-face-back"
          :class="{ 'face-inactive': !isFlipped }"
          @click.stop="handleBackClick"
        >
          <div class="postcard-back" :class="`back-tier-${place.rarity || 'R'}`">
            <div class="pc-inner-line"></div>
            <div class="postcard-top">
              <span class="pc-logo">漫游星球</span>
              <div class="stamp-frame">
                <img :src="currentArtwork" :alt="place.name" />
              </div>
            </div>

            <div class="postcard-body">
              <div class="pc-destination">{{ place.name }}</div>
              <div class="pc-divider"><span></span><i>◆</i><span></span></div>
              <div class="pc-sub">{{ place.country }} · {{ place.region || place.continent }}</div>
            </div>

            <div class="postcard-footer">
              <span class="pc-tier-label" :class="`tier-${place.rarity || 'R'}`">
                {{
                  place.rarity === 'SSR'
                    ? '✧ 传世鎏金 · SSR ✧'
                    : place.rarity === 'SR'
                      ? '✦ 银辉珍藏 · SR ✦'
                      : '◇ 古铜典藏 · R ◇'
                }}
              </span>
              <span class="pc-serial">NO. {{ String(place.cardNo || 1).padStart(3, '0') }} / {{ place.totalCards || 100 }}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { SpringGroup } from '../../utils/springPhysics'
import { ambientAudio } from '../../utils/ambientAudio'
import CollectorCardFront from './CollectorCardFront.vue'

const props = defineProps({
  place: { type: Object, required: true },
  activeStyle: { type: String, default: 'watercolor' },
  note: { type: String, default: '' },
  editable: { type: Boolean, default: false },
  compact: { type: Boolean, default: false },
  flipped: { type: Boolean, default: undefined }
})

const emit = defineEmits(['update:note', 'update:flipped', 'card-click'])

const sceneRef = ref(null)
const internalFlipped = ref(false)
const isDraggingTilt = ref(false)
const isInteractive = ref(false)
let isHovering = false
let ambientRaf = null

const isFlipped = computed(() => (props.flipped !== undefined ? props.flipped : internalFlipped.value))
const currentArtwork = computed(() => {
  const arts = props.place.artworks || {}
  return arts.watercolor || arts.diorama || arts.film || '/artworks/guilin_watercolor.webp'
})

// Distinct gallery harmonic phase per card so all 5 cards rock & sway organically in 3D!
const seedPhase = ((Number(props.place?.cardNo) || 1) * 1.63) % (Math.PI * 2)
const initRx = Math.sin(seedPhase + 0.6) * 4.5
const initRy = Math.cos(seedPhase) * 7.2
const initPx = 50 + initRy * 3.8
const initPy = 46 - initRx * 3.8

// Spring physics for tactile weighted 3D sway, hover tilt & holo specular sweep
const phys = ref({ rx: initRx, ry: initRy, fy: 0, px: initPx, py: initPy, hyp: 0.48 })
const springs = new SpringGroup({
  rx: { initial: initRx, stiffness: 135, damping: 16, mass: 1.1 },
  ry: { initial: initRy, stiffness: 135, damping: 16, mass: 1.1 },
  fy: { initial: 0, stiffness: 110, damping: 15, mass: 1.0 },
  px: { initial: initPx, stiffness: 125, damping: 16, mass: 1.0 },
  py: { initial: initPy, stiffness: 125, damping: 16, mass: 1.0 },
  hyp: { initial: 0.48, stiffness: 125, damping: 18, mass: 1.0 }
})

springs.onUpdate((val) => {
  phys.value = val
})

let lastIdleTick = 0
function runGalleryShimmer(now) {
  if (!isHovering && !isDraggingTilt.value && !isFlipped.value) {
    // 45ms gentle 3D sway target tick (smooth spring interpolates CSS 3D transform while cutting JS/Vue overhead!)
    if (now - lastIdleTick > (props.compact ? 48 : 30)) {
      lastIdleTick = now
      const t = now * 0.001 + seedPhase
      const isHigh = props.place?.rarity === 'SSR' || props.place?.rarity === 'SR'
      // Gentle physical 3D sway + subtle weightless museum float on all 5 gallery cards!
      const swayRx = Math.sin(t * 0.88 + 0.6) * (isHigh ? 5.6 : 4.2)
      const swayRy = Math.cos(t * 0.68) * (isHigh ? 8.8 : 6.6)
      const floatY = Math.sin(t * 1.04) * (isHigh ? 4.8 : 3.4)
      springs.setTargets({
        rx: swayRx,
        ry: swayRy,
        fy: floatY,
        px: Math.max(12, Math.min(88, 50 + swayRy * 3.9)),
        py: Math.max(16, Math.min(82, 46 - swayRx * 4.0)),
        hyp: isHigh ? 0.62 + 0.20 * Math.sin(t * 0.92) : 0.36 + 0.14 * Math.sin(t * 0.8)
      })
    }
  }
  ambientRaf = requestAnimationFrame(runGalleryShimmer)
}

onMounted(() => {
  ambientRaf = requestAnimationFrame(runGalleryShimmer)
})

const holoVars = computed(() => {
  const { rx, ry, fy, px, py, hyp } = phys.value
  const sx = -ry * 1.25
  const sy = 18 + rx * 1.15
  return {
    '--px': px.toFixed(2),
    '--py': py.toFixed(2),
    '--mx': `${px.toFixed(2)}%`,
    '--my': `${py.toFixed(2)}%`,
    '--rx': `${rx.toFixed(2)}deg`,
    '--ry': `${ry.toFixed(2)}deg`,
    '--fy': `${(fy || 0).toFixed(2)}px`,
    '--hyp': Math.max(0, Math.min(1, hyp)).toFixed(3),
    '--sx': `${sx.toFixed(1)}px`,
    '--sy': `${sy.toFixed(1)}px`
  }
})

function updateTiltFromPointer(e, boost = 1) {
  const el = sceneRef.value
  if (!el || isFlipped.value) return
  const rect = el.getBoundingClientRect()
  const px = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width))
  const py = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height))
  const maxTilt = (props.compact ? 12 : 16) * boost
  const dx = px - 0.5
  const dy = py - 0.5
  springs.setTargets({
    px: px * 100,
    py: py * 100,
    rx: -dy * maxTilt * 2,
    ry: dx * maxTilt * 2,
    fy: 0,
    hyp: Math.min(1, Math.hypot(dx * 2, dy * 2))
  })
}

function onPointerMove(e) {
  isHovering = true
  isInteractive.value = true
  updateTiltFromPointer(e, isDraggingTilt.value ? 1.3 : 1)
}

function onPointerDown(e) {
  if (isFlipped.value || e.target.closest('button, textarea')) return
  isHovering = true
  isInteractive.value = true
  isDraggingTilt.value = true
  updateTiltFromPointer(e, 1.3)
}

function onPointerUp() {
  if (!isDraggingTilt.value) return
  isDraggingTilt.value = false
  springs.impulse({ rx: -10, ry: 10 })
}

function onPointerLeave() {
  isHovering = false
  isInteractive.value = false
  isDraggingTilt.value = false
}

function handleFrontClick() {
  if (props.compact) {
    emit('card-click')
  } else {
    toggleFlip()
  }
}

function handleBackClick(e) {
  if (e.target.closest('textarea, input, button')) return
  toggleFlip()
}

function toggleFlip() {
  ambientAudio.playCardFlip(props.place.rarity || 'SR')
  const next = !isFlipped.value
  if (props.flipped === undefined) {
    internalFlipped.value = next
  }
  emit('update:flipped', next)
  springs.setTargets({ rx: 0, ry: 0, fy: 0, hyp: 0 })
}

onUnmounted(() => {
  if (ambientRaf) cancelAnimationFrame(ambientRaf)
  springs.destroy()
})
</script>

<style scoped>
.holo-card-scene.is-full {
  width: 318px;
  height: 445px;
  cursor: grab;
}

.holo-card-scene.is-compact {
  width: 100%;
  aspect-ratio: 5 / 7;
  cursor: pointer;
}

.holo-card-scene.is-grabbing {
  cursor: grabbing;
}

.holo-card-tilt.no-tilt {
  transform: translateY(0px) rotateX(0deg) rotateY(0deg) !important;
}

.face-inactive {
  pointer-events: none;
}

/* Full-Bleed Metallic Slab Backing */
.holo-face-front {
  background: #141724;
}

/* Back Face: Tiered Museum Archival Card Back (ZERO small clutter!) */
.postcard-back {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 18px 18px 16px;
  background: linear-gradient(180deg, #fcf9f2 0%, #f3ece0 100%);
  color: #1c1a17;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
}

.postcard-back.back-tier-SR {
  background: linear-gradient(168deg, #f7fbff 0%, #ecf3fc 52%, #dce8f8 100%);
  color: #13223b;
}

.postcard-back.back-tier-SSR {
  background: linear-gradient(168deg, #fefcf3 0%, #f7eed6 56%, #efe0be 100%);
  color: #1d160c;
}

.pc-inner-line {
  position: absolute;
  inset: 8px;
  border-radius: 10px;
  border: 1px solid rgba(154, 122, 66, 0.30);
  pointer-events: none;
}

.back-tier-SR .pc-inner-line {
  border-color: rgba(46, 94, 168, 0.40);
  box-shadow: inset 0 0 0 3px rgba(255, 255, 255, 0.55), inset 0 0 0 4px rgba(64, 114, 194, 0.18);
}

.back-tier-SSR .pc-inner-line {
  border-color: rgba(176, 128, 36, 0.44);
  box-shadow: inset 0 0 0 3px rgba(255, 252, 238, 0.52), inset 0 0 0 4px rgba(196, 146, 44, 0.20);
}

.back-tier-SR .pc-logo,
.back-tier-SR .pc-destination {
  color: #14223a;
}

.back-tier-SR .pc-divider {
  color: rgba(42, 92, 168, 0.72);
}

.back-tier-SR .pc-divider span {
  background: linear-gradient(90deg, transparent, rgba(46, 96, 174, 0.48), transparent);
}

.back-tier-SR .pc-sub {
  color: #3e5678;
}

.back-tier-SR .stamp-frame {
  border-color: rgba(54, 98, 168, 0.42);
}

.postcard-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 8px;
}

.pc-logo {
  font-family: var(--font-display);
  font-size: 15px;
  font-weight: 400;
  letter-spacing: 0.16em;
  color: #241f18;
}

.stamp-frame {
  width: 44px;
  height: 54px;
  padding: 2.5px;
  background: #ffffff;
  border: 1px dashed rgba(118, 92, 54, 0.36);
  border-radius: 3px;
}

.stamp-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.postcard-body {
  text-align: center;
  padding: 0 6px;
}

.pc-destination {
  font-family: var(--font-display);
  font-size: 20px;
  font-weight: 400;
  letter-spacing: 0.12em;
  color: #181612;
  line-height: 1.28;
}

.pc-divider {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  margin: 10px 0 9px;
  color: rgba(154, 118, 56, 0.65);
  font-size: 8px;
}

.pc-divider span {
  width: 32px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(154, 118, 56, 0.42), transparent);
}

.pc-sub {
  font-family: var(--font-display);
  font-size: 13px;
  letter-spacing: 0.10em;
  color: #5b5346;
}

.postcard-footer {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.pc-tier-label {
  font-family: var(--font-display);
  font-size: 12.5px;
  letter-spacing: 0.14em;
}

.tier-SSR { color: #a66f14; }
.tier-SR { color: #2d5894; }
.tier-R { color: #8c5228; }

.pc-serial {
  font-family: var(--font-en-display);
  font-size: 10.5px;
  font-weight: 600;
  letter-spacing: 0.16em;
  color: #7c7568;
}
</style>

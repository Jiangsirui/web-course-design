<template>
  <div
    ref="sceneRef"
    class="holo-card-scene"
    :class="[`holo-rarity-${place.rarity || 'SR'}`, compact ? 'is-compact' : 'is-full', { 'is-grabbing': isDraggingTilt }]"
    :style="holoVars"
    @pointermove="onPointerMove"
    @pointerdown="onPointerDown"
    @pointerup="onPointerUp"
    @pointerleave="onPointerLeave"
  >
    <div class="holo-card-tilt" :class="{ 'no-tilt': isFlipped }">
      <div class="holo-card-flipper" :class="{ 'is-flipped': isFlipped }">
        <!-- FRONT FACE: Museum Satin Collector Edition -->
        <div
          class="holo-face holo-face-front"
          :class="[`holo-border-${place.rarity || 'SR'}`, { 'face-inactive': isFlipped }]"
        >
          <div class="card-stock-plate" :class="`stock-${place.rarity || 'SR'}`">
            <!-- Subtle Etched Foil Topographic Lines on Card Bezel -->
            <svg class="bezel-topo-etch" viewBox="0 0 320 452" fill="none" xmlns="http://www.w3.org/2000/svg">
              <g stroke="currentColor" stroke-opacity="0.1" stroke-width="0.8">
                <circle cx="290" cy="390" r="68" />
                <circle cx="290" cy="390" r="46" />
                <circle cx="290" cy="390" r="24" />
                <path d="M 0 345 Q 90 320, 175 348 T 320 330" />
                <path d="M 0 368 Q 95 344, 182 372 T 320 356" />
              </g>
            </svg>

            <!-- Header row -->
            <div class="card-top-row">
              <div class="rarity-badge" :class="`badge-${place.rarity || 'SR'}`">
                <span>✦</span>
                <span>{{ place.rarity || 'SR' }}</span>
              </div>
              <div class="region-continent">{{ place.continent }} · {{ place.country }}</div>
            </div>

            <!-- Recessed Crisp Artwork Frame (kept clear & un-washed-out!) -->
            <div class="artwork-bezel" @click.stop="emit('card-click')">
              <img :src="currentArtwork" :alt="place.name" class="artwork-img" loading="lazy" draggable="false" />
              <div class="artwork-subtle-gloss"></div>
              <div v-if="!compact" class="style-floating-pills" @click.stop>
                <button
                  v-for="s in artStyles"
                  :key="s.id"
                  class="style-mini-btn"
                  :class="{ active: activeStyle === s.id }"
                  @click="emit('change-style', s.id)"
                >
                  {{ s.shortLabel }}
                </button>
              </div>
            </div>

            <!-- Museum Label Typography -->
            <div class="card-meta-body">
              <div class="title-line">
                <div>
                  <h3 class="place-title">{{ place.name }}</h3>
                  <div class="place-en">{{ place.enName }}</div>
                </div>
                <div class="coord-chip">
                  {{ formatCoord(place.lat, 'N', 'S') }} · {{ formatCoord(place.lng, 'E', 'W') }}
                </div>
              </div>

              <p v-if="!compact" class="place-tagline">{{ place.tagline }}</p>

              <div class="card-bottom-row">
                <div class="tag-list">
                  <span v-for="tag in (place.tags || []).slice(0, compact ? 2 : 3)" :key="tag" class="mini-tag">
                    {{ tag }}
                  </span>
                </div>
                <button
                  v-if="!compact"
                  class="flip-trigger"
                  type="button"
                  @click.stop="toggleFlip"
                >
                  ↻ 翻看明信片背面
                </button>
              </div>
            </div>
          </div>

          <!-- Physically restrained layered foil optics (only glints on tilt!) -->
          <div class="holo-micrograin"></div>
          <div class="holo-shine"></div>
          <div class="holo-sparkle"></div>
          <div class="holo-glare"></div>
        </div>

        <!-- BACK FACE: Tactile Cotton-Stock Travel Postcard -->
        <div class="holo-face holo-face-back" :class="{ 'face-inactive': !isFlipped }">
          <div class="postcard-back">
            <div class="postcard-top">
              <div class="postcard-brand">
                <span class="pc-logo">WANDERSPHERE POST</span>
                <span class="pc-sub">数字风物纪念明信片</span>
              </div>
              <div class="stamp-area">
                <div class="postmark-circle">
                  <span>{{ formatCoord(place.lat, 'N', 'S') }}</span>
                  <span>{{ formatCoord(place.lng, 'E', 'W') }}</span>
                  <span class="pm-elev">{{ place.elevation ?? 120 }}m</span>
                </div>
                <div class="stamp-frame">
                  <img :src="currentArtwork" :alt="place.name" />
                </div>
              </div>
            </div>

            <div class="postcard-divider"></div>

            <div class="postcard-body">
              <div class="pc-destination">To: 正在看世界的你 · {{ place.name }}</div>
              <textarea
                v-if="editable && !compact"
                :value="noteValue"
                class="pc-note-input"
                rows="3"
                placeholder="写下一句此刻的旅行心情..."
                @input="emit('update:note', $event.target.value)"
                @click.stop
              ></textarea>
              <p v-else class="pc-note-text">“{{ noteValue || place.defaultNote || place.tagline }}”</p>
            </div>

            <div class="postcard-footer">
              <span>最佳造访：{{ place.bestMonths }}</span>
              <button class="flip-trigger back-btn" type="button" @click.stop="toggleFlip">
                ↺ 返回全息正面
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, onUnmounted, ref } from 'vue'
import { ART_STYLES } from '../../data/landmarks'
import { SpringGroup } from '../../utils/springPhysics'
import { ambientAudio } from '../../utils/ambientAudio'

const props = defineProps({
  place: { type: Object, required: true },
  activeStyle: { type: String, default: 'diorama' },
  note: { type: String, default: '' },
  editable: { type: Boolean, default: false },
  compact: { type: Boolean, default: false },
  flipped: { type: Boolean, default: undefined }
})

const emit = defineEmits(['change-style', 'update:note', 'update:flipped', 'card-click'])

const artStyles = ART_STYLES
const sceneRef = ref(null)
const internalFlipped = ref(false)
const isDraggingTilt = ref(false)

const isFlipped = computed(() => (props.flipped !== undefined ? props.flipped : internalFlipped.value))
const noteValue = computed(() => props.note || props.place.defaultNote || props.place.tagline)
const currentArtwork = computed(() => {
  const arts = props.place.artworks || {}
  return arts[props.activeStyle] || arts.watercolor || arts.diorama || '/artworks/guilin_watercolor.webp'
})

// Damped spring physics for weighted card-in-hand tilt & specular lag
const phys = ref({ rx: 0, ry: 0, mx: 50, my: 50, bgX: 50, bgY: 50, hyp: 0 })
const springs = new SpringGroup({
  rx: { initial: 0, stiffness: 165, damping: 17, mass: 1.15 },
  ry: { initial: 0, stiffness: 165, damping: 17, mass: 1.15 },
  mx: { initial: 50, stiffness: 120, damping: 16, mass: 1.0 },
  my: { initial: 50, stiffness: 120, damping: 16, mass: 1.0 },
  bgX: { initial: 50, stiffness: 95, damping: 15, mass: 1.05 },
  bgY: { initial: 50, stiffness: 95, damping: 15, mass: 1.05 },
  hyp: { initial: 0, stiffness: 130, damping: 18, mass: 1.0 }
})

springs.onUpdate((val) => {
  phys.value = val
})

const holoVars = computed(() => {
  const { rx, ry, mx, my, bgX, bgY, hyp } = phys.value
  const lightAngle = 114 + ry * 1.8 - rx * 0.8
  const sx = -ry * 1.4
  const sy = 20 + rx * 1.2
  return {
    '--mx': `${mx.toFixed(2)}%`,
    '--my': `${my.toFixed(2)}%`,
    '--rx': `${rx.toFixed(2)}deg`,
    '--ry': `${ry.toFixed(2)}deg`,
    '--bg-x': `${bgX.toFixed(2)}%`,
    '--bg-y': `${bgY.toFixed(2)}%`,
    '--light-angle': `${lightAngle.toFixed(1)}deg`,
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
  const maxTilt = (props.compact ? 11 : 15) * boost
  const dx = px - 0.5
  const dy = py - 0.5
  springs.setTargets({
    mx: px * 100,
    my: py * 100,
    rx: -dy * maxTilt * 2,
    ry: dx * maxTilt * 2,
    bgX: 50 + dx * 48,
    bgY: 50 + dy * 48,
    hyp: Math.min(1, Math.hypot(dx * 2, dy * 2))
  })
}

function onPointerMove(e) {
  updateTiltFromPointer(e, isDraggingTilt.value ? 1.35 : 1)
}

function onPointerDown(e) {
  if (isFlipped.value || e.target.closest('button, textarea')) return
  isDraggingTilt.value = true
  updateTiltFromPointer(e, 1.35)
}

function onPointerUp() {
  if (!isDraggingTilt.value) return
  isDraggingTilt.value = false
  springs.impulse({ rx: -12, ry: 12 })
}

function onPointerLeave() {
  isDraggingTilt.value = false
  springs.setTargets({ mx: 50, my: 50, rx: 0, ry: 0, bgX: 50, bgY: 50, hyp: 0 })
}

function toggleFlip() {
  ambientAudio.playCardFlip()
  const next = !isFlipped.value
  internalFlipped.value = next
  emit('update:flipped', next)
  if (!next) {
    springs.impulse({ ry: -40 })
  }
}

function kickRevealImpulse() {
  springs.snapAll({ rx: 14, ry: -22, mx: 28, my: 22, bgX: 25, bgY: 25, hyp: 0.72 })
  springs.setTargets({ rx: 0, ry: 0, mx: 50, my: 50, bgX: 50, bgY: 50, hyp: 0 })
}

function formatCoord(val, pos, neg) {
  const n = Number(val || 0)
  return `${Math.abs(n).toFixed(2)}°${n >= 0 ? pos : neg}`
}

onUnmounted(() => {
  springs.destroy()
})

defineExpose({ kickRevealImpulse })
</script>

<style scoped>
.holo-card-scene.is-full {
  width: 326px;
  height: 458px;
}

.holo-card-scene.is-compact {
  width: 100%;
  height: 318px;
}

.holo-card-scene.is-grabbing {
  cursor: grabbing;
}

.holo-card-tilt.no-tilt {
  transform: none !important;
}

.face-inactive {
  pointer-events: none !important;
}

.holo-face-front {
  padding: 5.5px;
  display: flex;
  transform: rotateY(0deg) translateZ(1px);
}

/* Satin museum-grade inner card plates */
.card-stock-plate {
  position: relative;
  z-index: 2;
  width: 100%;
  height: 100%;
  border-radius: 15px;
  padding: 12px 13px 13px;
  display: flex;
  flex-direction: column;
  gap: 9px;
  overflow: hidden;
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.stock-SSR {
  background: linear-gradient(162deg, #1f2733 0%, #151c26 58%, #1e2430 100%);
  color: #f2ede2;
}

.stock-SR {
  background: linear-gradient(162deg, #1d2b3b 0%, #141f2d 58%, #1b2838 100%);
  color: #edf4fc;
}

.stock-R {
  background: linear-gradient(162deg, #f7f4ec 0%, #ede8dc 60%, #f4f1e8 100%);
  color: #1f2b36;
  border-color: rgba(255, 255, 255, 0.85);
}

.bezel-topo-etch {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  pointer-events: none;
  z-index: 0;
}

.card-top-row,
.artwork-bezel,
.card-meta-body {
  position: relative;
  z-index: 2;
}

.card-top-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.rarity-badge {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 2px 9px;
  border-radius: 99px;
  font-size: 10.5px;
  font-weight: 800;
  letter-spacing: 0.7px;
}

.badge-SSR {
  background: linear-gradient(135deg, #dec084 0%, #b88f4a 100%);
  color: #211504;
  box-shadow: inset 0 1px 0 rgba(255, 248, 224, 0.5);
}

.badge-SR {
  background: linear-gradient(135deg, #a7d2f2 0%, #6ea5d6 100%);
  color: #0d1f36;
}

.badge-R {
  background: #2f5d62;
  color: #f4f8f7;
}

.region-continent {
  font-size: 10.5px;
  font-weight: 500;
  opacity: 0.72;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Recessed artwork frame keeps illustration crisp & rich */
.artwork-bezel {
  position: relative;
  width: 100%;
  aspect-ratio: 4 / 3;
  border-radius: 11px;
  overflow: hidden;
  background: #10161e;
  border: 1px solid rgba(255, 255, 255, 0.16);
  box-shadow: inset 0 2px 8px rgba(0, 0, 0, 0.4), 0 6px 18px rgba(0, 0, 0, 0.22);
  cursor: pointer;
}

.stock-R .artwork-bezel {
  border-color: rgba(40, 62, 82, 0.14);
  box-shadow: 0 6px 16px rgba(32, 52, 72, 0.12);
}

.artwork-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
  transform: scale(1.03) translate(calc((var(--mx) - 50%) * -0.07px), calc((var(--my) - 50%) * -0.07px));
}

.artwork-subtle-gloss {
  position: absolute;
  inset: 0;
  pointer-events: none;
  box-shadow: inset 0 0 18px rgba(0, 0, 0, 0.16);
}

.style-floating-pills {
  position: absolute;
  left: 8px;
  right: 8px;
  bottom: 8px;
  display: flex;
  justify-content: center;
  gap: 5px;
  z-index: 12;
}

.style-mini-btn {
  border: 1px solid rgba(255, 255, 255, 0.32);
  background: rgba(16, 24, 34, 0.62);
  backdrop-filter: blur(10px);
  color: rgba(244, 248, 252, 0.9);
  font-size: 10.5px;
  font-weight: 600;
  padding: 3px 9px;
  border-radius: 99px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.style-mini-btn.active {
  background: rgba(255, 255, 255, 0.92);
  color: #162230;
  border-color: #ffffff;
}

.card-meta-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 6px;
}

.title-line {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
}

.place-title {
  margin: 0;
  font-size: 17px;
  font-weight: 700;
  line-height: 1.24;
  letter-spacing: 0.3px;
}

.is-compact .place-title {
  font-size: 14.5px;
}

.place-en {
  font-size: 10.5px;
  opacity: 0.64;
  margin-top: 2px;
}

.coord-chip {
  font-family: var(--font-mono);
  font-size: 9.5px;
  padding: 3px 7px;
  border-radius: 6px;
  white-space: nowrap;
  background: rgba(255, 255, 255, 0.09);
  border: 1px solid rgba(255, 255, 255, 0.14);
}

.stock-R .coord-chip {
  background: rgba(45, 114, 152, 0.1);
  border-color: rgba(45, 114, 152, 0.18);
  color: #255b78;
}

.place-tagline {
  margin: 0;
  font-size: 12px;
  opacity: 0.82;
  line-height: 1.48;
}

.card-bottom-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  margin-top: auto;
}

.tag-list {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.mini-tag {
  font-size: 9.8px;
  padding: 2px 7px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.09);
  color: inherit;
  opacity: 0.86;
}

.stock-R .mini-tag {
  background: rgba(47, 93, 98, 0.11);
  color: #265156;
}

.flip-trigger {
  position: relative;
  z-index: 12;
  border: 1px solid rgba(255, 255, 255, 0.22);
  background: rgba(255, 255, 255, 0.12);
  color: inherit;
  font-size: 10.5px;
  font-weight: 600;
  padding: 4px 9px;
  border-radius: 99px;
  cursor: pointer;
  white-space: nowrap;
  transition: background 0.2s ease;
}

.flip-trigger:hover {
  background: rgba(255, 255, 255, 0.22);
}

.stock-R .flip-trigger,
.flip-trigger.back-btn {
  border-color: rgba(45, 114, 152, 0.24);
  background: rgba(45, 114, 152, 0.1);
  color: #255b78;
}

/* Tactile Cotton-Paper Postcard Back */
.holo-face-back {
  background: linear-gradient(158deg, #faf6ec 0%, #efe8d8 100%);
  border: 6px solid #e5dfd1;
  padding: 15px;
}

.postcard-back {
  width: 100%;
  height: 100%;
  border: 1px dashed #c8bfa9;
  border-radius: 10px;
  padding: 14px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  color: #283440;
}

.postcard-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}

.postcard-brand {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.pc-logo {
  font-family: var(--font-mono);
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 1px;
  color: #2a6687;
}

.pc-sub {
  font-size: 11px;
  color: #74808c;
}

.stamp-area {
  display: flex;
  align-items: center;
  gap: 6px;
}

.postmark-circle {
  width: 62px;
  height: 62px;
  border-radius: 50%;
  border: 1.5px dashed rgba(42, 102, 135, 0.55);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  font-family: var(--font-mono);
  font-size: 8.5px;
  color: #2a6687;
  transform: rotate(-10deg);
  line-height: 1.3;
}

.pm-elev {
  font-weight: 700;
}

.stamp-frame {
  width: 56px;
  height: 68px;
  padding: 4px;
  background: #ffffff;
  border: 1.5px dotted #b4bfca;
  box-shadow: 0 3px 8px rgba(0, 0, 0, 0.08);
}

.stamp-frame img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.postcard-divider {
  border-top: 1px dashed #d0c7b2;
  margin: 6px 0;
}

.postcard-body {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.pc-destination {
  font-size: 12.5px;
  font-weight: 700;
  color: #1f2b36;
}

.pc-note-input {
  width: 100%;
  border: 1px solid #d5ccb8;
  background: rgba(255, 255, 255, 0.72);
  border-radius: 10px;
  padding: 9px 11px;
  font-family: var(--font-sans);
  font-size: 12.5px;
  line-height: 1.6;
  color: #283440;
  resize: none;
  outline: none;
}

.pc-note-input:focus {
  border-color: #2a6687;
}

.pc-note-text {
  margin: 4px 0 0 0;
  font-size: 13px;
  line-height: 1.7;
  color: #364554;
  font-style: italic;
}

.postcard-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 11px;
  color: #74808c;
}
</style>

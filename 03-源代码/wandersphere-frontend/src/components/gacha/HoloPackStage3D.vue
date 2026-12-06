<template>
  <div
    ref="stageRef"
    class="hybrid-stage"
    :class="{
      'cursor-grab':
        (phase === 'pack' && !isDraggingTear && !isDraggingPack) ||
        ((phase === 'stack' || phase === 'inspect') && !isDraggingCard),
      'cursor-grabbing': isDraggingTear || isDraggingPack || isDraggingCard,
      'cursor-tear': phase === 'pack' && hoverOnTearZone && !isDraggingTear && !isDraggingPack,
      'stage-passthrough': phase === 'summary'
    }"
    @pointermove="onStagePointerMove"
    @pointerleave="onStagePointerLeave"
  >
    <!-- Grounded Physical Warm-Cream Studio Elliptical Floor Contact Shadow -->
    <div v-if="phase !== 'summary'" ref="groundShadowRef" class="ground-shadow"></div>

    <!-- LAYER 1: TRUE 3D WEBGL PBR TAUT 5-CARD FOIL PACK + PHYSICAL 5-CARD STACK EXTRACTION -->
    <div
      ref="webglHostRef"
      class="webgl-canvas-host"
      :class="{ 'webgl-hidden': webglHidden || phase === 'summary' }"
      @pointerdown="onWebGLPointerDown"
    ></div>

    <!-- LAYER 2: PIXEL-LOCKED NATIVE RETINA 5-CARD STACK & SINGLE CARD INSPECT -->
    <div
      v-if="phase !== 'summary'"
      class="retina-card-layer"
      :class="{ 'layer-active': domCardActive }"
    >
      <!-- Remaining Cards Physically Stacked Directly Underneath (with TRUE sculpted Bronze/Platinum/Gold borders!) -->
      <template v-if="domCardActive && phase === 'stack' && underlyingCards.length > 0">
        <div
          v-for="u in underlyingCards"
          :key="u.card.id"
          class="deck-under-card"
          :class="[`card-tier-${u.card.rarity || 'R'}`, `under-rarity-${u.card.rarity || 'R'}`]"
          :style="getUnderCardStyle(u.depth)"
        >
          <!-- Immediate next card (depth === 1): renders REAL pre-frozen CollectorCardFront with 1:1 PBR metallic border & filigree! -->
          <CollectorCardFront
            v-if="u.depth === 1"
            :place="u.card"
            :artwork="getCardArtwork(u.card)"
            :style-key="activeStyle"
            :compact="false"
            :rx="2"
            :ry="-4"
            :px="46"
            :py="42"
            :hyp="0.38"
            :freeze-foil="true"
          />
          <!-- Deeper deck cards (depth >= 2): zero-GPU sculpted metallic frame matching exact 3.1% tier border! -->
          <div v-else class="under-card-inner">
            <img :src="getCardArtwork(u.card)" :alt="u.card.name" draggable="false" />
            <div class="under-metallic-frame" :class="`umf-${u.card.rarity || 'R'}`"></div>
          </div>
          <div v-if="u.card.rarity === 'SSR' || u.card.rarity === 'SR'" class="under-edge-gleam"></div>
        </div>
      </template>

      <!-- Active Top Retina 4-Layer Holographic Collector Card -->
      <div
        v-if="domCardActive && activeCard"
        ref="cardElRef"
        :key="`top-${activeCard.id}-${activeIndex}`"
        class="stage-holo-card"
        :class="[
          `holo-rarity-${activeCard.rarity || 'R'}`,
          `card-tier-${activeCard.rarity || 'R'}`,
          { 'is-flipped-state': flipped }
        ]"
        :style="cardRootStyle"
        @pointerdown.stop="onCardPointerDown"
      >
        <!-- 4 Stacked Physical Metallic Card-Stock Slab Edges -->
        <i class="card-slab slab-1"></i>
        <i class="card-slab slab-2"></i>
        <i class="card-slab slab-3"></i>
        <i class="card-slab slab-4"></i>

        <!-- FRONT FACE: Live WebGL PBR Full-Bleed Sculpted Filigree & SAR Laser Collector Card -->
        <div class="card-face card-face-front" :class="{ 'face-back-hidden': showingBackFace }">
          <CollectorCardFront
            :place="activeCard"
            :artwork="currentArtwork"
            :style-key="activeStyle"
            :compact="false"
            :rx="cState.rx"
            :ry="cState.ry"
            :px="cState.px"
            :py="cState.py"
            :hyp="cState.hyp"
            :paused="showingBackFace"
          />
        </div>

        <!-- BACK FACE: Spacious Museum-Grade Chinese Collector Back (ZERO small clutter, ZERO 寄语!) -->
        <div class="card-face card-face-back" :class="{ 'face-back-hidden': !showingBackFace }">
          <div class="postcard-inner">
            <div class="pc-border-frame"></div>
            <div class="pc-border-inner"></div>

            <div class="pc-top-row">
              <div class="pc-brand-col">
                <div class="pc-brand">漫游星球</div>
              </div>

              <div class="pc-stamp-cluster">
                <div class="pc-stamp">
                  <img :src="currentArtwork" :alt="activeCard.name" draggable="false" />
                </div>
              </div>
            </div>

            <div class="pc-center-body">
              <div class="pc-center-emblem">✦</div>
              <h3 class="pc-title">{{ activeCard.name }}</h3>
              <div class="pc-ornament"><span></span><i>◆</i><span></span></div>
              <div class="pc-region-line">{{ activeCard.country }} · {{ activeCard.region || activeCard.continent }}</div>
            </div>

            <div class="pc-bottom-meta">
              <div class="pc-hallmark" :class="`hm-${activeCard.rarity || 'R'}`">
                {{
                  activeCard.rarity === 'SSR'
                    ? '✧ 传世鎏金 · SSR ✧'
                    : activeCard.rarity === 'SR'
                      ? '✦ 银辉珍藏 · SR ✦'
                      : '◇ 古铜典藏 · R ◇'
                }}
              </div>
              <div class="pc-serial">
                NO. {{ String(activeCard.cardNo || 1).padStart(3, '0') }} / {{ activeCard.totalCards || 100 }}
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Outgoing Swiped Card Flight Clone (zero-WebGL instant 2D pixel snapshot -> 60fps silky swipe!) -->
      <div
        v-if="outgoingCard"
        class="outgoing-swipe-card"
        :class="[`holo-rarity-${outgoingCard.place.rarity || 'R'}`, `card-tier-${outgoingCard.place.rarity || 'R'}`]"
        :style="outgoingCardStyle"
      >
        <div class="card-face card-face-front">
          <img
            :src="getCardArtwork(outgoingCard.place)"
            :alt="outgoingCard.place.name"
            class="outgoing-snap-fallback"
            draggable="false"
          />
          <canvas ref="outgoingCanvasRef" class="outgoing-snap-canvas"></canvas>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onMounted, onUnmounted, ref, watch } from 'vue'
import * as THREE from 'three'
import gsap from 'gsap'
import { SpringGroup } from '../../utils/springPhysics'
import { createFoilPackMaterial, createHoloCardMaterial, createPostcardBackMaterial } from '../../utils/foilShaders'
import { buildCardTextures, buildPackTextures } from '../../utils/cardTextureBuilder'
import { prefetchCollectorCardTextures } from '../../utils/foilCardWebGL'
import { ambientAudio } from '../../utils/ambientAudio'
import CollectorCardFront from './CollectorCardFront.vue'

const props = defineProps({
  pack: { type: Object, required: true },
  cards: { type: Array, required: true }, // 5 distinct landmark cards sealed inside this booster pack
  activeIndex: { type: Number, default: 0 },
  peakRarity: { type: String, default: 'R' },
  activeStyle: { type: String, default: 'watercolor' },
  note: { type: String, default: '' },
  phase: { type: String, default: 'pack' }, // 'pack' | 'emerging' | 'stack' | 'inspect' | 'summary'
  flipped: { type: Boolean, default: false }
})

const emit = defineEmits([
  'tear-complete',
  'tear-slash',
  'charge-start',
  'charge-pulse',
  'rarity-upgrade',
  'burst-climax',
  'confetti-blizzard',
  'emerge-done',
  'advance-card',
  'card-swiped',
  'pack-entrance',
  'pack-flip-change',
  'update:flipped'
])

const stageRef = ref(null)
const webglHostRef = ref(null)
const cardElRef = ref(null)
const groundShadowRef = ref(null)
const outgoingCanvasRef = ref(null)

const hoverOnTearZone = ref(false)
const isDraggingTear = ref(false)
const isDraggingPack = ref(false)
const isDraggingCard = ref(false)
const tearProgress = ref(0)
const domCardActive = ref(false)
const webglHidden = ref(false)
const isFlyingOut = ref(false)
const packFlippedBack = ref(false)

let packEntranceTl = null
let isPackEntering = false
const packIntro = { scaleMul: 1, yOffset: 0, zOffset: 0, opacity: 1 }

// Outgoing card flight visual when swiping through the 5-card deck
const outgoingCard = ref(null)
let outgoingTween = null
let isAdvancing = false

// Active card & remaining stacked cards underneath (render deepest -> nearest!)
const activeCard = computed(() => props.cards?.[props.activeIndex] || props.cards?.[0] || null)
const underlyingCards = computed(() => {
  if (!props.cards || props.phase !== 'stack') return []
  const list = []
  for (let i = props.cards.length - 1; i > props.activeIndex; i--) {
    list.push({ card: props.cards[i], depth: i - props.activeIndex })
  }
  return list
})

function getCardArtwork(card) {
  const arts = card?.artworks || {}
  return arts.watercolor || arts.diorama || arts.film || '/artworks/guilin_watercolor.webp'
}

const currentArtwork = computed(() => getCardArtwork(activeCard.value))
const displayNote = computed(() => props.note || activeCard.value?.defaultNote || activeCard.value?.tagline || '')

function getUnderCardStyle(depth) {
  const dx = depth * 3.5
  const dy = depth * 6.5
  const dz = -depth * 14
  const rz = depth * 1.15 * (depth % 2 === 0 ? -1 : 1)
  const sc = Math.max(0.88, 1 - depth * 0.024)
  return {
    zIndex: 10 - depth,
    transform: `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, ${dz}px) rotateZ(${rz.toFixed(2)}deg) scale3d(${sc.toFixed(3)}, ${sc.toFixed(3)}, 1)`
  }
}

// Live shadow tracking state (applied directly to DOM ref — zero Vue reactivity overhead per frame!)
const shadowCur = { x: 0, yOffsetPx: 250, scale: 1, opacity: 0.94 }
const shadowApplied = { x: -999, yOffsetPx: -999, scale: -1, opacity: -1 }

// Native Retina 4-Layer Holo Card state (sub-pixel locked to Three.js stack landing!)
const cState = ref({ tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, opacity: 1, px: 50, py: 50, hyp: 0 })
const cardSprings = new SpringGroup({
  tx: { initial: 0, stiffness: 155, damping: 18 },
  ty: { initial: 0, stiffness: 155, damping: 18 },
  rx: { initial: 0, stiffness: 160, damping: 17 },
  ry: { initial: 0, stiffness: 160, damping: 17 },
  rz: { initial: 0, stiffness: 160, damping: 18 },
  flipY: { initial: 0, stiffness: 114, damping: 16 },
  scale: { initial: 1, stiffness: 180, damping: 19 },
  px: { initial: 50, stiffness: 135, damping: 17 },
  py: { initial: 50, stiffness: 135, damping: 17 },
  hyp: { initial: 0, stiffness: 135, damping: 18 }
})
cardSprings.onUpdate((v) => {
  if (domCardActive.value && !isFlyingOut.value && !isHandingOff) {
    cState.value.tx = v.tx
    cState.value.ty = v.ty
    cState.value.rx = v.rx
    cState.value.ry = v.ry
    cState.value.rz = v.rz
    cState.value.flipY = v.flipY
    cState.value.scale = v.scale
    cState.value.px = v.px
    cState.value.py = v.py
    cState.value.hyp = v.hyp
  }
})

// Deterministic 3D flip face visibility (guaranteed zero mirroring!)
const showingBackFace = computed(() => {
  const raw = ((cState.value.ry + cState.value.flipY) % 360 + 360) % 360
  return raw > 90 && raw < 270
})

function formatCoord(val, pos, neg) {
  const n = Number(val || 0)
  return `${Math.abs(n).toFixed(2)}° ${n >= 0 ? pos : neg}`
}

// =========================================================================
// THREE.JS PHYSICAL 3D TAUT 5-CARD FOIL PACK + REAL 5-CARD STACK EXTRACTION
// =========================================================================
let scene, camera, renderer
let packRootGroup, sleeveGroup, capGroup, cardGroup, packHitProxy
let sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat
let cardFrontMesh, cardBackMesh, cardEdgeMesh, cardFrontMat, cardBackMat, cardEdgeMat
const stackBackingMats = []
const stackBackingMeshes = []
let auraMesh, auraMat, ring1Mesh, ring1Mat, ring2Mesh, ring2Mat
let altarGroup, altarOuterRing, altarMidRing, altarInnerRing
let altarOuterMat, altarMidMat, altarInnerMat
const altarState = { scale: 1.0, opacity: 0.34, spinMul: 1.0 }
let tearSparksPoints, tearSparksMat
let burstPoints, burstMat

const disposableGeos = []
const disposableMats = []
const disposableTexs = []
let packTexPair = null
let currentCardTextures = null
let lastCardKey = ''
let cardTexGeneration = 0

let animId = null
let autoRipTween = null
let emergeTl = null
let handoffTween = null
let prefetchTimer = null
let prefetchIdleHandle = null
let lastFrameTime = performance.now()
let lastPackPointerAt = 0
let lastCardPointerAt = 0
let handoffDoneAt = 0
let isHandingOff = false
let breathPhase = 0

const CARD_W = 2.30
const CARD_H = 3.22
const CARD_R = CARD_W * 0.052
const CARD_DEPTH = 0.012
const CARD_FRONT_Z = CARD_DEPTH / 2 + 0.008 // +0.014 in local card space (super crisp zero-clip deck!)

let baseCamZ = 10.2
const camRig = { dollyZ: 0 }
let matchedCardScale = 1.0
let matchedPackScale = 1.0
let shakeIntensity = 0

const raycaster = new THREE.Raycaster()
const ndc = new THREE.Vector2()

// Physical spring system for weighted 3D foil pack tilt, hover & free 360° spin
let pState = { rx: 0, ry: 0, rz: 0, tx: 0, ty: 0 }
const packSprings = new SpringGroup({
  rx: { initial: 0, stiffness: 148, damping: 17 },
  ry: { initial: 0, stiffness: 136, damping: 16 },
  rz: { initial: 0, stiffness: 155, damping: 17 },
  tx: { initial: 0, stiffness: 160, damping: 18 },
  ty: { initial: 0, stiffness: 160, damping: 18 }
})
packSprings.onUpdate((v) => {
  pState = v
})

// Bidirectional 1:1 Projected Tear Seam & Elastic Foil Physics State
let dragStart = { x: 0, y: 0 }
let lastPointer = { x: 0, y: 0 }
let tearStartProgress = 0
let tearDir = 1.0
let tearDirLocked = false
let tearSeamSpan = { leftX: 460, rightX: 820 }
let notchPopped = false
let lastCrinkleProgress = 0
let tearPointerDownTime = 0
let cardPointerDownTime = 0
let tearDragVelocity = 0
let cardDragVelocityX = 0
let smoothPullTension = 0
let targetPullTension = 0
let smoothTearVel = 0
let smoothHoverTear = 0

let capVel = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, age: 0, active: false }
let sleeveDrop = { y: 0, vy: 0, rx: 0, rz: 0, opacity: 1, active: false }

const SPARK_COUNT = 80
let sparkPositions, sparkVels, sparkLife
let sparkCursor = 0

const BURST_COUNT = 84
let burstPositions, burstVels, burstLife

function getTierVfxProfile(rarity) {
  if (rarity === 'SSR') {
    return {
      tierNum: 2.0,
      holoStrength: 1.20,
      cavityGlowHex: 0xffd264,
      cavityStrength: 2.15,
      sparkHex: 0xffe494,
      auraHex: 0xf5b832,
      auraPeak: 0.56,
      ringHex: 0xf0a828,
      burstHex: 0xf7c948,
      burstCount: 72,
      rimHex: 0xdca22c,
      rimMetalness: 0.94,
      rimRoughness: 0.16
    }
  }
  if (rarity === 'SR') {
    return {
      tierNum: 1.0,
      holoStrength: 1.12,
      cavityGlowHex: 0xbce0ff,
      cavityStrength: 1.54,
      sparkHex: 0xd4ebff,
      auraHex: 0x7cb4f2,
      auraPeak: 0.46,
      ringHex: 0x9ac8f8,
      burstHex: 0xbce0ff,
      burstCount: 48,
      rimHex: 0x94bce8,
      rimMetalness: 0.93,
      rimRoughness: 0.16
    }
  }
  return {
    tierNum: 0.0,
    holoStrength: 0.0,
    cavityGlowHex: 0xebb98b,
    cavityStrength: 0.72,
    sparkHex: 0xd99b66,
    auraHex: 0xc8824b,
    auraPeak: 0.26,
    ringHex: 0xb87342,
    burstHex: 0xdc9a63,
    burstCount: 22,
    rimHex: 0xb07244,
    rimMetalness: 0.74,
    rimRoughness: 0.24
  }
}

function createRoundedRectShape(w, h, r) {
  const s = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  s.moveTo(x + r, y)
  s.lineTo(x + w - r, y)
  s.quadraticCurveTo(x + w, y, x + w, y + r)
  s.lineTo(x + w, y + h - r)
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  s.lineTo(x + r, y + h)
  s.quadraticCurveTo(x, y + h, x, y + h - r)
  s.lineTo(x, y + r)
  s.quadraticCurveTo(x, y, x + r, y)
  return s
}

function createSubUVPlane(w, h, segX, segY, vMin, vMax) {
  const subH = h * (vMax - vMin)
  const centerY = ((vMin + vMax) * 0.5 - 0.5) * h
  const geo = new THREE.PlaneGeometry(w, subH, segX, segY)
  geo.translate(0, centerY, 0)
  const uv = geo.attributes.uv
  for (let i = 0; i < uv.count; i++) {
    const vOrig = uv.getY(i)
    uv.setY(i, vMin + vOrig * (vMax - vMin))
  }
  uv.needsUpdate = true
  disposableGeos.push(geo)
  return geo
}

function createNormalizedRoundedPlane(w, h, r) {
  const geo = new THREE.ShapeGeometry(createRoundedRectShape(w, h, r), 18)
  const pos = geo.attributes.position
  const uv = new Float32Array(pos.count * 2)
  for (let i = 0; i < pos.count; i++) {
    uv[i * 2] = (pos.getX(i) + w / 2) / w
    uv[i * 2 + 1] = (pos.getY(i) + h / 2) / h
  }
  geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2))
  disposableGeos.push(geo)
  return geo
}

function createParticleDotTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32)
  g.addColorStop(0, 'rgba(255,255,255,1)')
  g.addColorStop(0.35, 'rgba(255,248,225,0.85)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  disposableTexs.push(tex)
  return tex
}

function createSoftGlowTexture() {
  const c = document.createElement('canvas')
  c.width = 256
  c.height = 256
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(128, 128, 4, 128, 128, 128)
  g.addColorStop(0, 'rgba(255,255,255,0.92)')
  g.addColorStop(0.32, 'rgba(255,248,232,0.42)')
  g.addColorStop(0.68, 'rgba(255,240,210,0.10)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 256, 256)
  const tex = new THREE.CanvasTexture(c)
  disposableTexs.push(tex)
  return tex
}

/**
 * Exact sub-pixel-locked 3D scale solving for cardFrontMesh at z = +CARD_FRONT_Z * s
 */
function computePixelLockedScales(w, h) {
  baseCamZ = 10.2
  const tanHalfFov = Math.tan((32 * Math.PI) / 360)
  const visWorldH = 2 * baseCamZ * tanHalfFov

  const vw = window.innerWidth || w
  const vh = window.innerHeight || h
  const targetCardW = Math.min(326, vw * 0.76, vh * 0.445)
  const targetCardH = targetCardW * 1.4
  const fracCardH = targetCardH / h

  matchedCardScale = (fracCardH * visWorldH) / (CARD_H + fracCardH * 2 * CARD_FRONT_Z * tanHalfFov)

  const targetPackH = Math.min(476, vh * 0.62, vw * 1.18)
  const worldPackH = (targetPackH / h) * visWorldH
  matchedPackScale = worldPackH / 3.74

  if (packRootGroup) {
    packRootGroup.scale.setScalar(matchedPackScale)
  }
  return { targetPackH, targetCardH }
}

function projectPackSeamToScreen() {
  const host = webglHostRef.value
  if (!host || !camera || !packRootGroup) {
    const cx = window.innerWidth / 2
    return { leftX: cx - 155, rightX: cx + 155 }
  }
  const rect = host.getBoundingClientRect()
  packRootGroup.updateMatrixWorld(true)

  const leftPt = new THREE.Vector3(-1.29, 1.354, 0.05).applyMatrix4(packRootGroup.matrixWorld).project(camera)
  const rightPt = new THREE.Vector3(1.29, 1.354, 0.05).applyMatrix4(packRootGroup.matrixWorld).project(camera)

  const leftX = rect.left + ((leftPt.x + 1) * 0.5) * rect.width
  const rightX = rect.left + ((rightPt.x + 1) * 0.5) * rect.width
  return {
    leftX: Math.min(leftX, rightX),
    rightX: Math.max(leftX, rightX)
  }
}

function initThreeStage() {
  const host = webglHostRef.value
  if (!host) return

  const width = host.clientWidth || window.innerWidth
  const height = host.clientHeight || window.innerHeight

  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100)
  computePixelLockedScales(width, height)
  camera.position.set(0, 0, baseCamZ)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.25))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.02
  host.appendChild(renderer.domElement)

  // Fast 3-point + hemisphere studio lighting (removes synchronous ~300ms PMREMGenerator/RoomEnvironment stall on open!)
  const hemi = new THREE.HemisphereLight(0xfffdf8, 0xc9c0b2, 1.12)
  scene.add(hemi)

  const keyLight = new THREE.DirectionalLight(0xfffaf0, 1.48)
  keyLight.position.set(-4.5, 5.6, 6.4)
  scene.add(keyLight)

  const fillLight = new THREE.DirectionalLight(0xdce8fa, 0.84)
  fillLight.position.set(4.8, -1.4, 5.0)
  scene.add(fillLight)

  // 1. Metallic Foil Tear Micro-Sparks
  const dotTex = createParticleDotTexture()
  sparkPositions = new Float32Array(SPARK_COUNT * 3)
  sparkVels = new Float32Array(SPARK_COUNT * 3)
  sparkLife = new Float32Array(SPARK_COUNT)
  for (let i = 0; i < SPARK_COUNT; i++) {
    sparkPositions[i * 3 + 1] = -99
    sparkLife[i] = 0
  }
  const sparkGeo = new THREE.BufferGeometry()
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3))
  tearSparksMat = new THREE.PointsMaterial({
    color: 0xf7f9fc,
    map: dotTex,
    size: 0.095,
    transparent: true,
    opacity: 0.92,
    depthWrite: false
  })
  disposableGeos.push(sparkGeo)
  disposableMats.push(tearSparksMat)
  tearSparksPoints = new THREE.Points(sparkGeo, tearSparksMat)
  scene.add(tearSparksPoints)

  // 2. Organic Volumetric Aura Bloom + Dual Halo Rings
  const glowTex = createSoftGlowTexture()
  const auraGeo = new THREE.PlaneGeometry(5.2, 5.2)
  auraMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xf5b832,
    transparent: true,
    opacity: 0,
    depthWrite: false
  })
  disposableGeos.push(auraGeo)
  disposableMats.push(auraMat)
  auraMesh = new THREE.Mesh(auraGeo, auraMat)
  auraMesh.position.set(0, 0.6, -0.5)
  auraMesh.visible = false
  scene.add(auraMesh)

  const ringGeo = new THREE.RingGeometry(0.95, 1.0, 72)
  disposableGeos.push(ringGeo)
  ring1Mat = new THREE.MeshBasicMaterial({
    color: 0xf0a828,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  })
  ring2Mat = new THREE.MeshBasicMaterial({
    color: 0xffd97a,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false
  })
  disposableMats.push(ring1Mat, ring2Mat)
  ring1Mesh = new THREE.Mesh(ringGeo, ring1Mat)
  ring2Mesh = new THREE.Mesh(ringGeo, ring2Mat)
  ring1Mesh.position.set(0, 0.5, -0.25)
  ring2Mesh.position.set(0, 0.5, -0.28)
  ring1Mesh.visible = false
  ring2Mesh.visible = false
  scene.add(ring1Mesh, ring2Mesh)

  // 2B. 3D ROTATING CELESTIAL ASTROLABE ALTAR RINGS (living AAA luxury aura behind sealed pack & climax!)
  altarGroup = new THREE.Group()
  altarGroup.position.set(0, 0, -1.05)

  const outerGeo = new THREE.RingGeometry(2.58, 2.615, 96)
  const midGeo = new THREE.RingGeometry(2.14, 2.17, 96)
  const innerGeo = new THREE.RingGeometry(1.74, 1.762, 84)
  const diamondGeo = new THREE.OctahedronGeometry(0.068, 0)
  disposableGeos.push(outerGeo, midGeo, innerGeo, diamondGeo)

  altarOuterMat = new THREE.MeshBasicMaterial({
    color: 0xd9a74a,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
    depthWrite: false
  })
  altarMidMat = new THREE.MeshBasicMaterial({
    color: 0x7c8cf8,
    transparent: true,
    opacity: 0.28,
    side: THREE.DoubleSide,
    depthWrite: false
  })
  altarInnerMat = new THREE.MeshBasicMaterial({
    color: 0xf4a6c2,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
    depthWrite: false
  })
  disposableMats.push(altarOuterMat, altarMidMat, altarInnerMat)

  altarOuterRing = new THREE.Group()
  altarOuterRing.add(new THREE.Mesh(outerGeo, altarOuterMat))
  const outerFineGeo = new THREE.TorusGeometry(2.74, 0.006, 10, 128)
  const tickGeo = new THREE.PlaneGeometry(0.014, 0.11)
  const pearlGeo = new THREE.SphereGeometry(0.055, 14, 14)
  const octGeo = new THREE.TorusGeometry(1.96, 0.006, 8, 8)
  disposableGeos.push(outerFineGeo, tickGeo, pearlGeo, octGeo)

  // Secondary delicate outer celestial filigree ring
  altarOuterRing.add(new THREE.Mesh(outerFineGeo, altarOuterMat))

  // 24 fine celestial astrolabe compass degree ticks + 8 cardinal/intercardinal star-diamonds via InstancedMesh (2 draw calls instead of 24!)
  const diamondInst = new THREE.InstancedMesh(diamondGeo, altarOuterMat, 8)
  const tickInst = new THREE.InstancedMesh(tickGeo, altarOuterMat, 16)
  const dummy = new THREE.Object3D()
  let dIdx = 0
  let tIdx = 0
  for (let i = 0; i < 24; i++) {
    const a = (i * Math.PI * 2) / 24
    if (i % 6 === 0) {
      dummy.position.set(Math.cos(a) * 2.66, Math.sin(a) * 2.66, 0)
      dummy.scale.set(0.85, 1.85, 0.85)
      dummy.rotation.set(0, 0, a + Math.PI / 2)
      dummy.updateMatrix()
      diamondInst.setMatrixAt(dIdx++, dummy.matrix)
    } else if (i % 3 === 0) {
      dummy.position.set(Math.cos(a) * 2.66, Math.sin(a) * 2.66, 0)
      dummy.scale.set(0.45, 0.95, 0.45)
      dummy.rotation.set(0, 0, a + Math.PI / 2)
      dummy.updateMatrix()
      diamondInst.setMatrixAt(dIdx++, dummy.matrix)
    } else {
      dummy.position.set(Math.cos(a) * 2.67, Math.sin(a) * 2.67, 0)
      dummy.scale.set(1, 1, 1)
      dummy.rotation.set(0, 0, a + Math.PI / 2)
      dummy.updateMatrix()
      tickInst.setMatrixAt(tIdx++, dummy.matrix)
    }
  }
  diamondInst.instanceMatrix.needsUpdate = true
  tickInst.instanceMatrix.needsUpdate = true
  altarOuterRing.add(diamondInst, tickInst)

  // Tilted Mid Orbital Ring with 2 orbiting starlight pearls!
  altarMidRing = new THREE.Group()
  altarMidRing.add(new THREE.Mesh(midGeo, altarMidMat))
  for (let i = 0; i < 2; i++) {
    const a = i * Math.PI + 0.55
    const pearl = new THREE.Mesh(pearlGeo, altarMidMat)
    pearl.position.set(Math.cos(a) * 2.18, Math.sin(a) * 2.18, 0)
    altarMidRing.add(pearl)
  }
  altarMidRing.rotation.x = 0.28
  altarMidRing.rotation.y = -0.18

  // Counter-Rotating Inner Ring + Octagonal Star-Compass Filigree!
  altarInnerRing = new THREE.Group()
  altarInnerRing.add(new THREE.Mesh(innerGeo, altarInnerMat))
  const octMesh = new THREE.Mesh(octGeo, altarInnerMat)
  octMesh.rotation.z = Math.PI / 8
  altarInnerRing.add(octMesh)
  altarInnerRing.rotation.x = -0.22
  altarInnerRing.rotation.y = 0.24

  altarGroup.add(altarOuterRing, altarMidRing, altarInnerRing)
  scene.add(altarGroup)

  // 3. 3D Stardust Burst Points
  burstPositions = new Float32Array(BURST_COUNT * 3)
  burstVels = new Float32Array(BURST_COUNT * 3)
  burstLife = new Float32Array(BURST_COUNT)
  for (let i = 0; i < BURST_COUNT; i++) {
    burstPositions[i * 3 + 1] = -99
    burstLife[i] = 0
  }
  const burstGeo = new THREE.BufferGeometry()
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPositions, 3))
  burstMat = new THREE.PointsMaterial({
    color: 0xf5b832,
    map: dotTex,
    size: 0.11,
    transparent: true,
    opacity: 0.88,
    depthWrite: false
  })
  disposableGeos.push(burstGeo)
  disposableMats.push(burstMat)
  burstPoints = new THREE.Points(burstGeo, burstMat)
  scene.add(burstPoints)

  // 4. OPTIMIZED 64x96 TAUT 5-CARD FOIL BOOSTER PACK (5.7x lighter vertex load + 2-tri hit proxy -> 0ms raycast!)
  packRootGroup = new THREE.Group()
  sleeveGroup = new THREE.Group()
  capGroup = new THREE.Group()
  packRootGroup.add(sleeveGroup)
  packRootGroup.add(capGroup)
  packRootGroup.scale.setScalar(matchedPackScale)
  scene.add(packRootGroup)

  const proxyGeo = new THREE.PlaneGeometry(2.58, 3.74, 1, 1)
  const proxyMat = new THREE.MeshBasicMaterial({
    transparent: true,
    opacity: 0,
    depthWrite: false,
    colorWrite: false,
    side: THREE.DoubleSide
  })
  disposableGeos.push(proxyGeo)
  disposableMats.push(proxyMat)
  packHitProxy = new THREE.Mesh(proxyGeo, proxyMat)
  packHitProxy.position.z = 0.08
  packRootGroup.add(packHitProxy)

  // Tailored split UV planes (sleeve: v=0..0.875 at 34x42; cap: v=0.850..1.0 at 34x10 -> 6.7x fewer vertices & zero wasted discards!)
  const sleeveGeo = createSubUVPlane(2.58, 3.74, 34, 42, 0.0, 0.875)
  const capGeo = createSubUVPlane(2.58, 3.74, 34, 10, 0.850, 1.0)

  const placeholderTex = new THREE.DataTexture(new Uint8Array([32, 42, 168, 255]), 1, 1)
  placeholderTex.needsUpdate = true
  disposableTexs.push(placeholderTex)

  sleeveFrontMat = createFoilPackMaterial({ albedoMap: placeholderTex, foilMaskMap: placeholderTex, isCap: false, isBack: false, accentHex: '#ffffff' })
  sleeveBackMat = createFoilPackMaterial({ albedoMap: placeholderTex, foilMaskMap: placeholderTex, isCap: false, isBack: true, accentHex: '#ffffff' })
  capFrontMat = createFoilPackMaterial({ albedoMap: placeholderTex, foilMaskMap: placeholderTex, isCap: true, isBack: false, accentHex: '#ffffff' })
  capBackMat = createFoilPackMaterial({ albedoMap: placeholderTex, foilMaskMap: placeholderTex, isCap: true, isBack: true, accentHex: '#ffffff' })
  disposableMats.push(sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat)

  const sleeveFrontMesh = new THREE.Mesh(sleeveGeo, sleeveFrontMat)
  const sleeveBackMesh = new THREE.Mesh(sleeveGeo, sleeveBackMat)
  sleeveBackMesh.renderOrder = 1
  sleeveFrontMesh.renderOrder = 4
  sleeveGroup.add(sleeveFrontMesh, sleeveBackMesh)

  const capFrontMesh = new THREE.Mesh(capGeo, capFrontMat)
  const capBackMesh = new THREE.Mesh(capGeo, capBackMat)
  capBackMesh.renderOrder = 3
  capFrontMesh.renderOrder = 5
  capGroup.add(capFrontMesh, capBackMesh)

  packRootGroup.visible = false
  buildPackTextures(props.pack).then((pair) => {
    packTexPair = pair
    if (sleeveFrontMat) {
      sleeveFrontMat.uniforms.uMap.value = pair.albedoMap
      sleeveFrontMat.uniforms.uFoilMask.value = pair.foilMaskMap
    }
    if (capFrontMat) {
      capFrontMat.uniforms.uMap.value = pair.albedoMap
      capFrontMat.uniforms.uFoilMask.value = pair.foilMaskMap
    }
    if (sleeveBackMat) {
      sleeveBackMat.uniforms.uMap.value = pair.backAlbedoMap
      sleeveBackMat.uniforms.uFoilMask.value = pair.backFoilMaskMap || pair.foilMaskMap
    }
    if (capBackMat) {
      capBackMat.uniforms.uMap.value = pair.backAlbedoMap
      capBackMat.uniforms.uFoilMask.value = pair.backFoilMaskMap || pair.foilMaskMap
    }
    if (props.phase === 'pack' && packRootGroup) {
      packRootGroup.visible = true
      playPackEntranceAnimation()
    }
  })

  // 5. TRUE 3D PHYSICAL 5-CARD STACK (Top card textured + 4 metallic-edged stacked cards directly behind!)
  cardGroup = new THREE.Group()
  const bevelSz = 0.006
  const edgeGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(CARD_W - bevelSz * 2, CARD_H - bevelSz * 2, CARD_R - bevelSz),
    {
      depth: CARD_DEPTH,
      bevelEnabled: true,
      bevelThickness: bevelSz,
      bevelSize: bevelSz,
      bevelSegments: 2,
      curveSegments: 20
    }
  )
  edgeGeo.center()
  disposableGeos.push(edgeGeo)

  cardEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xcfc9bc,
    metalness: 0.42,
    roughness: 0.28
  })
  disposableMats.push(cardEdgeMat)
  cardEdgeMesh = new THREE.Mesh(edgeGeo, cardEdgeMat)
  cardGroup.add(cardEdgeMesh)

  // 4 ultra-clean thin stacked backing cards strictly centered at (0, 0, z) inside the pouch (ZERO poke-through!)
  const backingGeo = new THREE.ExtrudeGeometry(
    createRoundedRectShape(CARD_W - 0.022, CARD_H - 0.022, CARD_R - 0.008),
    {
      depth: 0.006,
      bevelEnabled: true,
      bevelThickness: 0.002,
      bevelSize: 0.002,
      bevelSegments: 1,
      curveSegments: 10
    }
  )
  backingGeo.center()
  disposableGeos.push(backingGeo)

  for (let i = 0; i < 4; i++) {
    const mat = new THREE.MeshStandardMaterial({
      color: 0xd8d2c6,
      metalness: 0.38,
      roughness: 0.30
    })
    disposableMats.push(mat)
    stackBackingMats.push(mat)
    const mesh = new THREE.Mesh(backingGeo, mat)
    mesh.renderOrder = 2
    // Compact total 5-card Z depth [-0.036 .. +0.014] -> 5x clearance margin inside open foil pouch!
    mesh.position.set(0, 0, -(i + 1) * 0.008 - 0.004)
    stackBackingMeshes.push(mesh)
    cardGroup.add(mesh)
  }

  const faceGeo = createNormalizedRoundedPlane(CARD_W, CARD_H, CARD_R)
  cardFrontMat = createHoloCardMaterial({ albedoMap: placeholderTex, foilMaskMap: placeholderTex, rarity: 'R' })
  cardBackMat = createPostcardBackMaterial({ albedoMap: placeholderTex })
  disposableMats.push(cardFrontMat, cardBackMat)

  cardFrontMesh = new THREE.Mesh(faceGeo, cardFrontMat)
  cardFrontMesh.position.z = CARD_FRONT_Z
  cardFrontMesh.renderOrder = 2
  cardGroup.add(cardFrontMesh)

  cardBackMesh = new THREE.Mesh(faceGeo, cardBackMat)
  cardBackMesh.rotation.y = Math.PI
  cardBackMesh.position.z = -CARD_FRONT_Z
  cardBackMesh.renderOrder = 2
  cardGroup.add(cardBackMesh)
  cardEdgeMesh.renderOrder = 2

  cardGroup.visible = false
  cardGroup.position.set(0, -0.18, 0)
  cardGroup.scale.setScalar(matchedCardScale * 0.84)
  scene.add(cardGroup)

  refreshFirstCardTexture()
  // Entrance animation triggers cleanly once Retina pack textures bind (zero placeholder flash!)

  window.addEventListener('resize', handleResize)
  lastFrameTime = performance.now()
  startAnimLoop()
}

function emitPackEntranceDust() {
  if (!burstPositions || !burstMat) return
  burstMat.color.setHex(0xf6cf74)
  const count = Math.min(BURST_COUNT, 34)
  for (let i = 0; i < count; i++) {
    const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35
    const rad = 0.65 + Math.random() * 0.65
    const spd = 0.85 + Math.random() * 1.45
    burstPositions[i * 3] = Math.cos(ang) * rad
    burstPositions[i * 3 + 1] = Math.sin(ang) * rad * 1.15
    burstPositions[i * 3 + 2] = 0.1 + Math.random() * 0.35
    burstVels[i * 3] = Math.cos(ang) * spd
    burstVels[i * 3 + 1] = Math.sin(ang) * spd + 0.55
    burstVels[i * 3 + 2] = (Math.random() - 0.3) * 0.7
    burstLife[i] = 0.65 + Math.random() * 0.55
  }
  burstPoints.geometry.attributes.position.needsUpdate = true
}

function cancelPackEntrance() {
  if (!isPackEntering) return
  packEntranceTl?.kill()
  packEntranceTl = null
  isPackEntering = false
  packIntro.scaleMul = 1
  packIntro.yOffset = 0
  packIntro.zOffset = 0
  packIntro.opacity = 1
  updatePackUniforms(undefined, undefined, undefined, undefined, 1.0)
  if (packRootGroup) packRootGroup.scale.setScalar(matchedPackScale)
  if (ring1Mesh && ring1Mat) {
    ring1Mesh.visible = false
    ring1Mat.opacity = 0
  }
  if (auraMesh && auraMat) {
    auraMesh.visible = false
    auraMat.opacity = 0
  }
  if (altarGroup) {
    altarState.scale = 1.0
    altarState.opacity = 0.34
    altarState.spinMul = 1.0
  }
}

function playPackEntranceAnimation() {
  packEntranceTl?.kill()
  packEntranceTl = null
  isPackEntering = true
  packFlippedBack.value = false
  emit('pack-flip-change', false)

  packIntro.scaleMul = 0.58
  packIntro.yOffset = -1.62
  packIntro.zOffset = -1.35
  packIntro.opacity = 0.0

  const rotObj = { rx: 0.30, ry: -Math.PI * 2.14, rz: -0.14 }
  packSprings.snapAll({ tx: 0, ty: 0, rx: rotObj.rx, ry: rotObj.ry, rz: rotObj.rz })
  packSprings.setTargets({ tx: 0, ty: 0, rx: rotObj.rx, ry: rotObj.ry, rz: rotObj.rz })
  updatePackUniforms(0, 0, 0, 0, 0.0, 1.0, 0.08)

  if (altarGroup) {
    altarGroup.visible = true
    altarState.scale = 0.46
    altarState.opacity = 0.0
    altarState.spinMul = 6.2
  }
  if (ring1Mesh && ring1Mat) {
    ring1Mesh.visible = true
    ring1Mesh.position.set(0, 0, -0.45)
    ring1Mesh.scale.setScalar(0.32)
    ring1Mat.color.setHex(0xe8bd62)
    ring1Mat.opacity = 0
  }
  if (auraMesh && auraMat) {
    auraMesh.visible = true
    auraMesh.position.set(0, 0, -0.68)
    auraMesh.scale.setScalar(0.55)
    auraMat.color.setHex(0xf7d688)
    auraMat.opacity = 0
  }

  emit('pack-entrance')

  packEntranceTl = gsap.timeline({
    onComplete: () => {
      packEntranceTl = null
      isPackEntering = false
      packIntro.scaleMul = 1
      packIntro.yOffset = 0
      packIntro.zOffset = 0
      packIntro.opacity = 1
      updatePackUniforms(undefined, undefined, undefined, undefined, 1.0)
      if (ring1Mesh && ring1Mat) {
        ring1Mesh.visible = false
        ring1Mat.opacity = 0
      }
      if (auraMesh && auraMat) {
        auraMesh.visible = false
        auraMat.opacity = 0
      }
      packSprings.setTargets({ tx: 0, ty: 0, rx: 0.032, ry: -0.14, rz: -0.008 })
      lastPackPointerAt = 0
    }
  })

  // 1. Soft fade-in + elastic vertical glide from depth with celebratory 360° foil showcase twirl
  packEntranceTl.to(
    packIntro,
    {
      opacity: 1,
      duration: 0.24,
      ease: 'power2.out',
      onUpdate: () => updatePackUniforms(undefined, undefined, undefined, undefined, packIntro.opacity)
    },
    0.0
  )
  packEntranceTl.to(packIntro, { yOffset: 0, duration: 0.86, ease: 'back.out(1.22)' }, 0.0)
  packEntranceTl.to(packIntro, { zOffset: 0, duration: 0.78, ease: 'power3.out' }, 0.0)
  packEntranceTl.to(packIntro, { scaleMul: 1.0, duration: 0.88, ease: 'back.out(1.24)' }, 0.0)

  packEntranceTl.to(
    rotObj,
    {
      rx: 0.032,
      ry: -0.14,
      rz: -0.008,
      duration: 0.98,
      ease: 'power3.out',
      onUpdate: () => {
        packSprings.snapAll({ tx: 0, ty: 0, rx: rotObj.rx, ry: rotObj.ry, rz: rotObj.rz })
        packSprings.setTargets({ tx: 0, ty: 0, rx: rotObj.rx, ry: rotObj.ry, rz: rotObj.rz })
      }
    },
    0.0
  )

  // 2. Astrolabe celestial rings bloom open behind the arriving pack
  packEntranceTl.to(altarState, { scale: 1.0, opacity: 0.34, spinMul: 1.0, duration: 0.96, ease: 'power3.out' }, 0.04)

  // 3. Soft golden welcome halo pulse + pastel stardust flurry as pack finishes its 360° twirl
  packEntranceTl.call(() => emitPackEntranceDust(), null, 0.28)
  if (ring1Mesh && ring1Mat) {
    packEntranceTl.to(ring1Mat, { opacity: 0.46, duration: 0.16, ease: 'power2.out' }, 0.16)
    packEntranceTl.to(ring1Mesh.scale, { x: 2.95, y: 2.95, duration: 0.76, ease: 'power2.out' }, 0.16)
    packEntranceTl.to(ring1Mat, { opacity: 0, duration: 0.44, ease: 'power2.in' }, 0.46)
  }
  if (auraMesh && auraMat) {
    packEntranceTl.to(auraMat, { opacity: 0.32, duration: 0.24, ease: 'power2.out' }, 0.14)
    packEntranceTl.to(auraMesh.scale, { x: 1.35, y: 1.35, duration: 0.72, ease: 'power2.out' }, 0.14)
    packEntranceTl.to(auraMat, { opacity: 0, duration: 0.46, ease: 'power2.in' }, 0.48)
  }
}

function togglePackBack() {
  if (props.phase !== 'pack' || autoRipTween || isDraggingTear.value) return
  cancelPackEntrance()
  packFlippedBack.value = !packFlippedBack.value
  emit('pack-flip-change', packFlippedBack.value)
  lastPackPointerAt = performance.now()
  ambientAudio.playCardFlip('R')
  packSprings.setTargets({
    rx: 0.025,
    ry: packFlippedBack.value ? Math.PI - 0.08 : -0.14,
    rz: 0,
    tx: 0,
    ty: 0
  })
}

function cancelPendingPrefetch() {
  if (prefetchTimer !== null) {
    clearTimeout(prefetchTimer)
    prefetchTimer = null
  }
  if (prefetchIdleHandle !== null && typeof window !== 'undefined' && window.cancelIdleCallback) {
    window.cancelIdleCallback(prefetchIdleHandle)
    prefetchIdleHandle = null
  }
}

function scheduleIdleCardPrefetch(cardsList, styleKey, startIdx = 1) {
  cancelPendingPrefetch()
  if (!cardsList || startIdx >= cardsList.length) return

  const step = (idx) => {
    if (idx >= cardsList.length) return
    // Strictly pause prefetching while tearing or playing emergence climax so 0ms main-thread stutter occurs!
    if (props.phase === 'emerging' || isDraggingTear.value || autoRipTween) {
      prefetchTimer = setTimeout(() => step(idx), 320)
      return
    }
    const card = cardsList[idx]
    if (card) {
      prefetchCollectorCardTextures(card, styleKey)
    }
    if (idx + 1 < cardsList.length) {
      prefetchTimer = setTimeout(() => {
        if (typeof window !== 'undefined' && window.requestIdleCallback) {
          prefetchIdleHandle = window.requestIdleCallback(() => {
            prefetchIdleHandle = null
            step(idx + 1)
          }, { timeout: 600 })
        } else {
          step(idx + 1)
        }
      }, 240)
    }
  }

  prefetchTimer = setTimeout(() => step(startIdx), 280)
}

async function refreshFirstCardTexture(force = false) {
  const firstCard = props.cards?.[0]
  if (!firstCard || !cardFrontMat || !cardBackMat) return
  const key = `${firstCard.id}|${props.peakRarity}|${props.cards.map((c) => c.id).join(',')}`
  if (!force && key === lastCardKey) return
  lastCardKey = key

  const gen = ++cardTexGeneration
  const peakProfile = getTierVfxProfile(props.peakRarity || 'R')
  const topProfile = getTierVfxProfile(firstCard.rarity || 'R')

  // Cavity glow telegraphs the PACK'S PEAK RARITY hit hidden inside the 5-card stack!
  ;[sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat].forEach((m) => {
    if (m) m.uniforms.uInnerGlowColor.value.setHex(peakProfile.cavityGlowHex)
  })

  if (cardEdgeMat) {
    cardEdgeMat.color.setHex(topProfile.rimHex)
    cardEdgeMat.metalness = topProfile.rimMetalness
    cardEdgeMat.roughness = topProfile.rimRoughness
  }

  // Tint the 4 stacked backing slabs by each hidden card's real metallic rarity edge (glint of gold/sapphire!)
  for (let i = 0; i < 4; i++) {
    const c = props.cards?.[i + 1]
    const p = getTierVfxProfile(c?.rarity || 'R')
    if (stackBackingMats[i]) {
      stackBackingMats[i].color.setHex(p.rimHex)
      stackBackingMats[i].metalness = p.rimMetalness
      stackBackingMats[i].roughness = p.rimRoughness
    }
  }

  if (cardFrontMat) {
    cardFrontMat.uniforms.uRarityTier.value = topProfile.tierNum
    cardFrontMat.uniforms.uHoloStrength.value = topProfile.holoStrength
  }

  // Immediately warm ONLY card #0; queue cards #1..#4 lazily during idle frames (paused during tearing & emergence!)
  prefetchCollectorCardTextures(firstCard, props.activeStyle)
  scheduleIdleCardPrefetch(props.cards || [], props.activeStyle, 1)

  const nextTex = await buildCardTextures(firstCard, props.activeStyle, firstCard.defaultNote || firstCard.tagline || '')
  if (gen !== cardTexGeneration) {
    nextTex.frontAlbedo.dispose()
    nextTex.frontFoilMask.dispose()
    nextTex.frontFlowMap?.dispose()
    nextTex.backAlbedo.dispose()
    return
  }

  const prev = currentCardTextures
  currentCardTextures = nextTex
  cardFrontMat.uniforms.uAlbedo.value = nextTex.frontAlbedo
  cardFrontMat.uniforms.uFoilMask.value = nextTex.frontFoilMask
  cardFrontMat.uniforms.uFlowMap.value = nextTex.frontFlowMap
  cardFrontMat.uniforms.uSceneId.value = nextTex.sceneId || 0.0
  cardBackMat.uniforms.uAlbedo.value = nextTex.backAlbedo

  if (prev) {
    prev.frontAlbedo.dispose()
    prev.frontFoilMask.dispose()
    prev.frontFlowMap?.dispose()
    prev.backAlbedo.dispose()
  }
}

function updatePackUniforms(tearVal, mouthVal, slideOutVal, innerGlowVal, opacityVal, dirVal, cardBottomYVal) {
  ;[sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat].forEach((m) => {
    if (!m) return
    if (tearVal !== undefined) m.uniforms.uTearProgress.value = tearVal
    if (mouthVal !== undefined) m.uniforms.uMouthOpen.value = mouthVal
    if (slideOutVal !== undefined) m.uniforms.uCardSlideOut.value = slideOutVal
    if (innerGlowVal !== undefined) m.uniforms.uInnerGlowStrength.value = innerGlowVal
    if (opacityVal !== undefined) m.uniforms.uOpacity.value = opacityVal
    if (dirVal !== undefined) m.uniforms.uTearDir.value = dirVal
    if (cardBottomYVal !== undefined && m.uniforms.uCardBottomY) m.uniforms.uCardBottomY.value = cardBottomYVal
  })
}

/**
 * Computes the EXACT real-time normalized UV height (0.08..0.95) of the rising 5-card stack's bottom edge
 * relative to the foil pouch so the pouch ONLY deflates strictly below the cards -> ZERO clipping!
 */
function syncPouchCardBottomUniform() {
  if (!cardGroup || !sleeveGroup || !matchedPackScale) return
  const sleeveWorldY = sleeveGroup.position.y * matchedPackScale + pState.ty
  const cardHalfH = (CARD_H * 0.5) * cardGroup.scale.y
  const cardBottomLocalY = (cardGroup.position.y - cardHalfH - sleeveWorldY) / matchedPackScale
  const bottomUvY = Math.max(0.08, Math.min(0.96, cardBottomLocalY / 3.74 + 0.5))
  updatePackUniforms(undefined, undefined, undefined, undefined, undefined, undefined, bottomUvY)
}

function emitFoilTearSparks(progress, count = 3) {
  if (!sparkPositions || !packRootGroup) return
  packRootGroup.updateMatrixWorld(true)
  const tipU = tearDir > 0 ? progress : 1 - progress
  const worldTip = new THREE.Vector3((tipU - 0.5) * 2.58, 1.354, 0.10).applyMatrix4(packRootGroup.matrixWorld)

  for (let i = 0; i < count; i++) {
    const idx = sparkCursor % SPARK_COUNT
    sparkCursor++
    sparkPositions[idx * 3] = worldTip.x + (Math.random() - 0.5) * 0.06
    sparkPositions[idx * 3 + 1] = worldTip.y + (Math.random() - 0.5) * 0.05
    sparkPositions[idx * 3 + 2] = worldTip.z + Math.random() * 0.12
    sparkVels[idx * 3] = tearDir * (0.35 + Math.random() * 1.45) + (Math.random() - 0.5) * 0.6
    sparkVels[idx * 3 + 1] = 0.75 + Math.random() * 1.65
    sparkVels[idx * 3 + 2] = 0.45 + Math.random() * 1.15
    sparkLife[idx] = 0.52 + Math.random() * 0.44
  }
  tearSparksPoints.geometry.attributes.position.needsUpdate = true
}

function emitTierBurstParticles(rarity) {
  if (!burstPositions || !burstMat) return
  const profile = getTierVfxProfile(rarity)
  burstMat.color.setHex(profile.burstHex)
  const count = Math.min(BURST_COUNT, profile.burstCount)
  for (let i = 0; i < count; i++) {
    const ang = Math.random() * Math.PI * 2
    const spd = 1.4 + Math.random() * (rarity === 'SSR' ? 4.4 : rarity === 'SR' ? 3.2 : 1.9)
    burstPositions[i * 3] = (Math.random() - 0.5) * 0.65
    burstPositions[i * 3 + 1] = 0.55 + (Math.random() - 0.5) * 0.3
    burstPositions[i * 3 + 2] = 0.2 + Math.random() * 0.35
    burstVels[i * 3] = Math.cos(ang) * spd
    burstVels[i * 3 + 1] = Math.sin(ang) * spd * 0.8 + (rarity === 'SSR' ? 2.2 : 1.3)
    burstVels[i * 3 + 2] = (Math.random() - 0.2) * 1.8
    burstLife[i] = 0.75 + Math.random() * 0.75
  }
  burstPoints.geometry.attributes.position.needsUpdate = true
}

function updateNDC(e) {
  const host = webglHostRef.value
  if (!host) return
  const rect = host.getBoundingClientRect()
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
}

function hitTestPack() {
  if (!camera || !packRootGroup || !packRootGroup.visible || !packHitProxy) return null
  raycaster.setFromCamera(ndc, camera)
  const hits = raycaster.intersectObject(packHitProxy, false)
  return hits.length > 0 ? hits[0] : null
}

// =========================================================================
// POINTER INTERACTIONS: PACK TILT, 360° INSPECT, 1:1 TEAR, 5-CARD DECK SWIPE
// =========================================================================
function onStagePointerMove(e) {
  const el = stageRef.value
  if (!el || props.phase === 'summary') return
  const rect = el.getBoundingClientRect()
  const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1
  const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1

  if (props.phase === 'pack' && !isDraggingTear.value && !isDraggingPack.value && !isPackEntering) {
    lastPackPointerAt = performance.now()
    updateNDC(e)
    const hit = hitTestPack()
    hoverOnTearZone.value = Boolean(!packFlippedBack.value && hit && hit.uv && hit.uv.y > 0.66)
    const baseRy = packFlippedBack.value ? Math.PI : 0
    packSprings.setTargets({
      ry: baseRy + nx * 0.34,
      rx: 0.04 + ny * 0.20,
      rz: -nx * 0.025,
      tx: nx * 0.08,
      ty: -ny * 0.05
    })
  } else if (
    (props.phase === 'stack' || props.phase === 'inspect') &&
    domCardActive.value &&
    !isHandingOff &&
    !isDraggingCard.value &&
    !isFlyingOut.value &&
    !props.flipped
  ) {
    lastCardPointerAt = performance.now()
    const cardEl = cardElRef.value
    if (cardEl) {
      const cr = cardEl.getBoundingClientRect()
      const px = Math.max(0, Math.min(1, (e.clientX - cr.left) / cr.width))
      const py = Math.max(0, Math.min(1, (e.clientY - cr.top) / cr.height))
      const dx = px - 0.5
      const dy = py - 0.5
      const overCard =
        e.clientX >= cr.left - 80 &&
        e.clientX <= cr.right + 80 &&
        e.clientY >= cr.top - 80 &&
        e.clientY <= cr.bottom + 80

      if (overCard) {
        cardSprings.setTargets({
          ry: dx * 32,
          rx: -dy * 24,
          rz: 0,
          tx: dx * 12,
          ty: dy * 9,
          px: px * 100,
          py: py * 100,
          hyp: Math.min(1, Math.hypot(dx * 2, dy * 2))
        })
      } else {
        cardSprings.setTargets({
          ry: nx * 15,
          rx: -ny * 10,
          rz: 0,
          tx: nx * 7,
          ty: ny * 5,
          px: 50 + nx * 36,
          py: 50 + ny * 34,
          hyp: Math.min(1, Math.hypot(nx, ny) * 0.72)
        })
      }
    }
  }
}

function onStagePointerLeave() {
  hoverOnTearZone.value = false
  lastPackPointerAt = 0
}

function onWebGLPointerDown(e) {
  if (props.phase !== 'pack' || autoRipTween) return
  cancelPackEntrance()
  lastPackPointerAt = performance.now()
  updateNDC(e)
  dragStart = { x: e.clientX, y: e.clientY }
  lastPointer = { x: e.clientX, y: e.clientY }
  tearPointerDownTime = performance.now()
  tearDragVelocity = 0

  const hit = hitTestPack()
  if (!hit) return

  const uvY = hit.uv ? hit.uv.y : 0.5
  const uvX = hit.uv ? hit.uv.x : 0.5

  if (!packFlippedBack.value && uvY > 0.66) {
    isDraggingTear.value = true
    tearStartProgress = tearProgress.value
    lastCrinkleProgress = tearProgress.value
    notchPopped = tearProgress.value >= 0.055
    tearSeamSpan = projectPackSeamToScreen()

    if (tearStartProgress <= 0.02) {
      if (uvX > 0.66) {
        tearDir = -1.0
        tearDirLocked = true
      } else if (uvX < 0.34) {
        tearDir = 1.0
        tearDirLocked = true
      } else {
        tearDir = 1.0
        tearDirLocked = false
      }
      updatePackUniforms(undefined, undefined, undefined, undefined, undefined, tearDir)
    } else {
      tearDirLocked = true
    }

    targetPullTension = 0.68
    packSprings.setTargets({ rx: 0.08, ry: -tearDir * 0.10, rz: -tearDir * 0.022, ty: -0.04 })
    window.addEventListener('pointermove', onWindowTearMove)
    window.addEventListener('pointerup', onWindowTearUp)
  } else {
    isDraggingPack.value = true
    window.addEventListener('pointermove', onWindowPackDrag)
    window.addEventListener('pointerup', onWindowPackRelease)
  }
}

function onWindowTearMove(e) {
  if (!isDraggingTear.value) return
  const rawDx = e.clientX - dragStart.x
  const stepDx = e.clientX - lastPointer.x
  tearDragVelocity = Math.abs(stepDx)
  lastPointer = { x: e.clientX, y: e.clientY }

  if (!tearDirLocked && Math.abs(rawDx) > 8) {
    tearDir = rawDx >= 0 ? 1.0 : -1.0
    tearDirLocked = true
    updatePackUniforms(undefined, undefined, undefined, undefined, undefined, tearDir)
  }

  const signedDx = rawDx * tearDir
  const spanPx = Math.max(150, tearSeamSpan.rightX - tearSeamSpan.leftX)
  const cursorU =
    tearDir > 0
      ? (e.clientX - tearSeamSpan.leftX) / spanPx
      : (tearSeamSpan.rightX - e.clientX) / spanPx

  const strokeU = tearStartProgress + Math.max(0, signedDx) / (spanPx * 0.86)
  let rawNextP = Math.max(tearStartProgress, Math.min(1, Math.min(Math.max(tearStartProgress, cursorU), strokeU)))

  if (!notchPopped) {
    if (rawNextP < 0.065) {
      rawNextP = rawNextP * 0.62
      targetPullTension = Math.min(1.0, 0.58 + rawNextP * 6.5)
    } else {
      notchPopped = true
      ambientAudio.playFoilCrinkle(0.95)
      emitFoilTearSparks(0.05, 5)
    }
  } else {
    targetPullTension = Math.min(1.0, 0.42 + tearDragVelocity * 0.045)
  }

  const nextP = Math.max(tearProgress.value, Math.min(1, rawNextP))
  tearProgress.value = nextP
  smoothTearVel = Math.min(1.65, 0.32 + tearDragVelocity * 0.065)

  const profile = getTierVfxProfile(props.peakRarity || 'R')
  updatePackUniforms(nextP, nextP * 0.56, 0, nextP * profile.cavityStrength * 0.25, undefined, tearDir)

  packSprings.setTargets({
    rx: 0.08 - nextP * 0.045,
    ry: tearDir * (-0.14 + nextP * 0.28),
    rz: tearDir * (-0.030 + nextP * 0.066),
    tx: tearDir * (nextP * 0.12),
    ty: -0.04 + nextP * 0.03
  })

  if (nextP - lastCrinkleProgress > 0.052) {
    ambientAudio.playFoilCrinkle(0.65 + nextP * 0.42 + Math.min(0.25, tearDragVelocity * 0.015))
    emitFoilTearSparks(nextP, 3)
    lastCrinkleProgress = nextP
  }

  if (nextP >= 0.94) {
    finishTearDrag()
  }
}

function onWindowTearUp(e) {
  if (!isDraggingTear.value) return
  window.removeEventListener('pointermove', onWindowTearMove)
  window.removeEventListener('pointerup', onWindowTearUp)
  isDraggingTear.value = false
  targetPullTension = 0

  const elapsed = performance.now() - tearPointerDownTime
  const moved = Math.abs(e.clientX - dragStart.x)
  const fastFlick = tearDragVelocity > 16 && tearProgress.value > 0.12

  if (tearProgress.value >= 0.35 || fastFlick || (elapsed < 320 && moved < 16)) {
    triggerAnimatedPhysicalRip(fastFlick ? 0.85 : 1.0)
  } else {
    packSprings.setTargets({ rx: 0.055, ry: -tearDir * 0.12, rz: 0, tx: 0, ty: 0 })
  }
}

function triggerAnimatedPhysicalRip(speedFactor = 1.0) {
  if (autoRipTween || props.phase !== 'pack') return
  cancelPackEntrance()
  if (packFlippedBack.value) {
    packFlippedBack.value = false
    emit('pack-flip-change', false)
  }
  const startP = tearProgress.value
  const obj = { p: startP }
  let lastC = startP
  const profile = getTierVfxProfile(props.peakRarity || 'R')

  const remaining = Math.max(0.08, 1 - startP)
  const duration = Math.max(0.24, remaining * 0.54 * speedFactor)

  if (startP < 0.04) {
    ambientAudio.playFoilCrinkle(0.88)
    emitFoilTearSparks(0.03, 4)
  }

  autoRipTween = gsap.to(obj, {
    p: 1,
    duration,
    ease: 'power2.in',
    onUpdate: () => {
      tearProgress.value = obj.p
      targetPullTension = Math.sin(Math.min(1, obj.p) * Math.PI) * 0.92 + 0.22
      smoothTearVel = 0.45 + obj.p * 1.2
      updatePackUniforms(obj.p, obj.p * 0.58, 0, obj.p * profile.cavityStrength * 0.30, undefined, tearDir)
      packSprings.setTargets({
        rx: 0.08 - obj.p * 0.04,
        ry: tearDir * (-0.12 + obj.p * 0.24),
        rz: tearDir * (-0.028 + obj.p * 0.064),
        tx: tearDir * (obj.p * 0.11)
      })
      if (obj.p - lastC > 0.064) {
        ambientAudio.playFoilCrinkle(0.70 + obj.p * 0.35)
        emitFoilTearSparks(obj.p, 3)
        lastC = obj.p
      }
    },
    onComplete: () => {
      autoRipTween = null
      finishTearDrag()
    }
  })
}

function finishTearDrag() {
  window.removeEventListener('pointermove', onWindowTearMove)
  window.removeEventListener('pointerup', onWindowTearUp)
  isDraggingTear.value = false
  targetPullTension = 0
  tearProgress.value = 1

  const rarity = props.peakRarity || 'R'
  const profile = getTierVfxProfile(rarity)
  updatePackUniforms(1, 0.95, 0, profile.cavityStrength * 0.58, undefined, tearDir)
  ambientAudio.playPackOpenTear(rarity)

  const speedBoost = (1 + Math.min(0.75, tearDragVelocity / 24)) * (rarity === 'SSR' ? 1.12 : 1.0)
  emitFoilTearSparks(0.96, rarity === 'SSR' ? 24 : rarity === 'SR' ? 16 : 10)
  // Brisk aerodynamic toss up-and-out so the torn strip clears cleanly before the 5-card stack pops up!
  capVel = {
    x: tearDir * 4.5 * speedBoost,
    y: 4.9 * speedBoost,
    z: 1.65,
    rx: -3.4 * speedBoost,
    ry: tearDir * 2.8,
    rz: -tearDir * 5.0 * speedBoost,
    age: 0,
    active: true
  }

  packSprings.setTargets({ tx: 0, ty: -0.06, rx: 0, ry: 0, rz: 0 })
  packSprings.impulse({ ty: rarity === 'SSR' ? -2.2 : -1.5, rz: tearDir * (rarity === 'SSR' ? 1.3 : 0.9) })
  if (rarity === 'SSR') shakeIntensity = 0.048

  emit('tear-slash', rarity)
  emit('tear-complete')
}

function onWindowPackDrag(e) {
  if (!isDraggingPack.value) return
  lastPackPointerAt = performance.now()
  const dx = e.clientX - dragStart.x
  const dy = e.clientY - dragStart.y
  const baseRy = packFlippedBack.value ? Math.PI : 0
  packSprings.setTargets({
    ry: baseRy + Math.max(-Math.PI * 1.15, Math.min(Math.PI * 1.15, dx * 0.0115)),
    rx: Math.max(-0.58, Math.min(0.58, 0.04 + dy * 0.0062)),
    tx: Math.max(-0.32, Math.min(0.32, dx * 0.0014)),
    ty: Math.max(-0.22, Math.min(0.22, -dy * 0.0014))
  })
}

function onWindowPackRelease(e) {
  if (!isDraggingPack.value) return
  window.removeEventListener('pointermove', onWindowPackDrag)
  window.removeEventListener('pointerup', onWindowPackRelease)
  isDraggingPack.value = false
  lastPackPointerAt = performance.now()

  const elapsed = performance.now() - tearPointerDownTime
  const dist = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y)
  if (elapsed < 260 && dist < 10) {
    if (packFlippedBack.value) {
      togglePackBack()
    } else {
      triggerAnimatedPhysicalRip(1.0)
    }
  } else {
    const restRy = packFlippedBack.value ? Math.PI - 0.08 : -0.14
    packSprings.setTargets({ rx: 0.04, ry: restRy, rz: 0, tx: 0, ty: 0 })
  }
}

// =========================================================================
// TACTILE 5-CARD RETINA DECK INTERACTION (Swipe / Click to Reveal Next Card!)
// =========================================================================
function dismissAndAdvanceCard(dir = 1) {
  if (isAdvancing || props.phase !== 'stack' || !activeCard.value) return
  isAdvancing = true

  // Capture instant 2D canvas pixel snapshot of current card (<0.1ms, ZERO WebGL draw calls during swipe-out!)
  const snapPlace = activeCard.value
  const startTx = cState.value.tx
  const startTy = cState.value.ty
  const startRz = cState.value.rz
  const srcCanvas = cardElRef.value?.querySelector('.ccf-pbr-canvas')
  let snapBuf = null
  if (srcCanvas && srcCanvas.width > 0 && srcCanvas.height > 0) {
    snapBuf = document.createElement('canvas')
    snapBuf.width = srcCanvas.width
    snapBuf.height = srcCanvas.height
    const sctx = snapBuf.getContext('2d', { alpha: false })
    if (sctx) sctx.drawImage(srcCanvas, 0, 0)
  }

  outgoingCard.value = {
    place: snapPlace,
    tx: startTx,
    ty: startTy,
    rz: startRz,
    opacity: 1
  }

  if (snapBuf) {
    nextTick(() => {
      const dst = outgoingCanvasRef.value
      if (!dst) return
      dst.width = snapBuf.width
      dst.height = snapBuf.height
      const dctx = dst.getContext('2d', { alpha: false })
      if (dctx) dctx.drawImage(snapBuf, 0, 0)
    })
  }

  outgoingTween?.kill()
  const animObj = { tx: startTx, ty: startTy, rz: startRz, opacity: 1 }
  outgoingTween = gsap.to(animObj, {
    tx: startTx + dir * Math.min(540, window.innerWidth * 0.56),
    ty: startTy - 55,
    rz: startRz + dir * 20,
    opacity: 0,
    duration: 0.34,
    ease: 'power2.in',
    onUpdate: () => {
      if (outgoingCard.value) {
        outgoingCard.value.tx = animObj.tx
        outgoingCard.value.ty = animObj.ty
        outgoingCard.value.rz = animObj.rz
        outgoingCard.value.opacity = animObj.opacity
      }
    },
    onComplete: () => {
      outgoingCard.value = null
      outgoingTween = null
    }
  })

  // Emit sparkling swipe trail & advance parent index immediately!
  emit('card-swiped', { dir, rarity: snapPlace.rarity || 'R' })
  emit('advance-card')

  // Crisp spring-pop arrival for the uncovered next card!
  cardSprings.snapAll({ tx: 4, ty: 7, rx: 4, ry: -dir * 7, rz: dir * 1.4, flipY: 0, scale: 0.965, px: 50, py: 50, hyp: 0.3 })
  cardSprings.setTargets({ tx: 0, ty: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, px: 50, py: 50, hyp: 0.25 })
  handoffDoneAt = performance.now()
  lastCardPointerAt = 0

  setTimeout(() => {
    isAdvancing = false
  }, 190)
}

const outgoingCardStyle = computed(() => {
  const o = outgoingCard.value
  if (!o) return {}
  return {
    opacity: o.opacity.toFixed(3),
    transform: `translate3d(${o.tx.toFixed(1)}px, ${o.ty.toFixed(1)}px, 40px) rotateZ(${o.rz.toFixed(2)}deg)`
  }
})

function onCardPointerDown(e) {
  if (!domCardActive.value || isHandingOff || isFlyingOut.value || isAdvancing) return
  isDraggingCard.value = true
  lastCardPointerAt = performance.now()
  cardPointerDownTime = performance.now()
  dragStart = { x: e.clientX, y: e.clientY }
  lastPointer = { x: e.clientX, y: e.clientY }
  cardDragVelocityX = 0
  window.addEventListener('pointermove', onWindowCardDrag)
  window.addEventListener('pointerup', onWindowCardRelease)
}

function onWindowCardDrag(e) {
  if (!isDraggingCard.value || !domCardActive.value) return
  const dx = e.clientX - dragStart.x
  const dy = e.clientY - dragStart.y
  cardDragVelocityX = e.clientX - lastPointer.x
  lastPointer = { x: e.clientX, y: e.clientY }
  lastCardPointerAt = performance.now()

  if (props.phase === 'stack' && !props.flipped) {
    // Physical card-deck swipe feel: card follows hand cleanly with subtle wrist roll!
    const rz = Math.max(-16, Math.min(16, dx * 0.055))
    const ry = Math.max(-34, Math.min(34, dx * 0.16))
    const rx = Math.max(-22, Math.min(22, -dy * 0.16))
    cardSprings.setTargets({
      tx: Math.max(-240, Math.min(240, dx * 0.85)),
      ty: Math.max(-140, Math.min(90, dy * 0.45)),
      rx,
      ry,
      rz,
      px: Math.max(0, Math.min(100, 50 + dx * 0.20)),
      py: Math.max(0, Math.min(100, 50 + dy * 0.20)),
      hyp: Math.min(1, Math.hypot(dx, dy) / 140)
    })
  } else {
    // Inspect mode or flipped postcard: tactile 3D tilt & flick-to-flip
    const ry = Math.max(-46, Math.min(46, dx * 0.28))
    const rx = Math.max(-32, Math.min(32, -dy * 0.24))
    cardSprings.setTargets({
      ry,
      rx,
      rz: 0,
      tx: Math.max(-32, Math.min(32, dx * 0.14)),
      ty: Math.max(-24, Math.min(24, dy * 0.12)),
      px: Math.max(0, Math.min(100, 50 + dx * 0.22)),
      py: Math.max(0, Math.min(100, 50 + dy * 0.22)),
      hyp: Math.min(1, Math.hypot(dx, dy) / 140)
    })
  }
}

function onWindowCardRelease(e) {
  if (!isDraggingCard.value) return
  window.removeEventListener('pointermove', onWindowCardDrag)
  window.removeEventListener('pointerup', onWindowCardRelease)
  isDraggingCard.value = false
  lastCardPointerAt = performance.now()

  const dx = e.clientX - dragStart.x
  const dy = e.clientY - dragStart.y
  const dist = Math.hypot(dx, dy)
  const elapsed = performance.now() - cardPointerDownTime
  const isTap = elapsed < 320 && dist < 12

  // Direct tap/click on EITHER card face smoothly flips Front <-> Back!
  if (isTap) {
    const nextFlipped = !props.flipped
    ambientAudio.playCardFlip(activeCard.value?.rarity || 'R')
    emit('update:flipped', nextFlipped)
    cardSprings.setTargets({ rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, scale: 1, px: 50, py: 50, hyp: 0 })
    return
  }

  if (props.phase === 'stack' && !props.flipped) {
    // Horizontal / upward swipe flicks cleanly to the next card in the 5-card booster stack!
    const isSwipe = Math.abs(dx) > 95 || Math.abs(cardDragVelocityX) > 16 || dy < -105
    if (isSwipe) {
      const dir = Math.abs(dx) > 14 ? (dx >= 0 ? 1 : -1) : 1
      dismissAndAdvanceCard(dir)
      return
    }
  } else if (Math.abs(dx) > 95 || Math.abs(cardDragVelocityX) > 22) {
    const nextFlipped = !props.flipped
    ambientAudio.playCardFlip(activeCard.value?.rarity || 'R')
    emit('update:flipped', nextFlipped)
  }

  cardSprings.setTargets({ rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, scale: 1, px: 50, py: 50, hyp: 0 })
}

/**
 * ZERO-JUMP SUB-PIXEL-LOCKED OVERLAPPING CROSSFADE (WebGL 5-Card Stack -> Retina 5-Card Stack)
 */
function executeSeamlessRetinaHandoff(instant = false) {
  handoffTween?.kill()
  handoffTween = null

  if (packRootGroup) packRootGroup.visible = false
  if (auraMesh && auraMat) {
    auraMesh.visible = false
    auraMat.opacity = 0
  }
  if (ring1Mesh) ring1Mesh.visible = false
  if (ring2Mesh) ring2Mesh.visible = false
  if (altarGroup) altarGroup.visible = false
  sleeveDrop.active = false
  capVel.active = false
  shakeIntensity = 0
  camRig.dollyZ = 0

  if (cardGroup) {
    cardGroup.position.set(0, 0, 0)
    cardGroup.rotation.set(0, 0, 0)
    cardGroup.scale.setScalar(matchedCardScale)
  }

  cardSprings.snapAll({ tx: 0, ty: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, px: 50, py: 50, hyp: 0.24 })
  cardSprings.setTargets({ tx: 0, ty: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, px: 50, py: 50, hyp: 0.24 })

  if (instant) {
    isHandingOff = false
    cState.value = { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, opacity: 1, px: 50, py: 50, hyp: 0.24 }
    domCardActive.value = true
    webglHidden.value = true
    if (cardGroup) cardGroup.visible = false
    handoffDoneAt = performance.now()
    lastCardPointerAt = 0
    emit('emerge-done')
    return
  }

  isHandingOff = true
  cState.value = { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, opacity: 0, px: 50, py: 50, hyp: 0.24 }
  domCardActive.value = true
  webglHidden.value = false

  const fadeObj = { a: 0 }
  handoffTween = gsap.to(fadeObj, {
    a: 1,
    duration: 0.24,
    ease: 'sine.out',
    onUpdate: () => {
      cState.value.opacity = fadeObj.a
    },
    onComplete: () => {
      handoffTween = null
      cState.value.opacity = 1
      isHandingOff = false
      webglHidden.value = true
      if (cardGroup) cardGroup.visible = false
      handoffDoneAt = performance.now()
      lastCardPointerAt = 0
      emit('emerge-done')
    }
  })
}

// =========================================================================
// 100% ZERO-CLIPPING PHYSICALLY REALISTIC 5-CARD POP-OUT CHOREOGRAPHY!
// =========================================================================
async function runCardEmergenceChoreography() {
  await refreshFirstCardTexture()
  if (!cardGroup || !packRootGroup) return

  const rarity = props.peakRarity || 'R'
  const profile = getTierVfxProfile(rarity)
  const cardInPackScale = matchedPackScale * 0.86 // Strictly fits inside pouch cavity (width, height & Z -> 0% clipping!)

  handoffTween?.kill()
  isHandingOff = false
  domCardActive.value = false
  webglHidden.value = false
  packRootGroup.visible = true
  sleeveGroup.visible = true
  sleeveGroup.position.set(0, 0, 0)
  sleeveGroup.rotation.set(0, 0, 0)
  sleeveDrop = { y: 0, vy: 0, rx: 0, rz: 0, opacity: 1, active: false }
  camRig.dollyZ = 0

  // Guarantee pouch aligns cleanly straight upright along Z=0 plane before card extraction
  packSprings.setTargets({ tx: 0, ty: 0, rx: 0, ry: 0, rz: 0 })

  // Reset 4 stacked backing slabs tightly centered at (0,0,z) inside cavity (ZERO poke-through!)
  stackBackingMeshes.forEach((m, idx) => {
    m.position.set(0, 0, -(idx + 1) * 0.008 - 0.004)
  })

  // 5-card stack strictly concealed inside open 3D foil cavity until extraction begins!
  cardGroup.visible = false
  cardGroup.position.set(0, -0.115 * matchedPackScale, 0.0)
  cardGroup.rotation.set(0, 0, 0)
  cardGroup.scale.setScalar(cardInPackScale)
  updatePackUniforms(1, 0.95, 0, profile.cavityStrength * 0.58, 1.0, undefined, 0.08)

  if (auraMesh && auraMat) {
    auraMesh.visible = true
    auraMesh.position.set(0, 0.72 * matchedPackScale, -0.55)
    auraMesh.scale.setScalar(0.55)
    auraMat.color.setHex(profile.auraHex)
    auraMat.opacity = 0
  }
  if (ring1Mesh && ring1Mat) {
    ring1Mesh.visible = rarity !== 'R'
    ring1Mesh.position.set(0, 0.65 * matchedPackScale, -0.25)
    ring1Mesh.scale.setScalar(0.25)
    ring1Mat.color.setHex(profile.ringHex)
    ring1Mat.opacity = 0
  }
  if (ring2Mesh && ring2Mat) {
    ring2Mesh.visible = rarity === 'SSR'
    ring2Mesh.position.set(0, 0.65 * matchedPackScale, -0.28)
    ring2Mesh.scale.setScalar(0.22)
    ring2Mat.opacity = 0
  }
  if (altarGroup && altarOuterMat && altarMidMat && altarInnerMat) {
    altarGroup.visible = true
    altarState.scale = 1.0
    altarState.opacity = 0.42
    altarState.spinMul = 1.6
    // Start in luminous pearl-sapphire / warm champagne; SSR upgrades explosively into 24K molten gold on Pulse 2!
    const initOuter = rarity === 'R' ? 0xd9a74a : 0x60a5fa
    const initMid = rarity === 'R' ? 0x60a5fa : 0xa78bfa
    const initInner = rarity === 'R' ? 0xf4a6c2 : 0xf472b6
    altarOuterMat.color.setHex(initOuter)
    altarMidMat.color.setHex(initMid)
    altarInnerMat.color.setHex(initInner)
  }

  const pouchObj = { open: 0.95, slideOut: 0.0, glow: profile.cavityStrength * 0.58, opacity: 1.0 }
  emergeTl?.kill()
  emergeTl = gsap.timeline({
    onComplete: () => {
      executeSeamlessRetinaHandoff(false)
    }
  })

  /**
   * Shared Physically Authentic Zero-Clip Pop-Out Sequence:
   * 1. Card stack pops straight UP inside vertical channel at exact `cardInPackScale` (never widening into side walls!)
   * 2. Pouch recoils straight DOWN (`rotation.x = 0`, 100% solid opaque!) while deflating strictly below rising card bottom (`uCardBottomY`)
   * 3. ONLY AFTER card bottom 100% clears open pouch mouth (`tStart + 0.72s`):
   *    empty pouch drops cleanly away & freed 5-card stack performs celebratory holographic spin/gleam and settles smoothly to center!
   */
  const scheduleZeroClipPopOut = (tStart, settleDur, doHeroSpin = false) => {
    // Phase A (tStart -> tStart + 0.62s): Straight vertical slide-out & Newton's 3rd-law downward pouch recoil
    emergeTl.to(pouchObj, {
      slideOut: 1.0,
      duration: 0.56,
      ease: 'power2.out',
      onUpdate: () => {
        updatePackUniforms(1, pouchObj.open, pouchObj.slideOut, pouchObj.glow, pouchObj.opacity)
        syncPouchCardBottomUniform()
      }
    }, tStart)

    // Altar bursts gloriously outward on detonation!
    emergeTl.to(altarState, { scale: 1.48, opacity: 0.72, spinMul: 5.5, duration: 0.52, ease: 'power3.out' }, tStart)

    emergeTl.to(cardGroup.position, {
      x: 0,
      y: 1.18 * matchedPackScale,
      z: 0.0,
      duration: 0.60,
      ease: 'power2.out',
      onStart: () => {
        if (cardGroup) {
          packSprings.snapAll({ tx: 0, ty: 0, rx: 0, ry: 0, rz: 0 })
          packSprings.setTargets({ tx: 0, ty: 0, rx: 0, ry: 0, rz: 0 })
          cardGroup.position.set(0, -0.115 * matchedPackScale, 0.0)
          cardGroup.rotation.set(0, 0, 0)
          cardGroup.scale.setScalar(cardInPackScale)
          cardGroup.visible = true
          syncPouchCardBottomUniform()
        }
      },
      onUpdate: () => {
        syncPouchCardBottomUniform()
      }
    }, tStart)

    // Simultaneous straight-downward pouch recoil (stays 100% OPAQUE & at z=0 -> ZERO ghosting/bleed-through!)
    emergeTl.to(sleeveGroup.position, {
      y: -1.95,
      z: 0.0,
      duration: 0.62,
      ease: 'power2.in',
      onUpdate: () => {
        syncPouchCardBottomUniform()
      }
    }, tStart + 0.08)

    // Phase B (tStart + 0.72s): Card bottom has 100% cleared the solid opaque pouch mouth! Drop empty pouch cleanly!
    emergeTl.call(() => {
      sleeveDrop = { y: sleeveGroup.position.y, vy: -4.2, rx: 0, rz: 0, opacity: 1, active: true }
    }, null, tStart + 0.72)

    if (doHeroSpin) {
      // AAA Celebratory 360° Mid-Air Holographic Presentation Spin (ONLY after pouch has 100% cleared!)
      emergeTl.call(() => {
        ambientAudio.playSSRSpinWhoosh()
      }, null, tStart + 0.74)
      emergeTl.to(cardGroup.rotation, {
        y: Math.PI * 2,
        duration: 0.96,
        ease: 'power2.inOut'
      }, tStart + 0.74)
      emergeTl.to(cardGroup.scale, {
        x: matchedCardScale * 1.03,
        y: matchedCardScale * 1.03,
        z: matchedCardScale * 1.03,
        duration: 0.56,
        ease: 'power2.out'
      }, tStart + 0.70)

      // Velvet cushioned descent to exact pixel-locked center (0, 0, 0)
      emergeTl.to(cardGroup.position, {
        x: 0,
        y: 0,
        z: 0,
        duration: settleDur,
        ease: 'power3.out'
      }, tStart + 1.32)
      emergeTl.to(cardGroup.scale, {
        x: matchedCardScale,
        y: matchedCardScale,
        z: matchedCardScale,
        duration: settleDur,
        ease: 'power3.out'
      }, tStart + 1.32)
      stackBackingMeshes.forEach((m, idx) => {
        emergeTl.to(m.position, {
          x: (idx + 1) * 0.012,
          y: -(idx + 1) * 0.016,
          duration: settleDur * 0.75,
          ease: 'power2.out'
        }, tStart + 1.48)
      })
      emergeTl.to(altarState, { opacity: 0, scale: 1.75, duration: settleDur * 0.85, ease: 'power2.out' }, tStart + 1.38)
      if (auraMat) emergeTl.to(auraMat, { opacity: 0, duration: settleDur * 0.75 }, tStart + 1.38)
    } else {
      // R-pack silky holographic gleam tilt while descending smoothly to center!
      emergeTl.to(cardGroup.rotation, { y: -0.26, duration: 0.34, ease: 'power2.out' }, tStart + 0.72)
      emergeTl.to(cardGroup.rotation, { y: 0, duration: settleDur * 0.75, ease: 'power3.out' }, tStart + 1.06)
      emergeTl.to(cardGroup.position, {
        x: 0,
        y: 0,
        z: 0,
        duration: settleDur,
        ease: 'power3.out'
      }, tStart + 0.72)
      emergeTl.to(cardGroup.scale, {
        x: matchedCardScale,
        y: matchedCardScale,
        z: matchedCardScale,
        duration: settleDur,
        ease: 'power3.out'
      }, tStart + 0.70)
      stackBackingMeshes.forEach((m, idx) => {
        emergeTl.to(m.position, {
          x: (idx + 1) * 0.012,
          y: -(idx + 1) * 0.016,
          duration: settleDur * 0.8,
          ease: 'power2.out'
        }, tStart + 0.74)
      })
      emergeTl.to(altarState, { opacity: 0, scale: 1.65, duration: settleDur * 0.8, ease: 'power2.out' }, tStart + 0.80)
      if (auraMat) emergeTl.to(auraMat, { opacity: 0, duration: settleDur * 0.75 }, tStart + 0.76)
    }
  }

  if (rarity === 'R') {
    // === ALL-R 5-CARD PACK (~2.35s): Celestial light convergence -> zero-clip pop-out -> gleaming tilt settle! ===
    emergeTl.call(() => {
      ambientAudio.playCharge('R')
      emit('charge-start', 'R')
    }, null, 0.02)

    emergeTl.to(altarState, { scale: 0.84, opacity: 0.65, spinMul: 4.5, duration: 0.44, ease: 'power2.in' }, 0.04)
    emergeTl.to(camRig, { dollyZ: -0.26, duration: 0.44, ease: 'power2.out' }, 0.04)
    emergeTl.to(pouchObj, {
      open: 1.48,
      glow: profile.cavityStrength,
      duration: 0.44,
      ease: 'power2.out',
      onUpdate: () => updatePackUniforms(1, pouchObj.open, pouchObj.slideOut, pouchObj.glow, pouchObj.opacity)
    }, 0.04)

    if (auraMesh && auraMat) {
      emergeTl.to(auraMat, { opacity: profile.auraPeak * 1.25, duration: 0.40 }, 0.06)
      emergeTl.to(auraMesh.scale, { x: 1.35, y: 1.35, duration: 0.56 }, 0.06)
    }

    emergeTl.call(() => {
      ambientAudio.playCardRevealTone('R')
      emitTierBurstParticles('R')
      emit('burst-climax', 'R')
    }, null, 0.48)

    emergeTl.to(camRig, { dollyZ: 0, duration: 0.76, ease: 'power2.out' }, 0.62)
    scheduleZeroClipPopOut(0.46, 0.98, false)
  } else if (rarity === 'SR') {
    // === SR-HIT 5-CARD PACK (~3.85s): Shooting-star comet vortex + spinning 3D altar + Aurora Supernova + 360° Holo Spin! ===
    emergeTl.call(() => {
      ambientAudio.playEpicAnticipation('SR', 1.45)
      emit('charge-start', 'SR')
    }, null, 0.02)

    emergeTl.to(altarState, { scale: 0.72, opacity: 0.82, spinMul: 7.5, duration: 1.35, ease: 'power2.in' }, 0.04)
    emergeTl.to(camRig, { dollyZ: -0.52, duration: 1.35, ease: 'power2.inOut' }, 0.04)
    emergeTl.to(pouchObj, {
      open: 1.56,
      glow: profile.cavityStrength,
      duration: 0.74,
      ease: 'power2.out',
      onUpdate: () => updatePackUniforms(1, pouchObj.open, pouchObj.slideOut, pouchObj.glow, pouchObj.opacity)
    }, 0.04)

    if (auraMesh && auraMat) {
      emergeTl.to(auraMat, { opacity: profile.auraPeak * 1.2, duration: 0.72 }, 0.06)
      emergeTl.to(auraMesh.scale, { x: 1.75, y: 1.75, duration: 1.28 }, 0.06)
    }

    emergeTl.call(() => {
      emit('charge-pulse', 'SR')
      shakeIntensity = 0.025
    }, null, 0.72)
    if (ring1Mesh && ring1Mat) {
      emergeTl.to(ring1Mat, { opacity: 0.74, duration: 0.14 }, 0.72)
      emergeTl.to(ring1Mesh.scale, { x: 2.5, y: 2.5, duration: 0.64, ease: 'power2.out' }, 0.72)
      emergeTl.to(ring1Mat, { opacity: 0, duration: 0.34 }, 1.06)
    }

    emergeTl.call(() => {
      ambientAudio.playSupernovaImpact('SR')
      emitTierBurstParticles('SR')
      emit('burst-climax', 'SR')
      emit('confetti-blizzard', 'SR')
      shakeIntensity = 0.048
    }, null, 1.42)

    emergeTl.to(camRig, { dollyZ: 0.16, duration: 0.30, ease: 'power3.out' }, 1.42)
    emergeTl.to(camRig, { dollyZ: 0, duration: 0.90, ease: 'power2.out' }, 1.76)
    scheduleZeroClipPopOut(1.42, 1.08, true)
  } else {
    // === SSR-HIT 5-CARD PACK (~5.0s): Sapphire Tease -> SHATTER INTO BLAZING 24K GOLD UPGRADE -> Sovereign Supernova -> 360° Golden Spin! ===
    emergeTl.call(() => {
      ambientAudio.playEpicAnticipation('SSR', 2.25)
      emit('charge-start', 'SSR')
    }, null, 0.02)

    emergeTl.to(altarState, { scale: 0.68, opacity: 0.92, spinMul: 9.5, duration: 2.20, ease: 'power2.in' }, 0.04)
    emergeTl.to(camRig, { dollyZ: -0.78, duration: 2.18, ease: 'power2.inOut' }, 0.04)
    emergeTl.to(pouchObj, {
      open: 1.50,
      glow: profile.cavityStrength * 0.92,
      duration: 0.84,
      ease: 'power2.out',
      onUpdate: () => updatePackUniforms(1, pouchObj.open, pouchObj.slideOut, pouchObj.glow, pouchObj.opacity)
    }, 0.04)

    if (auraMesh && auraMat) {
      emergeTl.to(auraMat, { opacity: profile.auraPeak * 1.25, duration: 0.80 }, 0.06)
      emergeTl.to(auraMesh.scale, { x: 2.05, y: 2.05, duration: 1.95 }, 0.06)
    }

    // Pulse 1 (0.82s): Sapphire-violet convergence tease!
    emergeTl.call(() => {
      emit('charge-pulse', 'SR')
      shakeIntensity = 0.028
    }, null, 0.82)
    if (ring1Mesh && ring1Mat) {
      ring1Mat.color.setHex(0x60a5fa)
      emergeTl.to(ring1Mat, { opacity: 0.78, duration: 0.14 }, 0.82)
      emergeTl.to(ring1Mesh.scale, { x: 2.6, y: 2.6, duration: 0.65, ease: 'power2.out' }, 0.82)
      emergeTl.to(ring1Mat, { opacity: 0, duration: 0.34 }, 1.18)
    }

    // Pulse 2 (1.52s): CLASSIC AAA GOLD UPGRADE SHATTER (Ice-Silver -> Blazing 24K Sovereign Gold, single crisp GPU pass!)
    emergeTl.call(() => {
      emit('rarity-upgrade', 'SSR')
      shakeIntensity = 0.052
      if (altarOuterMat && altarMidMat && altarInnerMat) {
        altarOuterMat.color.setHex(0xf59e0b)
        altarMidMat.color.setHex(0xfde047)
        altarInnerMat.color.setHex(0xf43f5e)
      }
    }, null, 1.52)
    emergeTl.to(pouchObj, {
      open: 1.76,
      glow: profile.cavityStrength * 1.35,
      duration: 0.68,
      ease: 'power2.in',
      onUpdate: () => updatePackUniforms(1, pouchObj.open, pouchObj.slideOut, pouchObj.glow, pouchObj.opacity)
    }, 1.52)
    if (ring2Mesh && ring2Mat) {
      emergeTl.to(ring2Mat, { opacity: 0.90, duration: 0.14 }, 1.52)
      emergeTl.to(ring2Mesh.scale, { x: 3.3, y: 3.3, duration: 0.68, ease: 'power2.out' }, 1.52)
      emergeTl.to(ring2Mat, { opacity: 0, duration: 0.34 }, 1.88)
    }

    // Climax Supernova Detonation at 2.26s!
    emergeTl.call(() => {
      ambientAudio.playSupernovaImpact('SSR')
      emitTierBurstParticles('SSR')
      emit('burst-climax', 'SSR')
      emit('confetti-blizzard', 'SSR')
      shakeIntensity = 0.085
    }, null, 2.26)

    emergeTl.to(camRig, { dollyZ: 0.22, duration: 0.34, ease: 'power3.out' }, 2.26)
    emergeTl.to(camRig, { dollyZ: 0, duration: 1.05, ease: 'power2.out' }, 2.64)

    if (ring1Mesh && ring1Mat) {
      emergeTl.call(() => ring1Mat.color.setHex(0xf59e0b), null, 2.25)
      emergeTl.set(ring1Mesh.scale, { x: 0.35, y: 0.35 }, 2.25)
      emergeTl.to(ring1Mat, { opacity: 0.92, duration: 0.12 }, 2.26)
      emergeTl.to(ring1Mesh.scale, { x: 4.8, y: 4.8, duration: 0.95, ease: 'power2.out' }, 2.26)
      emergeTl.to(ring1Mat, { opacity: 0, duration: 0.48 }, 2.76)
    }

    scheduleZeroClipPopOut(2.26, 1.24, true)
  }
}

function skipEmergence() {
  emergeTl?.kill()
  emergeTl = null
  executeSeamlessRetinaHandoff(true)
}

function openPackQuick() {
  if (props.phase === 'pack' && !autoRipTween && !isDraggingTear.value) {
    tearDir = 1.0
    updatePackUniforms(undefined, undefined, undefined, undefined, undefined, tearDir)
    triggerAnimatedPhysicalRip(1.0)
  }
}

function advanceNextCard(dir = 1) {
  dismissAndAdvanceCard(dir)
}

function playFlyOutTransition(onDone) {
  isFlyingOut.value = true
  gsap.to(cState.value, {
    ty: -160,
    tz: -320,
    ry: cState.value.ry + 115,
    rx: -22,
    scale: 0.16,
    opacity: 0,
    duration: 0.48,
    ease: 'power2.in',
    onComplete: () => {
      isFlyingOut.value = false
      onDone?.()
    }
  })
}

function resetToSealedPack() {
  autoRipTween?.kill()
  autoRipTween = null
  emergeTl?.kill()
  emergeTl = null
  handoffTween?.kill()
  handoffTween = null
  outgoingTween?.kill()
  outgoingTween = null
  outgoingCard.value = null

  isAdvancing = false
  isHandingOff = false
  domCardActive.value = false
  webglHidden.value = false
  tearProgress.value = 0
  tearStartProgress = 0
  tearDir = 1.0
  tearDirLocked = false
  notchPopped = false
  isDraggingTear.value = false
  isDraggingPack.value = false
  isDraggingCard.value = false
  isFlyingOut.value = false
  targetPullTension = 0
  smoothPullTension = 0
  smoothTearVel = 0
  smoothHoverTear = 0
  shakeIntensity = 0
  camRig.dollyZ = 0
  capVel.active = false
  sleeveDrop.active = false
  lastPackPointerAt = 0

  if (capGroup) {
    capGroup.position.set(0, 0, 0)
    capGroup.rotation.set(0, 0, 0)
    capGroup.visible = true
  }
  if (sleeveGroup) {
    sleeveGroup.position.set(0, 0, 0)
    sleeveGroup.rotation.set(0, 0, 0)
    sleeveGroup.visible = true
  }
  if (packRootGroup) {
    packRootGroup.visible = true
    packRootGroup.scale.setScalar(matchedPackScale)
  }
  if (cardGroup) {
    cardGroup.visible = false
    cardGroup.position.set(0, -0.18 * matchedPackScale, 0)
    cardGroup.rotation.set(0, 0, 0)
    cardGroup.scale.setScalar(matchedCardScale * 0.84)
  }
  if (auraMesh && auraMat) {
    auraMesh.visible = false
    auraMat.opacity = 0
  }
  if (ring1Mesh && ring1Mat) {
    ring1Mesh.visible = false
    ring1Mat.opacity = 0
  }
  if (ring2Mesh && ring2Mat) {
    ring2Mesh.visible = false
    ring2Mat.opacity = 0
  }
  if (altarGroup && altarOuterMat && altarMidMat && altarInnerMat) {
    altarGroup.visible = true
    altarState.scale = 1.0
    altarState.opacity = 0.34
    altarState.spinMul = 1.0
    altarOuterMat.color.setHex(0xd9a74a)
    altarMidMat.color.setHex(0x7c8cf8)
    altarInnerMat.color.setHex(0xf4a6c2)
  }

  updatePackUniforms(0, 0, 0, 0, 1.0, 1.0, 0.08)
  stackBackingMeshes.forEach((m, idx) => {
    m.position.set(0, 0, -(idx + 1) * 0.008 - 0.004)
  })
  cardSprings.snapAll({ tx: 0, ty: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, px: 50, py: 50, hyp: 0 })
  refreshFirstCardTexture(true)
  playPackEntranceAnimation()
}

function handleResize() {
  const host = webglHostRef.value
  if (!host || !renderer || !camera) return
  const width = host.clientWidth || window.innerWidth
  const height = host.clientHeight || window.innerHeight
  camera.aspect = width / height
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
  computePixelLockedScales(width, height)
}

// =========================================================================
// 60fps ANIMATION LOOP (Auto-halted in summary phase -> 0% idle CPU/GPU!)
// =========================================================================
function startAnimLoop() {
  if (animId !== null || props.phase === 'summary') return
  lastFrameTime = performance.now()
  animId = requestAnimationFrame(animate)
}

function stopAnimLoop() {
  if (animId !== null) {
    cancelAnimationFrame(animId)
    animId = null
  }
}

function animate() {
  if (props.phase === 'summary') {
    animId = null
    return
  }
  animId = requestAnimationFrame(animate)
  const now = performance.now()
  const dt = Math.min(0.05, (now - lastFrameTime) / 1000)
  lastFrameTime = now

  breathPhase += dt * 1.65
  const webglActive = !webglHidden.value

  if (webglActive) {
    smoothPullTension += (targetPullTension - smoothPullTension) * Math.min(1, dt * 14)
    smoothTearVel *= Math.pow(0.05, dt)
    const targetHover = props.phase === 'pack' && hoverOnTearZone.value && !isDraggingTear.value ? 1.0 : 0.0
    smoothHoverTear += (targetHover - smoothHoverTear) * Math.min(1, dt * 9)

    const tSec = now * 0.001
    ;[sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat].forEach((m) => {
      if (!m) return
      m.uniforms.uTime.value = tSec
      m.uniforms.uPullTension.value = smoothPullTension
      m.uniforms.uTearVel.value = smoothTearVel
      m.uniforms.uHoverTear.value = smoothHoverTear
    })
    if (cardFrontMat) {
      cardFrontMat.uniforms.uTime.value = tSec
      if (cardGroup && cardGroup.visible) {
        cardFrontMat.uniforms.uTilt.value.set(cardGroup.rotation.x, cardGroup.rotation.y)
        cardFrontMat.uniforms.uLightPos.value.set(
          0.5 + Math.sin(cardGroup.rotation.y * 1.4 + tSec * 0.9) * 0.34,
          0.42 + Math.cos(cardGroup.rotation.y * 0.9 + tSec * 0.7) * 0.24
        )
        cardFrontMat.uniforms.uHyp.value = 0.72
      }
    }

    // Subtle architectural resting 3D showcase rock on sealed 5-card booster pack (supports both Front & Back inspection!)
    if (
      props.phase === 'pack' &&
      !isPackEntering &&
      !isDraggingTear.value &&
      !isDraggingPack.value &&
      !autoRipTween &&
      now - lastPackPointerAt > 1150
    ) {
      const baseRy = packFlippedBack.value ? Math.PI - 0.08 : -0.14
      packSprings.setTargets({
        ry: baseRy + Math.sin(tSec * 0.68) * 0.14,
        rx: 0.022 + Math.cos(tSec * 0.54) * 0.022,
        rz: -0.008 + Math.sin(tSec * 0.42) * 0.009,
        tx: 0,
        ty: 0
      })
    }

    if (camera) {
      const camZ = baseCamZ + camRig.dollyZ
      if (shakeIntensity > 0.0005) {
        camera.position.x = (Math.random() - 0.5) * shakeIntensity * 2.1
        camera.position.y = (Math.random() - 0.5) * shakeIntensity * 2.1
        camera.position.z = camZ
        shakeIntensity *= Math.pow(0.04, dt)
      } else {
        camera.position.set(0, 0, camZ)
      }
    }

    const breathY = Math.sin(breathPhase) * 0.038

    // Animate 3D Rotating Celestial Astrolabe Altar Rings behind the pack & during emergence!
    if (altarGroup && altarGroup.visible) {
      const s = altarState.scale * matchedPackScale * (1 + Math.sin(breathPhase * 0.8) * 0.015)
      altarGroup.scale.setScalar(s)
      const tearBoost = props.phase === 'pack' ? 1 + tearProgress.value * 4.5 : altarState.spinMul
      if (altarOuterRing) altarOuterRing.rotation.z += dt * 0.18 * tearBoost
      if (altarMidRing) altarMidRing.rotation.z -= dt * 0.28 * tearBoost
      if (altarInnerRing) altarInnerRing.rotation.z += dt * 0.42 * tearBoost
      const op = props.phase === 'pack' && !isPackEntering ? 0.32 + tearProgress.value * 0.35 : altarState.opacity
      if (altarOuterMat) altarOuterMat.opacity = op
      if (altarMidMat) altarMidMat.opacity = op * 0.82
      if (altarInnerMat) altarInnerMat.opacity = op * 0.68
    }

    if (packRootGroup && packRootGroup.visible) {
      const idleFloat = props.phase === 'pack' && !isPackEntering && !isDraggingTear.value && !isDraggingPack.value ? breathY : 0
      packRootGroup.position.set(pState.tx, pState.ty + idleFloat + packIntro.yOffset, packIntro.zOffset)
      packRootGroup.rotation.set(pState.rx, pState.ry, pState.rz)
      packRootGroup.scale.setScalar(matchedPackScale * packIntro.scaleMul)

      if (capVel.active && capGroup) {
        capVel.age += dt
        const drag = Math.pow(0.30, dt)
        capVel.x *= drag
        capVel.z *= drag
        const flutterX = Math.sin(capVel.age * 13.5) * 0.65
        capGroup.position.x += (capVel.x + flutterX) * dt
        capGroup.position.y += capVel.y * dt
        capGroup.position.z += capVel.z * dt
        capVel.y = Math.max(-5.8, capVel.y - 6.6 * dt)
        capGroup.rotation.x += capVel.rx * dt
        capGroup.rotation.y += capVel.ry * dt
        capGroup.rotation.z += (capVel.rz + Math.cos(capVel.age * 11.0) * 1.4) * dt
        if (capGroup.position.y < -6.5) {
          capGroup.visible = false
          capVel.active = false
        }
      }

      if (sleeveDrop.active && sleeveGroup) {
        sleeveDrop.y += sleeveDrop.vy * dt
        sleeveDrop.vy -= 13.5 * dt
        if (sleeveDrop.y < -2.65) {
          sleeveDrop.opacity = Math.max(0, sleeveDrop.opacity - dt * 2.8)
        }
        sleeveGroup.position.y = sleeveDrop.y
        sleeveGroup.rotation.x = 0
        updatePackUniforms(undefined, undefined, undefined, undefined, sleeveDrop.opacity)
        if (sleeveDrop.opacity <= 0.01 || sleeveDrop.y < -6.5) {
          sleeveGroup.visible = false
          sleeveDrop.active = false
        }
      }
    }

    if (sparkPositions && tearSparksPoints) {
      let anySpark = false
      for (let i = 0; i < SPARK_COUNT; i++) {
        if (sparkLife[i] > 0) {
          anySpark = true
          sparkLife[i] -= dt * 1.42
          sparkPositions[i * 3] += sparkVels[i * 3] * dt
          sparkPositions[i * 3 + 1] += sparkVels[i * 3 + 1] * dt
          sparkPositions[i * 3 + 2] += sparkVels[i * 3 + 2] * dt
          sparkVels[i * 3 + 1] -= 4.9 * dt
          if (sparkLife[i] <= 0) sparkPositions[i * 3 + 1] = -99
        }
      }
      if (anySpark) tearSparksPoints.geometry.attributes.position.needsUpdate = true
    }

    if (burstPositions && burstPoints) {
      let anyBurst = false
      for (let i = 0; i < BURST_COUNT; i++) {
        if (burstLife[i] > 0) {
          anyBurst = true
          burstLife[i] -= dt * 0.9
          burstPositions[i * 3] += burstVels[i * 3] * dt
          burstPositions[i * 3 + 1] += burstVels[i * 3 + 1] * dt
          burstPositions[i * 3 + 2] += burstVels[i * 3 + 2] * dt
          burstVels[i * 3] *= Math.pow(0.28, dt)
          burstVels[i * 3 + 1] = burstVels[i * 3 + 1] * Math.pow(0.35, dt) - 1.4 * dt
          if (burstLife[i] <= 0) burstPositions[i * 3 + 1] = -99
        }
      }
      if (anyBurst) burstPoints.geometry.attributes.position.needsUpdate = true
    }
  }

  const breathY = Math.sin(breathPhase) * 0.038

  // Continuously damped ground shadow
  if (props.phase !== 'summary') {
    const vh = window.innerHeight || 800
    const vw = window.innerWidth || 1280
    const ch = Math.min(326, vw * 0.76, vh * 0.445) * 1.4
    const ph = Math.min(476, vh * 0.62, vw * 1.18)

    let tShadow
    if (domCardActive.value && !isHandingOff) {
      const lift = Math.max(0.35, 1.0 - Math.abs(cState.value.ty) / 260)
      tShadow = {
        x: cState.value.tx * 0.45,
        yOffsetPx: ch * 0.565,
        scale: 0.92 * lift * cState.value.scale,
        opacity: cState.value.opacity * lift * (isFlyingOut.value ? 0.14 : 0.92)
      }
    } else if (cardGroup && cardGroup.visible) {
      const liftFactor = Math.max(0, cardGroup.position.y)
      const relScale = matchedCardScale > 0 ? cardGroup.scale.x / matchedCardScale : 1
      tShadow = {
        x: cardGroup.position.x * 95,
        yOffsetPx: ch * 0.565,
        scale: Math.max(0.46, 0.92 - liftFactor * 0.19) * relScale,
        opacity: Math.max(0.30, 0.92 - liftFactor * 0.24)
      }
    } else {
      const activeDrop = sleeveDrop.active ? sleeveDrop.opacity : 1
      const rotShrink = 1 - Math.min(0.22, Math.abs(Math.sin(pState.ry)) * 0.20)
      const introScale = packIntro.scaleMul
      const introOp = packIntro.opacity
      tShadow = {
        x: pState.tx * 48,
        yOffsetPx: ph * 0.538,
        scale: (1.0 - breathY * 0.65) * rotShrink * introScale,
        opacity: 0.94 * activeDrop * introOp
      }
    }

    const damp = 1 - Math.exp(-dt * 11.5)
    shadowCur.x += (tShadow.x - shadowCur.x) * damp
    shadowCur.yOffsetPx += (tShadow.yOffsetPx - shadowCur.yOffsetPx) * damp
    shadowCur.scale += (tShadow.scale - shadowCur.scale) * damp
    shadowCur.opacity += (tShadow.opacity - shadowCur.opacity) * damp

    const el = groundShadowRef.value
    if (
      el &&
      (Math.abs(shadowCur.x - shadowApplied.x) > 0.15 ||
        Math.abs(shadowCur.yOffsetPx - shadowApplied.yOffsetPx) > 0.15 ||
        Math.abs(shadowCur.scale - shadowApplied.scale) > 0.002 ||
        Math.abs(shadowCur.opacity - shadowApplied.opacity) > 0.004)
    ) {
      shadowApplied.x = shadowCur.x
      shadowApplied.yOffsetPx = shadowCur.yOffsetPx
      shadowApplied.scale = shadowCur.scale
      shadowApplied.opacity = shadowCur.opacity
      el.style.opacity = shadowCur.opacity.toFixed(3)
      el.style.transform = `translate3d(${shadowCur.x.toFixed(1)}px, ${shadowCur.yOffsetPx.toFixed(1)}px, 0) scale(${shadowCur.scale.toFixed(3)})`
    }
  }

  // Smoothly ramped hands-free automatic Lissajous showcase orbit ("自动赏光")
  if (
    (props.phase === 'stack' || props.phase === 'inspect') &&
    domCardActive.value &&
    !isHandingOff &&
    !isDraggingCard.value &&
    !isFlyingOut.value
  ) {
    if (now - lastCardPointerAt > 1500) {
      if (!props.flipped) {
        const sinceHandoff = Math.max(0, (now - handoffDoneAt) / 1100)
        const orbitBlend = Math.min(1, sinceHandoff * sinceHandoff * (3 - 2 * Math.min(1, sinceHandoff)))
        const t = (now - handoffDoneAt) * 0.00112
        const targetRy = Math.sin(t) * 16.5 * orbitBlend
        const targetRx = Math.sin(t * 0.78) * 9.5 * orbitBlend
        const px = 50 + Math.sin(t) * 38 * orbitBlend
        const py = 50 - Math.sin(t * 0.78) * 34 * orbitBlend
        const hyp = Math.max(0.22, Math.min(1, Math.hypot((px - 50) / 50, (py - 50) / 50)))
        cardSprings.setTargets({
          ry: targetRy,
          rx: targetRx,
          rz: 0,
          tx: Math.sin(t) * 5.0 * orbitBlend,
          ty: Math.sin(t * 0.78) * 3.4 * orbitBlend,
          scale: 1,
          px,
          py,
          hyp
        })
      } else {
        cardSprings.setTargets({ rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, scale: 1, px: 50, py: 50, hyp: 0 })
      }
    }
  }

  if (renderer && scene && camera && !webglHidden.value && props.phase !== 'summary') {
    renderer.render(scene, camera)
  }
}

const cardRootStyle = computed(() => {
  const c = cState.value
  const totalRy = c.ry + c.flipY
  const sx = (-c.ry * 1.25).toFixed(1)
  const sy = (24 + c.rx * 1.1).toFixed(1)
  return {
    '--px': c.px.toFixed(2),
    '--py': c.py.toFixed(2),
    '--hyp': Math.max(0, Math.min(1, c.hyp)).toFixed(3),
    '--sx': `${sx}px`,
    '--sy': `${sy}px`,
    ...(c.opacity < 0.999 ? { opacity: c.opacity.toFixed(3) } : {}),
    transform: `translate3d(${c.tx.toFixed(1)}px, ${c.ty.toFixed(1)}px, ${c.tz.toFixed(1)}px) rotateX(${c.rx.toFixed(2)}deg) rotateY(${totalRy.toFixed(2)}deg) rotateZ(${c.rz.toFixed(2)}deg) scale3d(${c.scale.toFixed(3)}, ${c.scale.toFixed(3)}, ${c.scale.toFixed(3)})`
  }
})

watch(
  () => [props.phase, props.activeIndex],
  ([nextPhase, idx]) => {
    // Immediately pre-warm the card directly underneath (idx + 1) as soon as we enter/advance in stack!
    if (nextPhase === 'stack' && props.cards?.[idx + 1]) {
      prefetchCollectorCardTextures(props.cards[idx + 1], props.activeStyle)
    }
  }
)

watch(
  () => props.phase,
  (next) => {
    if (next === 'emerging') {
      startAnimLoop()
      runCardEmergenceChoreography()
    } else if (next === 'pack') {
      resetToSealedPack()
      startAnimLoop()
    } else if (next === 'summary') {
      emergeTl?.kill()
      handoffTween?.kill()
      isHandingOff = false
      domCardActive.value = false
      webglHidden.value = true
      stopAnimLoop()
    } else if (next === 'inspect') {
      isHandingOff = false
      webglHidden.value = true
      domCardActive.value = true
      shadowApplied.x = -999
      cState.value = { tx: 0, ty: 0, tz: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, opacity: 1, px: 50, py: 50, hyp: 0.24 }
      cardSprings.snapAll({ tx: 0, ty: 18, rx: 4, ry: 0, rz: 0, flipY: 0, scale: 0.94, px: 50, py: 50, hyp: 0.24 })
      cardSprings.setTargets({ tx: 0, ty: 0, rx: 0, ry: 0, rz: 0, flipY: 0, scale: 1, px: 50, py: 50, hyp: 0.24 })
      handoffDoneAt = performance.now()
      lastCardPointerAt = 0
      startAnimLoop()
    } else {
      startAnimLoop()
    }
  }
)

watch(
  () => props.flipped,
  (val) => {
    cardSprings.setTargets({ flipY: val ? 180 : 0 })
    if (val) {
      cardSprings.setTargets({ rx: 0, ry: 0, rz: 0, tx: 0, ty: 0, hyp: 0 })
    }
  }
)

watch(
  () => props.cards,
  () => {
    refreshFirstCardTexture()
  },
  { deep: false }
)

onMounted(() => {
  initThreeStage()
})

onUnmounted(() => {
  stopAnimLoop()
  cancelPendingPrefetch()
  autoRipTween?.kill()
  packEntranceTl?.kill()
  emergeTl?.kill()
  handoffTween?.kill()
  outgoingTween?.kill()
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('pointermove', onWindowTearMove)
  window.removeEventListener('pointerup', onWindowTearUp)
  window.removeEventListener('pointermove', onWindowPackDrag)
  window.removeEventListener('pointerup', onWindowPackRelease)
  window.removeEventListener('pointermove', onWindowCardDrag)
  window.removeEventListener('pointerup', onWindowCardRelease)
  packSprings.destroy()
  cardSprings.destroy()

  if (packTexPair) {
    packTexPair.albedoMap.dispose()
    packTexPair.foilMaskMap.dispose()
    packTexPair.backAlbedoMap.dispose()
    packTexPair.backFoilMaskMap?.dispose()
  }
  if (currentCardTextures) {
    currentCardTextures.frontAlbedo.dispose()
    currentCardTextures.frontFoilMask.dispose()
    currentCardTextures.frontFlowMap?.dispose()
    currentCardTextures.backAlbedo.dispose()
  }
  disposableGeos.forEach((g) => g.dispose())
  disposableMats.forEach((m) => m.dispose())
  disposableTexs.forEach((t) => t.dispose())
  renderer?.dispose()
  if (renderer?.domElement?.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement)
  }
})

defineExpose({ playFlyOutTransition, resetToSealedPack, skipEmergence, openPackQuick, advanceNextCard, togglePackBack })
</script>

<style scoped>
.hybrid-stage {
  --cw: min(326px, 76vw, 44.5vh);
  --ch: calc(var(--cw) * 1.4);

  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;
  user-select: none;
  -webkit-user-select: none;
  touch-action: none;
}

.hybrid-stage.stage-passthrough {
  pointer-events: none;
}

.cursor-grab {
  cursor: grab;
}

.cursor-grabbing {
  cursor: grabbing;
}

.cursor-tear {
  cursor: ew-resize;
}

.ground-shadow {
  position: absolute;
  left: 50%;
  top: 50%;
  width: min(334px, 70vw);
  height: 62px;
  margin: -31px 0 0 calc(min(334px, 70vw) * -0.5);
  border-radius: 50%;
  background: radial-gradient(
    closest-side,
    rgba(34, 26, 14, 0.24) 0%,
    rgba(34, 26, 14, 0.14) 46%,
    rgba(34, 26, 14, 0.04) 76%,
    transparent 100%
  );
  pointer-events: none;
  will-change: transform, opacity;
  z-index: 1;
}

.webgl-canvas-host {
  position: absolute;
  inset: 0;
  z-index: 2;
}

.webgl-canvas-host.webgl-hidden {
  opacity: 0;
  pointer-events: none;
}

.retina-card-layer {
  position: absolute;
  inset: 0;
  z-index: 3;
  perspective: 1400px;
  perspective-origin: 50% 50%;
  pointer-events: none;
}

/* Remaining Cards Physically Peeking Underneath Active Card in 5-Card Stack */
.deck-under-card {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--cw);
  height: var(--ch);
  margin: calc(var(--ch) / -2) 0 0 calc(var(--cw) / -2);
  border-radius: calc(var(--cw) * 0.052);
  background: var(--card-frame);
  box-shadow:
    inset 0 0 0 1px rgba(24, 18, 12, 0.14),
    0 14px 28px -12px rgba(24, 18, 38, 0.34);
  pointer-events: none;
  overflow: hidden;
  transition: transform 0.36s cubic-bezier(0.22, 1, 0.36, 1);
}

.under-card-inner {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  overflow: hidden;
  opacity: 0.92;
}

.under-card-inner img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

/* Sculpted metallic border frame for deeper peeking cards (depth >= 2) */
.under-metallic-frame {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  box-sizing: border-box;
}

.under-metallic-frame.umf-R {
  border: calc(var(--cw) * 0.029) solid #be7946;
  box-shadow:
    inset 0 0 0 1.5px rgba(246, 208, 170, 0.85),
    inset 0 0 0 4px rgba(54, 24, 6, 0.42);
}

.under-metallic-frame.umf-SR {
  border: calc(var(--cw) * 0.031) solid #88b2e4;
  box-shadow:
    inset 0 0 0 1.5px rgba(238, 248, 255, 0.92),
    inset 0 0 0 4px rgba(20, 44, 88, 0.56);
}

.under-metallic-frame.umf-SSR {
  border: calc(var(--cw) * 0.032) solid #e4aa32;
  box-shadow:
    inset 0 0 0 1.5px rgba(255, 246, 200, 0.94),
    inset 0 0 0 4px rgba(96, 56, 4, 0.46);
}

.under-edge-gleam {
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
}

.under-rarity-SSR .under-edge-gleam {
  box-shadow: inset 0 0 0 2.5px rgba(255, 240, 175, 0.92), 0 0 18px rgba(245, 184, 50, 0.45);
}

.under-rarity-SR .under-edge-gleam {
  box-shadow: inset 0 0 0 2px rgba(147, 206, 255, 0.82), 0 0 14px rgba(59, 130, 246, 0.34);
}

/* Outgoing Swiped Card Flight Clone */
.outgoing-swipe-card {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--cw);
  height: var(--ch);
  margin: calc(var(--ch) / -2) 0 0 calc(var(--cw) / -2);
  z-index: 30;
  pointer-events: none;
  will-change: transform, opacity;
}

.outgoing-snap-fallback,
.outgoing-snap-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.stage-holo-card {
  position: absolute;
  left: 50%;
  top: 50%;
  width: var(--cw);
  height: var(--ch);
  margin: calc(var(--ch) / -2) 0 0 calc(var(--cw) / -2);
  z-index: 20;
  transform-style: preserve-3d;
  will-change: transform;
  pointer-events: auto;
  cursor: pointer;
  --px: 50;
  --py: 50;
  --hyp: 0.24;
  --sx: 0px;
  --sy: 24px;
}

.stage-holo-card:active {
  cursor: grabbing;
}

/* Harmonized Luxury Bronze (R) / Sterling Silver (SR) / 24K Imperial Gold (SSR) Card Slabs */
.card-tier-R {
  --card-frame: linear-gradient(150deg, #d89b66 0%, #a56436 52%, #7d4520 100%);
  --card-ink: #2b180a;
  --card-edge: #b07244;
}

.card-tier-SR {
  --card-frame: linear-gradient(148deg, #f2f9ff 0%, #b4d4f6 48%, #77a2d6 100%);
  --card-ink: #122640;
  --card-edge: #90b8e4;
}

.card-tier-SSR {
  --card-frame: linear-gradient(135deg, #fff2c2 0%, #e4aa32 24%, #fff8dc 50%, #c88918 76%, #fae08c 100%);
  --card-ink: #342100;
  --card-edge: #d99e24;
}

/* 4 Stacked Physical Metallic Slab Layers */
.card-slab {
  position: absolute;
  inset: 0;
  border-radius: calc(var(--cw) * 0.052);
  background: var(--card-edge);
  pointer-events: none;
}

.slab-1 { transform: translateZ(-1.6px); }
.slab-2 { transform: translateZ(-3.2px); }
.slab-3 { transform: translateZ(-4.8px); }
.slab-4 {
  transform: translateZ(-6.4px);
  box-shadow:
    var(--sx) var(--sy) 44px -14px rgba(24, 18, 38, 0.44),
    0 8px 18px -6px rgba(24, 18, 38, 0.16);
}

.card-tier-SR .slab-4 {
  box-shadow:
    var(--sx) var(--sy) 50px -12px rgba(20, 56, 124, 0.48),
    0 0 0 1px rgba(196, 228, 255, 0.72),
    0 0 34px -6px rgba(72, 148, 255, 0.44),
    0 10px 22px -6px rgba(16, 42, 92, 0.24);
}

.card-tier-SSR .slab-4 {
  box-shadow:
    var(--sx) var(--sy) 52px -12px rgba(152, 96, 8, 0.50),
    0 0 0 1px rgba(255, 236, 158, 0.82),
    0 0 38px -6px rgba(246, 188, 42, 0.48),
    0 10px 22px -6px rgba(114, 70, 6, 0.24);
}

.card-face {
  position: absolute;
  inset: 0;
  border-radius: calc(var(--cw) * 0.052);
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
  isolation: isolate;
}

.card-face-front {
  transform: rotateY(0deg) translateZ(1px);
  background: var(--card-frame);
  color: var(--card-ink);
}

.card-face-back {
  transform: rotateY(180deg) translateZ(7.2px);
  background: #faf6ed;
  color: #1c1a17;
  box-shadow:
    inset 0 0 0 1px rgba(42, 34, 22, 0.12),
    0 20px 44px -14px rgba(24, 18, 38, 0.34);
}

.face-back-hidden {
  opacity: 0 !important;
  visibility: hidden !important;
  pointer-events: none !important;
}

.card-art-win {
  position: absolute;
  left: 4.2%;
  right: 4.2%;
  top: 3.4%;
  bottom: 14.4%;
  border-radius: calc(var(--cw) * 0.036);
  overflow: hidden;
  background: #e9e4d9;
  box-shadow:
    inset 0 2px 6px rgba(0, 0, 0, 0.32),
    inset 0 0 0 1px rgba(0, 0, 0, 0.12);
}

.card-tier-SSR .card-art-win {
  box-shadow:
    inset 0 2px 6px rgba(58, 34, 0, 0.35),
    inset 0 0 0 1.5px rgba(255, 246, 210, 0.65);
}

.card-art-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.card-footer-band {
  position: absolute;
  left: 5.5%;
  right: 5.5%;
  bottom: 0;
  height: 14.4%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.card-place-name {
  font-family: var(--font-display);
  font-size: calc(var(--cw) * 0.064);
  font-weight: 700;
  letter-spacing: 0.04em;
  line-height: 1.1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.card-tier-mark {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: calc(var(--cw) * 0.014) calc(var(--cw) * 0.028);
  border-radius: 999px;
  font-family: var(--font-mono);
  font-size: calc(var(--cw) * 0.034);
  font-weight: 700;
  letter-spacing: 0.08em;
  flex-shrink: 0;
}

.mark-R {
  background: rgba(24, 22, 18, 0.08);
  color: #46423a;
}

.mark-SR {
  background: rgba(160, 212, 255, 0.16);
  color: #c8e6ff;
  border: 1px solid rgba(160, 212, 255, 0.3);
}

.mark-SSR {
  background: rgba(56, 36, 0, 0.14);
  color: #3a2400;
  border: 1px solid rgba(56, 36, 0, 0.22);
}

/* Back Face: Tiered Museum-Grade Archival Collector Certificate */
.postcard-inner {
  position: relative;
  width: 100%;
  height: 100%;
  padding: 22px 24px 20px;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background:
    radial-gradient(circle at 22% 16%, rgba(255, 255, 255, 0.78), transparent 56%),
    linear-gradient(180deg, #fcf9f2 0%, #f3ece0 100%);
}

.card-tier-SR .postcard-inner {
  background:
    radial-gradient(circle at 22% 14%, rgba(255, 255, 255, 0.90), transparent 56%),
    linear-gradient(168deg, #f6faff 0%, #eaf2fc 52%, #d8e6f8 100%);
}

.card-tier-SSR .postcard-inner {
  background:
    radial-gradient(circle at 22% 14%, rgba(255, 252, 236, 0.90), transparent 56%),
    linear-gradient(168deg, #fefcf3 0%, #f7edd4 56%, #eddcb7 100%);
}

.pc-border-frame {
  position: absolute;
  inset: 10px;
  border-radius: 11px;
  border: 1px solid rgba(154, 122, 66, 0.34);
  pointer-events: none;
}

.card-tier-SR .pc-border-frame {
  border: 1.4px solid rgba(40, 88, 164, 0.46);
}

.card-tier-SSR .pc-border-frame {
  border: 1.4px solid rgba(178, 128, 32, 0.50);
}

.pc-border-inner {
  position: absolute;
  inset: 14px;
  border-radius: 8px;
  border: 1px solid rgba(154, 122, 66, 0.14);
  pointer-events: none;
}

.card-tier-SR .pc-border-inner {
  border-color: rgba(58, 110, 192, 0.24);
}

.card-tier-SSR .pc-border-inner {
  border-color: rgba(186, 136, 38, 0.24);
}

.card-tier-SR .pc-brand,
.card-tier-SR .pc-title {
  color: #13223b;
}

.card-tier-SR .pc-center-emblem,
.card-tier-SR .pc-ornament {
  color: rgba(38, 88, 166, 0.78);
}

.card-tier-SR .pc-ornament span {
  background: linear-gradient(90deg, transparent, rgba(42, 92, 172, 0.52), transparent);
}

.card-tier-SR .pc-region-line {
  color: #3a5275;
}

.card-tier-SR .pc-stamp {
  border-color: rgba(48, 94, 168, 0.44);
}

.card-tier-SR .pc-serial {
  color: rgba(36, 62, 102, 0.70);
}

.pc-top-row {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 10px;
  padding: 4px 2px 0;
}

.pc-brand {
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 17px;
  color: #1a1713;
  letter-spacing: 0.18em;
}

.pc-stamp-cluster {
  position: relative;
  display: flex;
  align-items: center;
}

.pc-stamp {
  width: 56px;
  height: 68px;
  padding: 3px;
  background: #ffffff;
  border: 1px dashed rgba(118, 92, 54, 0.36);
  border-radius: 3px;
  box-shadow: 0 3px 8px rgba(30, 24, 14, 0.1);
}

.pc-stamp img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.pc-center-body {
  text-align: center;
  padding: 0 12px;
}

.pc-center-emblem {
  font-size: 13px;
  color: rgba(168, 126, 56, 0.72);
  margin-bottom: 12px;
}

.pc-title {
  margin: 0;
  font-family: var(--font-display);
  font-size: 28px;
  font-weight: 400;
  color: #181612;
  letter-spacing: 0.12em;
  line-height: 1.28;
}

.pc-ornament {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  margin: 18px 0 16px;
  color: rgba(154, 118, 56, 0.68);
  font-size: 9px;
}

.pc-ornament span {
  width: 48px;
  height: 1px;
  background: linear-gradient(90deg, transparent, rgba(154, 118, 56, 0.46), transparent);
}

.pc-region-line {
  font-family: var(--font-display);
  font-size: 15.5px;
  color: #5b5346;
  letter-spacing: 0.14em;
}

.pc-bottom-meta {
  text-align: center;
  padding-bottom: 6px;
}

.pc-hallmark {
  font-family: var(--font-display);
  font-size: 14px;
  font-weight: 400;
  letter-spacing: 0.16em;
}

.hm-SSR { color: #a66f14; }
.hm-SR { color: #2d5894; }
.hm-R { color: #8c5228; }

.pc-serial {
  font-family: var(--font-en-display);
  font-size: 11px;
  font-weight: 600;
  color: rgba(68, 60, 48, 0.68);
  margin-top: 8px;
  letter-spacing: 0.18em;
}
</style>

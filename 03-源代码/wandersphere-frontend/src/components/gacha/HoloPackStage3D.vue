<template>
  <div
    ref="canvasHostRef"
    class="stage3d-host"
    :class="{
      'cursor-tear': phase === 'pack' && hoverOnTearZone && !isDraggingPack,
      'cursor-grab': (phase === 'pack' && !hoverOnTearZone && !isDraggingPack) || (phase === 'revealed' && !isDraggingCard),
      'cursor-grabbing': isDraggingCard || isDraggingTear || isDraggingPack
    }"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointerleave="onPointerLeave"
  >
    <!-- Live tear progress subtle HUD indicator only while tearing -->
    <Transition name="fade-fast">
      <div v-if="phase === 'pack' && tearProgress > 0.02 && tearProgress < 0.99" class="tear-progress-hud">
        <div class="tph-bar">
          <div class="tph-fill" :style="{ width: `${Math.round(tearProgress * 100)}%` }"></div>
        </div>
        <span>{{ Math.round(tearProgress * 100) }}%</span>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import gsap from 'gsap'
import { SpringGroup } from '../../utils/springPhysics'
import { createFoilPackMaterial, createHoloCardMaterial, createPostcardBackMaterial } from '../../utils/foilShaders'
import { buildCardTextures, buildPackTextures } from '../../utils/cardTextureBuilder'
import { ambientAudio } from '../../utils/ambientAudio'
import { CARD_PACKS } from '../../data/landmarks'

const props = defineProps({
  pack: { type: Object, required: true },
  drawnPlace: { type: Object, required: true },
  activeStyle: { type: String, default: 'watercolor' },
  note: { type: String, default: '' },
  phase: { type: String, default: 'pack' }, // 'pack' | 'emerging' | 'revealed'
  flipped: { type: Boolean, default: false },
  autoShowcase: { type: Boolean, default: false }
})

const emit = defineEmits([
  'tear-complete',
  'charge-start',
  'charge-pulse',
  'burst-climax',
  'star-ignite',
  'confetti-blizzard',
  'emerge-done',
  'update:flipped',
  'update:autoShowcase'
])

const canvasHostRef = ref(null)
const hoverOnTearZone = ref(false)
const isDraggingTear = ref(false)
const isDraggingPack = ref(false)
const isDraggingCard = ref(false)
const tearProgress = ref(0)

// Three.js core objects
let scene, camera, renderer, pmremEnvRT
let packRootGroup, sleeveGroup, capGroup, cardGroup
let sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat
let cardFrontMesh, cardBackMesh, cardEdgeMesh, cardFrontMat, cardBackMat, cardEdgeMat
let shadowMesh, tearSparksPoints, tearSparksMat
let auraMesh, auraMat, ring1Mesh, ring1Mat, ring2Mesh, ring2Mat
let burstPoints, burstMat, burstPositions, burstVels, burstLife
const BURST_COUNT = 96
let sparkPositions, sparkVels, sparkLife, sparkCursor = 0
const SPARK_COUNT = 54
let animFrameId = null
let raycaster = new THREE.Raycaster()
let ndc = new THREE.Vector2()

// Texture & resource lifecycle tracking
let packTexCache = new Map()
let currentCardTextures = null
let lastRenderedCardKey = ''
let disposableGeos = []
let disposableMats = []
let disposableTexs = []

// Physics states
let capVel = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, active: false }
let sleeveDrop = { y: 0, vy: 0, rx: 0, rz: 0, opacity: 1, active: false }
let isFlyingOut = false
let shakeIntensity = 0
let baseCamZ = 10.6
let pullTension = 0
let targetPullTension = 0
let smoothTearVel = 0
let lastCardPointerAt = 0
let lastFrameTime = performance.now()
let autoRipTween = null
let emergeTl = null

// Pointer tracking
let dragStart = { x: 0, y: 0, time: 0 }
let lastPointer = { x: 0, y: 0 }
let cardDragVelocityX = 0
let packDragVelocityX = 0
let tearDragVelocity = 0
let tearStartProgress = 0

// Real critically-weighted damped spring physics for pack & card inertia
const packSprings = new SpringGroup({
  rx: { initial: 0.04, stiffness: 120, damping: 16, mass: 1.4 },
  ry: { initial: -0.06, stiffness: 120, damping: 16, mass: 1.4 },
  rz: { initial: 0, stiffness: 135, damping: 16, mass: 1.3 },
  tx: { initial: 0, stiffness: 155, damping: 18, mass: 1.25 },
  ty: { initial: 0, stiffness: 155, damping: 18, mass: 1.25 }
})

const cardSprings = new SpringGroup({
  rx: { initial: 0, stiffness: 135, damping: 17, mass: 1.35 },
  ry: { initial: 0, stiffness: 135, damping: 17, mass: 1.35 },
  flipY: { initial: 0, stiffness: 112, damping: 17, mass: 1.25 },
  tx: { initial: 0, stiffness: 165, damping: 19, mass: 1.2 },
  ty: { initial: 0, stiffness: 165, damping: 19, mass: 1.2 }
})

let pState = { rx: 0.04, ry: -0.06, rz: 0, tx: 0, ty: 0 }
let cState = { rx: 0, ry: 0, flipY: 0, tx: 0, ty: 0 }

packSprings.onUpdate((v) => {
  pState = v
})
cardSprings.onUpdate((v) => {
  cState = v
})

function createRoundedRectShape(w, h, r) {
  const shape = new THREE.Shape()
  const x = -w / 2
  const y = -h / 2
  shape.moveTo(x + r, y)
  shape.lineTo(x + w - r, y)
  shape.quadraticCurveTo(x + w, y, x + w, y + r)
  shape.lineTo(x + w, y + h - r)
  shape.quadraticCurveTo(x + w, y + h, x + w - r, y + h)
  shape.lineTo(x + r, y + h)
  shape.quadraticCurveTo(x, y + h, x, y + h - r)
  shape.lineTo(x, y + r)
  shape.quadraticCurveTo(x, y, x + r, y)
  return shape
}

function createNormalizedRoundedPlane(w, h, r) {
  const shape = createRoundedRectShape(w, h, r)
  const geo = new THREE.ShapeGeometry(shape, 18)
  const pos = geo.attributes.position
  const uv = geo.attributes.uv
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) + w / 2) / w, (pos.getY(i) + h / 2) / h)
  }
  uv.needsUpdate = true
  geo.computeVertexNormals()
  disposableGeos.push(geo)
  return geo
}

function createShadowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(128, 128, 12, 128, 128, 122)
  grad.addColorStop(0, 'rgba(12, 22, 36, 0.42)')
  grad.addColorStop(0.52, 'rgba(12, 22, 36, 0.16)')
  grad.addColorStop(1, 'rgba(12, 22, 36, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const tex = new THREE.CanvasTexture(canvas)
  disposableTexs.push(tex)
  return tex
}

function createSoftGlowTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 256
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(128, 128, 4, 128, 128, 126)
  grad.addColorStop(0, 'rgba(255, 255, 255, 0.92)')
  grad.addColorStop(0.28, 'rgba(255, 255, 255, 0.42)')
  grad.addColorStop(0.65, 'rgba(255, 255, 255, 0.08)')
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 256, 256)
  const tex = new THREE.CanvasTexture(canvas)
  disposableTexs.push(tex)
  return tex
}

function createParticleDotTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 64
  canvas.height = 64
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(32, 32, 1, 32, 32, 30)
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)')
  grad.addColorStop(0.35, 'rgba(255, 255, 255, 0.72)')
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(canvas)
  disposableTexs.push(tex)
  return tex
}

function getTierVfxProfile(rarity = 'SR') {
  if (rarity === 'SSR') {
    return {
      tierNum: 2.0,
      holoStrength: 1.15,
      cavityGlowHex: 0xffcf6e,
      cavityStrength: 1.35,
      sparkHex: 0xffe096,
      auraHex: 0xf6c462,
      auraPeak: 0.72,
      ringHex: 0xf7d27e,
      burstHex: 0xffe49c,
      burstCount: 92,
      rimHex: 0xf0c975,
      rimMetalness: 0.96,
      rimRoughness: 0.14,
      slabDepthScale: 1.38
    }
  }
  if (rarity === 'SR') {
    return {
      tierNum: 1.0,
      holoStrength: 0.85,
      cavityGlowHex: 0x7dc8ff,
      cavityStrength: 0.92,
      sparkHex: 0xaedcff,
      auraHex: 0x6ec0fa,
      auraPeak: 0.46,
      ringHex: 0x9cd5ff,
      burstHex: 0xc2e6ff,
      burstCount: 44,
      rimHex: 0x8ec4f2,
      rimMetalness: 0.90,
      rimRoughness: 0.20,
      slabDepthScale: 1.08
    }
  }
  return {
    tierNum: 0.0,
    holoStrength: 0.25,
    cavityGlowHex: 0xd0dce6,
    cavityStrength: 0.22,
    sparkHex: 0xdde5ec,
    auraHex: 0xc8d6e2,
    auraPeak: 0.14,
    ringHex: 0xc8d4de,
    burstHex: 0xd8e2ea,
    burstCount: 14,
    rimHex: 0xb5c0c4,
    rimMetalness: 0.65,
    rimRoughness: 0.36,
    slabDepthScale: 0.88
  }
}

async function getPackTexturePair(pack) {
  if (packTexCache.has(pack.id)) {
    return packTexCache.get(pack.id)
  }
  const pair = await buildPackTextures(pack)
  packTexCache.set(pack.id, pair)
  return pair
}

function computeResponsiveCameraZ(w, h) {
  // With the uncluttered single-row header & bottom dock, center stage has generous vertical room
  const shortBoost = h < 640 ? 1.15 : h < 780 ? 0.55 : 0.0
  const narrowBoost = w < 720 ? 0.35 : 0.0
  return 9.95 + shortBoost + narrowBoost
}

function initThreeStage() {
  const host = canvasHostRef.value
  if (!host) return

  const width = host.clientWidth || window.innerWidth
  const height = host.clientHeight || window.innerHeight

  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(32, width / height, 0.1, 100)
  baseCamZ = computeResponsiveCameraZ(width, height)
  camera.position.set(0, 0, baseCamZ)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 0.98
  host.appendChild(renderer.domElement)

  // Real PMREM Studio Softbox HDRI Environment so the beveled metallic 3D edge gleams physically!
  const pmrem = new THREE.PMREMGenerator(renderer)
  pmremEnvRT = pmrem.fromScene(new RoomEnvironment(), 0.04)
  scene.environment = pmremEnvRT.texture
  pmrem.dispose()

  // Calibrated Studio Lighting for Metallic Edge & Cotton Postcard Back
  const amb = new THREE.AmbientLight(0xf2f6fc, 0.55)
  scene.add(amb)

  const keyLight = new THREE.DirectionalLight(0xfff9f0, 1.35)
  keyLight.position.set(-3.8, 5.2, 6.4)
  scene.add(keyLight)

  const fillLight = new THREE.DirectionalLight(0xbcd8f5, 0.72)
  fillLight.position.set(4.5, -1.8, 5.0)
  scene.add(fillLight)

  const rimLight = new THREE.DirectionalLight(0xffffff, 0.65)
  rimLight.position.set(0.4, 5.0, -4.5)
  scene.add(rimLight)

  // Fine metallic foil tear micro-particles emitted right along the live jagged rip point!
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
    color: 0xe6eef8,
    map: dotTex,
    size: 0.085,
    transparent: true,
    opacity: 0.85,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  disposableGeos.push(sparkGeo)
  disposableMats.push(tearSparksMat)
  tearSparksPoints = new THREE.Points(sparkGeo, tearSparksMat)
  scene.add(tearSparksPoints)

  // === TIERED OPENING VFX: RADIANT AURA + DUAL SHOCKWAVE RINGS + FLOATING MOTES ===
  const glowTex = createSoftGlowTexture()
  const auraGeo = new THREE.PlaneGeometry(5.6, 5.6)
  auraMat = new THREE.MeshBasicMaterial({
    map: glowTex,
    color: 0xf6c462,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  disposableGeos.push(auraGeo)
  disposableMats.push(auraMat)
  auraMesh = new THREE.Mesh(auraGeo, auraMat)
  auraMesh.position.set(0, 0.45, -0.45)
  auraMesh.visible = false
  scene.add(auraMesh)

  const ringGeo = new THREE.RingGeometry(0.94, 1.0, 64)
  disposableGeos.push(ringGeo)
  ring1Mat = new THREE.MeshBasicMaterial({
    color: 0xf7d27e,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  ring2Mat = new THREE.MeshBasicMaterial({
    color: 0xfff0c2,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  disposableMats.push(ring1Mat, ring2Mat)
  ring1Mesh = new THREE.Mesh(ringGeo, ring1Mat)
  ring2Mesh = new THREE.Mesh(ringGeo, ring2Mat)
  ring1Mesh.position.set(0, 0.35, -0.22)
  ring2Mesh.position.set(0, 0.35, -0.25)
  ring1Mesh.visible = false
  ring2Mesh.visible = false
  scene.add(ring1Mesh, ring2Mesh)

  // Celebratory rising foil motes / stardust burst (distinct count, size & color for R / SR / SSR)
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
    color: 0xffe49c,
    map: dotTex,
    size: 0.11,
    transparent: true,
    opacity: 0.92,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  })
  disposableGeos.push(burstGeo)
  disposableMats.push(burstMat)
  burstPoints = new THREE.Points(burstGeo, burstMat)
  scene.add(burstPoints)

  // Soft studio contact shadow floating behind pack/card
  const shadowGeo = new THREE.PlaneGeometry(3.8, 4.9)
  const shadowTex = createShadowTexture()
  const shadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    depthWrite: false,
    opacity: 0.75
  })
  disposableGeos.push(shadowGeo)
  disposableMats.push(shadowMat)
  shadowMesh = new THREE.Mesh(shadowGeo, shadowMat)
  shadowMesh.position.set(0.15, -0.32, -1.2)
  scene.add(shadowMesh)

  // === BUILD 3D DEFORMABLE PILLOWED FOIL PACK ===
  packRootGroup = new THREE.Group()
  sleeveGroup = new THREE.Group()
  capGroup = new THREE.Group()
  packRootGroup.add(sleeveGroup)
  packRootGroup.add(capGroup)
  scene.add(packRootGroup)

  const packGeo = new THREE.PlaneGeometry(2.56, 3.84, 112, 168)
  disposableGeos.push(packGeo)

  const placeholderPackTex = new THREE.DataTexture(new Uint8Array([48, 62, 92, 255]), 1, 1)
  placeholderPackTex.needsUpdate = true
  disposableTexs.push(placeholderPackTex)
  const accent = props.pack.accentColor || '#ffe091'

  sleeveFrontMat = createFoilPackMaterial({ albedoMap: placeholderPackTex, foilMaskMap: placeholderPackTex, isCap: false, isBack: false, accentHex: accent })
  sleeveBackMat = createFoilPackMaterial({ albedoMap: placeholderPackTex, foilMaskMap: placeholderPackTex, isCap: false, isBack: true, accentHex: accent })
  capFrontMat = createFoilPackMaterial({ albedoMap: placeholderPackTex, foilMaskMap: placeholderPackTex, isCap: true, isBack: false, accentHex: accent })
  capBackMat = createFoilPackMaterial({ albedoMap: placeholderPackTex, foilMaskMap: placeholderPackTex, isCap: true, isBack: true, accentHex: accent })
  disposableMats.push(sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat)

  const sleeveFront = new THREE.Mesh(packGeo, sleeveFrontMat)
  const sleeveBack = new THREE.Mesh(packGeo, sleeveBackMat)
  sleeveGroup.add(sleeveFront, sleeveBack)

  const capFront = new THREE.Mesh(packGeo, capFrontMat)
  const capBack = new THREE.Mesh(packGeo, capBackMat)
  capGroup.add(capFront, capBack)

  syncPackTheme(props.pack, false)
  // Silently preload all 4 vibrant booster pack covers in the background for instant zero-lag tab switching!
  setTimeout(() => {
    CARD_PACKS.forEach((p) => {
      if (p.id !== props.pack.id) getPackTexturePair(p).catch(() => {})
    })
  }, 350)

  // === BUILD TRUE 3D BEVELED SOLID COLLECTOR CARD SLAB ===
  cardGroup = new THREE.Group()
  const cardW = 2.32
  const cardH = 3.25
  const cardR = 0.135
  const cardDepth = 0.036

  // Metallic beveled slab edge (real 3D physical thickness when rotated!)
  const edgeShape = createRoundedRectShape(cardW - 0.014, cardH - 0.014, cardR - 0.008)
  const edgeGeo = new THREE.ExtrudeGeometry(edgeShape, {
    depth: cardDepth,
    bevelEnabled: true,
    bevelThickness: 0.006,
    bevelSize: 0.007,
    bevelSegments: 3,
    curveSegments: 16
  })
  edgeGeo.translate(0, 0, -cardDepth / 2)
  disposableGeos.push(edgeGeo)

  cardEdgeMat = new THREE.MeshStandardMaterial({
    color: 0xd4b476,
    metalness: 0.88,
    roughness: 0.24
  })
  disposableMats.push(cardEdgeMat)
  cardEdgeMesh = new THREE.Mesh(edgeGeo, cardEdgeMat)
  cardGroup.add(cardEdgeMesh)

  // Front Holographic Thin-Film Shader Face
  const faceGeo = createNormalizedRoundedPlane(cardW, cardH, cardR)
  const placeholderTex = new THREE.DataTexture(new Uint8Array([30, 38, 48, 255]), 1, 1)
  placeholderTex.needsUpdate = true
  cardFrontMat = createHoloCardMaterial({
    albedoMap: placeholderTex,
    foilMaskMap: placeholderTex,
    rarity: props.drawnPlace?.rarity || 'SR'
  })
  disposableMats.push(cardFrontMat)
  cardFrontMesh = new THREE.Mesh(faceGeo, cardFrontMat)
  cardFrontMesh.position.z = cardDepth / 2 + 0.0075
  cardGroup.add(cardFrontMesh)

  // Back Calibrated Matte Archival Cotton Postcard Shader (ZERO glare washout on typography!)
  cardBackMat = createPostcardBackMaterial({
    albedoMap: placeholderTex,
    rarity: props.drawnPlace?.rarity || 'SR'
  })
  disposableMats.push(cardBackMat)
  cardBackMesh = new THREE.Mesh(faceGeo, cardBackMat)
  cardBackMesh.rotation.y = Math.PI
  cardBackMesh.position.z = -(cardDepth / 2 + 0.0075)
  cardGroup.add(cardBackMesh)

  // Place card strictly hidden inside the 3D foil pouch cavity (safely clear of bottom crimp & top seam)
  cardGroup.visible = false
  cardGroup.position.set(0, -0.08, -0.06)
  cardGroup.scale.setScalar(0.82)
  scene.add(cardGroup)

  refreshCardTextures()
  packSprings.impulse({ ty: 1.8, ry: -2.2 })

  window.addEventListener('resize', handleResize)
  lastFrameTime = performance.now()
  animate()
}

async function refreshCardTextures(force = false) {
  if (!props.drawnPlace || !cardFrontMat || !cardBackMat) return
  const cardKey = `${props.drawnPlace.id}|${props.activeStyle}|${props.note}`
  if (!force && cardKey === lastRenderedCardKey && currentCardTextures) return
  lastRenderedCardKey = cardKey

  const { frontAlbedo, frontFoilMask, backAlbedo } = await buildCardTextures(
    props.drawnPlace,
    props.activeStyle,
    props.note
  )

  // Guard against unmount or stale async race
  if (!cardFrontMat || !cardBackMat || cardKey !== lastRenderedCardKey) {
    frontAlbedo.dispose()
    frontFoilMask.dispose()
    backAlbedo.dispose()
    return
  }

  if (currentCardTextures) {
    currentCardTextures.frontAlbedo.dispose()
    currentCardTextures.frontFoilMask.dispose()
    currentCardTextures.backAlbedo.dispose()
  }
  currentCardTextures = { frontAlbedo, frontFoilMask, backAlbedo }

  const rarity = props.drawnPlace.rarity || 'SR'
  const profile = getTierVfxProfile(rarity)

  cardFrontMat.uniforms.uAlbedo.value = frontAlbedo
  cardFrontMat.uniforms.uFoilMask.value = frontFoilMask
  cardFrontMat.uniforms.uHoloStrength.value = profile.holoStrength
  cardFrontMat.uniforms.uRarityTier.value = profile.tierNum

  cardBackMat.uniforms.uAlbedo.value = backAlbedo
  cardBackMat.uniforms.uRimColor.value.setHex(profile.rimHex)
  cardBackMat.uniforms.uBorderWidth.value = rarity === 'SSR' ? 0.032 : rarity === 'SR' ? 0.026 : 0.016

  // Match 3D metallic slab edge finish & physical thickness to card tier!
  cardEdgeMat.color.setHex(profile.rimHex)
  cardEdgeMat.metalness = profile.rimMetalness
  cardEdgeMat.roughness = profile.rimRoughness
  if (cardEdgeMesh && cardFrontMesh && cardBackMesh) {
    cardEdgeMesh.scale.z = profile.slabDepthScale
    // ExtrudeGeometry outer half-thickness = (depth / 2 + bevelThickness) * scale.z = (0.018 + 0.006) * scale.z
    const halfD = (0.018 + 0.006) * profile.slabDepthScale + 0.0024
    cardFrontMesh.position.z = halfD
    cardBackMesh.position.z = -halfD
  }

  // Sync foil cavity inner glow & tear spark color to the real card sealed inside!
  const glowCol = new THREE.Color(profile.cavityGlowHex)
  ;[sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat].forEach((m) => {
    if (!m) return
    m.uniforms.uInnerGlowColor.value.copy(glowCol)
    m.uniforms.uInnerGlowStrength.value = profile.cavityStrength
  })
  if (tearSparksMat) {
    tearSparksMat.color.setHex(profile.sparkHex)
    tearSparksMat.size = rarity === 'SSR' ? 0.115 : rarity === 'SR' ? 0.085 : 0.06
  }
}

function updatePackUniforms(tearVal, mouthVal, slideOutVal) {
  ;[sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat].forEach((m) => {
    if (!m) return
    if (tearVal !== undefined) m.uniforms.uTearProgress.value = tearVal
    if (mouthVal !== undefined) m.uniforms.uMouthOpen.value = mouthVal
    if (slideOutVal !== undefined) m.uniforms.uCardSlideOut.value = slideOutVal
  })
}

let activePackSyncId = ''
async function syncPackTheme(pack, withImpulse = true) {
  if (!sleeveFrontMat || !pack) return
  activePackSyncId = pack.id
  if (withImpulse) {
    // Tactile spring swap motion immediately on click!
    packSprings.impulse({ ry: 4.5, ty: -0.9, rx: -0.6 })
  }
  const { albedoMap, foilMaskMap } = await getPackTexturePair(pack)
  if (!sleeveFrontMat || activePackSyncId !== pack.id) return
  const accentColor = new THREE.Color(pack.accentColor || '#ffe091')
  ;[sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat].forEach((m) => {
    m.uniforms.uMap.value = albedoMap
    m.uniforms.uFoilMask.value = foilMaskMap
    m.uniforms.uAccent.value.copy(accentColor)
  })
}

function updatePointerNDC(e) {
  const host = canvasHostRef.value
  if (!host) return null
  const rect = host.getBoundingClientRect()
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  return rect
}

function hitTestPack() {
  if (!camera || !packRootGroup || !packRootGroup.visible) return null
  raycaster.setFromCamera(ndc, camera)
  const hits = raycaster.intersectObjects([sleeveGroup, capGroup], true)
  return hits.length > 0 ? hits[0] : null
}

function hitTestCard() {
  if (!camera || !cardGroup || !cardGroup.visible) return null
  raycaster.setFromCamera(ndc, camera)
  const hits = raycaster.intersectObjects([cardGroup], true)
  return hits.length > 0 ? hits[0] : null
}

function onPointerDown(e) {
  const rect = updatePointerNDC(e)
  if (!rect) return
  dragStart = { x: e.clientX, y: e.clientY, time: performance.now() }
  lastPointer = { x: e.clientX, y: e.clientY }

  if (props.phase === 'pack') {
    const hit = hitTestPack()
    if (!hit) return
    // Upper 32% of pack triggers physical horizontal foil tear!
    const uvY = hit.uv ? hit.uv.y : 0.5
    if (uvY > 0.68) {
      isDraggingTear.value = true
      tearStartProgress = tearProgress.value
      packSprings.setTargets({ rx: 0.08, rz: -0.02 })
      window.addEventListener('pointermove', onWindowTearMove)
      window.addEventListener('pointerup', onWindowTearUp)
    } else {
      // Grab lower body to freely hold & inspect the 3D pillowed foil pack (including back fin-seal!)
      isDraggingPack.value = true
      packDragVelocityX = 0
      window.addEventListener('pointermove', onWindowPackDrag)
      window.addEventListener('pointerup', onWindowPackRelease)
    }
  } else if (props.phase === 'revealed') {
    const hit = hitTestCard()
    if (hit) {
      lastCardPointerAt = performance.now()
      isDraggingCard.value = true
      cardDragVelocityX = 0
      window.addEventListener('pointermove', onWindowCardDrag)
      window.addEventListener('pointerup', onWindowCardRelease)
    }
  }
}

function onPointerMove(e) {
  const rect = updatePointerNDC(e)
  if (!rect) return
  const nx = Math.max(-1, Math.min(1, ((e.clientX - rect.left) / rect.width) * 2 - 1))
  const ny = Math.max(-1, Math.min(1, ((e.clientY - rect.top) / rect.height) * 2 - 1))

  if (props.phase === 'pack' && !isDraggingTear.value && !isDraggingPack.value) {
    const hit = hitTestPack()
    hoverOnTearZone.value = !!(hit && hit.uv && hit.uv.y > 0.68)
    // Heavy Mylar pack hover tilt (subtle, weighty)
    packSprings.setTargets({
      rx: ny * 0.28,
      ry: nx * 0.36,
      rz: nx * -0.035,
      tx: nx * 0.09,
      ty: -ny * 0.06
    })
  } else if (props.phase === 'revealed' && !isDraggingCard.value) {
    // Direct hover inspection pauses auto-orbit momentarily; resumes smoothly once pointer rests!
    lastCardPointerAt = performance.now()
    const hoverScale = props.flipped ? 0.38 : 1.0
    cardSprings.setTargets({
      rx: ny * 0.34 * hoverScale,
      ry: nx * 0.42 * hoverScale,
      tx: nx * 0.07 * hoverScale,
      ty: -ny * 0.05 * hoverScale
    })
  }
}

function onPointerUp() {
  // Tap-to-rip on pack body is cleanly handled in onWindowPackRelease so drag-inspect & tap never conflict
}

function onPointerLeave() {
  hoverOnTearZone.value = false
  if (props.phase === 'pack' && !isDraggingTear.value && !isDraggingPack.value) {
    packSprings.setTargets({ rx: 0.04, ry: -0.06, rz: 0, tx: 0, ty: 0 })
  } else if (props.phase === 'revealed' && !isDraggingCard.value) {
    cardSprings.setTargets({ rx: 0, ry: 0, tx: 0, ty: 0 })
  }
}

function onWindowPackDrag(e) {
  if (!isDraggingPack.value || props.phase !== 'pack') return
  const dx = e.clientX - dragStart.x
  const dy = e.clientY - dragStart.y
  packDragVelocityX = e.clientX - lastPointer.x
  lastPointer = { x: e.clientX, y: e.clientY }

  // Allow wide 3D inspection so user can admire pillowed Mylar thickness, foil reflections & back fin-seal!
  const targetRy = Math.max(-2.15, Math.min(2.15, dx * 0.011))
  const targetRx = Math.max(-0.58, Math.min(0.58, dy * 0.0065))
  packSprings.setTargets({
    ry: targetRy,
    rx: targetRx,
    rz: -targetRy * 0.04,
    tx: Math.max(-0.32, Math.min(0.32, dx * 0.0012)),
    ty: Math.max(-0.22, Math.min(0.22, -dy * 0.0012))
  })
}

function onWindowPackRelease(e) {
  window.removeEventListener('pointermove', onWindowPackDrag)
  window.removeEventListener('pointerup', onWindowPackRelease)
  isDraggingPack.value = false

  if (props.phase !== 'pack') return
  const dist = Math.hypot(e.clientX - dragStart.x, e.clientY - dragStart.y)
  if (dist < 7 && performance.now() - dragStart.time < 380 && tearProgress.value < 0.05) {
    triggerAnimatedPhysicalRip()
    return
  }

  // Heavy physical spring settle back to neutral presentation pose
  packSprings.setTargets({ rx: 0.04, ry: -0.06, rz: 0, tx: 0, ty: 0 })
  packSprings.impulse({ ry: packDragVelocityX * 0.055 })
}

function emitFoilTearSparks(progress, count = 3) {
  if (!sparkPositions || !packRootGroup) return
  const localX = (progress - 0.5) * 2.52
  const localY = (0.845 - 0.5) * 3.84
  const worldOrigin = new THREE.Vector3(localX, localY, 0.14).applyMatrix4(packRootGroup.matrixWorld)
  for (let i = 0; i < count; i++) {
    const idx = sparkCursor % SPARK_COUNT
    sparkCursor++
    sparkPositions[idx * 3] = worldOrigin.x + (Math.random() - 0.5) * 0.08
    sparkPositions[idx * 3 + 1] = worldOrigin.y + (Math.random() - 0.5) * 0.06
    sparkPositions[idx * 3 + 2] = worldOrigin.z + Math.random() * 0.08
    sparkVels[idx * 3] = 0.5 + Math.random() * 1.4
    sparkVels[idx * 3 + 1] = 0.6 + Math.random() * 1.6
    sparkVels[idx * 3 + 2] = 0.4 + Math.random() * 0.9
    sparkLife[idx] = 0.55 + Math.random() * 0.35
  }
}

function onWindowTearMove(e) {
  if (!isDraggingTear.value || props.phase !== 'pack') return
  const dx = Math.max(0, e.clientX - dragStart.x)
  const deltaV = Math.abs(e.clientX - lastPointer.x)
  tearDragVelocity = deltaV
  smoothTearVel = Math.min(1.5, smoothTearVel * 0.65 + (deltaV / 11) * 0.35)
  lastPointer = { x: e.clientX, y: e.clientY }

  // Authentic initial Mylar V-notch tension resistance before the laminate snaps open!
  let nextP = tearProgress.value
  if (tearStartProgress < 0.03 && dx < 28) {
    targetPullTension = Math.min(0.95, (dx / 28) * 0.92)
    nextP = Math.max(tearProgress.value, (dx / 28) * 0.04)
    packSprings.setTargets({
      tx: targetPullTension * 0.12,
      rz: -targetPullTension * 0.045,
      ry: targetPullTension * 0.14,
      rx: 0.11
    })
  } else {
    const effectiveDx = tearStartProgress < 0.03 ? Math.max(0, dx - 18) : dx
    nextP = Math.min(1, Math.max(tearProgress.value, tearStartProgress + effectiveDx / 225))
    targetPullTension = Math.min(1.0, 0.38 + (deltaV / 18) * 0.62)
  }

  if (nextP > tearProgress.value + 0.016) {
    const speedNorm = Math.min(1, deltaV / 15)
    ambientAudio.playFoilCrinkle(speedNorm)
    emitFoilTearSparks(nextP, deltaV > 12 ? 3 : 2)
    // Micro stick-slip tactile shudder on the foil pouch as fibers part!
    packSprings.impulse({ rz: (Math.random() - 0.5) * 0.35, ty: -0.18 })
  }

  tearProgress.value = nextP
  updatePackUniforms(nextP, nextP * 0.42)

  // Real physical pulling resistance & torque on the pouch!
  packSprings.setTargets({
    tx: nextP * 0.28 + targetPullTension * 0.05,
    ty: nextP * 0.05,
    rz: -nextP * 0.11 - targetPullTension * 0.025,
    ry: nextP * 0.32,
    rx: 0.12 - nextP * 0.05
  })

  if (nextP >= 0.74) {
    snapCompleteTear()
  }
}

function onWindowTearUp() {
  window.removeEventListener('pointermove', onWindowTearMove)
  window.removeEventListener('pointerup', onWindowTearUp)
  isDraggingTear.value = false
  targetPullTension = 0

  if (props.phase !== 'pack') return
  if (tearProgress.value < 0.08) {
    // Quick click on top tear zone -> smooth animated physical rip!
    triggerAnimatedPhysicalRip()
  } else if (tearProgress.value < 0.74) {
    // Partial tear released: spring settles with pack still half-open waiting to finish ripping!
    packSprings.setTargets({ tx: 0, ty: 0, rz: 0, rx: 0.05, ry: -0.05 })
  }
}

// Ultra-smooth zero-pop final snap-rip from ~74% -> 100% before launching the curled 3D foil strip!
function snapCompleteTear() {
  if (autoRipTween || props.phase !== 'pack') return
  window.removeEventListener('pointermove', onWindowTearMove)
  window.removeEventListener('pointerup', onWindowTearUp)
  isDraggingTear.value = false

  const obj = { p: tearProgress.value }
  autoRipTween = gsap.to(obj, {
    p: 1,
    duration: 0.12,
    ease: 'power2.in',
    onUpdate: () => {
      tearProgress.value = obj.p
      targetPullTension = 1.0
      smoothTearVel = 1.4
      updatePackUniforms(obj.p, obj.p * 0.58)
      emitFoilTearSparks(obj.p, 2)
    },
    onComplete: () => {
      autoRipTween = null
      targetPullTension = 0
      finishTearDrag()
    }
  })
}

function triggerAnimatedPhysicalRip() {
  if (autoRipTween || props.phase !== 'pack') return
  const obj = { p: tearProgress.value }
  let lastCrinkle = obj.p
  // Natural 2-beat physical rip: brief notch bite -> accelerating tear across seam!
  autoRipTween = gsap.to(obj, {
    p: 1,
    duration: 0.56,
    ease: 'power2.in',
    onUpdate: () => {
      tearProgress.value = obj.p
      targetPullTension = Math.sin(Math.min(1, obj.p) * Math.PI) * 0.95 + 0.15
      smoothTearVel = 0.4 + obj.p * 1.1
      updatePackUniforms(obj.p, obj.p * 0.50)
      if (obj.p - lastCrinkle > 0.075) {
        ambientAudio.playFoilCrinkle(0.65 + obj.p * 0.35)
        emitFoilTearSparks(obj.p, 3)
        packSprings.impulse({ rz: -0.22, ty: -0.14 })
        lastCrinkle = obj.p
      }
      packSprings.setTargets({
        tx: obj.p * 0.26,
        rz: -obj.p * 0.10,
        ry: obj.p * 0.30,
        rx: 0.11 - obj.p * 0.04
      })
    },
    onComplete: () => {
      autoRipTween = null
      targetPullTension = 0
      finishTearDrag()
    }
  })
}

function emitTierBurstParticles(rarity = 'SR') {
  if (!burstPositions || !burstMat) return
  const profile = getTierVfxProfile(rarity)
  burstMat.color.setHex(profile.burstHex)
  burstMat.size = rarity === 'SSR' ? 0.145 : rarity === 'SR' ? 0.105 : 0.07

  const count = Math.min(BURST_COUNT, profile.burstCount)
  for (let i = 0; i < BURST_COUNT; i++) {
    if (i >= count) {
      burstLife[i] = 0
      burstPositions[i * 3 + 1] = -99
      continue
    }
    const angle = Math.random() * Math.PI * 2
    const spread = rarity === 'SSR' ? 0.45 + Math.random() * 1.15 : 0.35 + Math.random() * 0.75
    burstPositions[i * 3] = Math.cos(angle) * spread * 0.85
    burstPositions[i * 3 + 1] = (Math.random() - 0.3) * 1.4
    burstPositions[i * 3 + 2] = 0.25 + Math.random() * 0.9

    const radialSpeed = rarity === 'SSR' ? 1.15 + Math.random() * 2.1 : 0.65 + Math.random() * 1.35
    burstVels[i * 3] = Math.cos(angle) * radialSpeed
    burstVels[i * 3 + 1] = (rarity === 'SSR' ? 1.45 : 0.95) + Math.random() * (rarity === 'SSR' ? 2.2 : 1.2)
    burstVels[i * 3 + 2] = (Math.random() - 0.3) * 1.1
    burstLife[i] = (rarity === 'SSR' ? 1.55 : rarity === 'SR' ? 1.1 : 0.65) + Math.random() * 0.75
  }
  burstPoints.geometry.attributes.position.needsUpdate = true
}

function finishTearDrag() {
  window.removeEventListener('pointermove', onWindowTearMove)
  window.removeEventListener('pointerup', onWindowTearUp)
  isDraggingTear.value = false
  tearProgress.value = 1
  updatePackUniforms(1, 0.85)

  const rarity = props.drawnPlace?.rarity || 'SR'
  ambientAudio.playPackOpenTear(rarity)

  // Launch torn curled 3D foil cap with velocity proportional to real drag rip momentum!
  const speedBoost = (1 + Math.min(0.85, tearDragVelocity / 28)) * (rarity === 'SSR' ? 1.18 : 1.0)
  emitFoilTearSparks(0.95, rarity === 'SSR' ? 22 : rarity === 'SR' ? 14 : 7)
  capVel = {
    x: 2.6 * speedBoost,
    y: 3.1 * speedBoost,
    z: 1.5,
    rx: -3.0 * speedBoost,
    ry: 2.2,
    rz: -4.2 * speedBoost,
    active: true
  }

  // Tactile recoil kick on the pouch sleeve (extra weight on SSR!)
  packSprings.setTargets({ tx: 0, ty: -0.1, rz: 0.03, rx: 0.06, ry: 0 })
  packSprings.impulse({ ty: rarity === 'SSR' ? -2.1 : -1.4, rz: rarity === 'SSR' ? 1.7 : 1.2 })
  if (rarity === 'SSR') {
    shakeIntensity = 0.065
  }

  // Inform parent to enter 'emerging' phase
  emit('tear-complete')
}

function skipEmergence() {
  if (emergeTl) {
    emergeTl.progress(1)
  }
}

async function runCardEmergenceChoreography() {
  await refreshCardTextures()
  if (!cardGroup || !packRootGroup) return

  const rarity = props.drawnPlace?.rarity || 'SR'
  const profile = getTierVfxProfile(rarity)

  // Strictly hidden and tucked behind foil until supernova ejection
  cardGroup.visible = false
  cardGroup.position.set(0, -0.08, -0.06)
  cardGroup.rotation.set(0, 0, 0)
  cardGroup.scale.setScalar(0.80)
  cardSprings.snapAll({ rx: 0.06, ry: 0, flipY: 0, tx: 0, ty: 0 })

  // Prep 3D tier aura & expanding rings
  if (auraMesh && auraMat) {
    auraMesh.visible = true
    auraMesh.position.set(0, 0.45, -0.45)
    auraMesh.scale.setScalar(0.45)
    auraMat.color.setHex(profile.auraHex)
    auraMat.opacity = 0
  }
  if (ring1Mesh && ring1Mat) {
    ring1Mesh.visible = rarity !== 'R'
    ring1Mesh.scale.setScalar(0.2)
    ring1Mat.color.setHex(profile.ringHex)
    ring1Mat.opacity = 0
  }
  if (ring2Mesh && ring2Mat) {
    ring2Mesh.visible = rarity === 'SSR'
    ring2Mesh.scale.setScalar(0.18)
    ring2Mat.opacity = 0
  }

  const mouthObj = { open: 0.85, slideOut: 0.0 }
  emergeTl?.kill()
  emergeTl = gsap.timeline({
    onComplete: () => {
      packRootGroup.visible = false
      sleeveDrop.active = false
      capVel.active = false
      shakeIntensity = 0

      if (cardGroup) {
        cardGroup.visible = true
        cardGroup.position.set(0, 0.02, 0)
        cardGroup.scale.setScalar(rarity === 'SSR' ? 1.05 : 1.0)
        cardGroup.rotation.set(0.05, 0, 0)
      }

      if (auraMesh && auraMat) {
        auraMesh.visible = true
        auraMesh.position.set(0, 0.02, -0.45)
        auraMesh.scale.setScalar(rarity === 'SSR' ? 1.35 : rarity === 'SR' ? 1.25 : 1.0)
        auraMat.opacity = rarity === 'SSR' ? 0.28 : rarity === 'SR' ? 0.18 : 0.08
      }

      // Hand off seamlessly into physical spring control right as 'revealed' starts -> silky zero-jump foil sweep!
      cardSprings.snapAll({ rx: 0.05, ry: 0, flipY: 0, tx: 0, ty: 0 })
      cardSprings.setTargets({ rx: 0, ry: 0, flipY: 0, tx: 0, ty: 0 })
      if (rarity === 'SSR') {
        cardSprings.impulse({ ry: -4.8, rx: 1.6 })
      } else if (rarity === 'SR') {
        cardSprings.impulse({ ry: -3.6, rx: 1.2 })
      } else {
        cardSprings.impulse({ ry: -1.8, rx: 0.65 })
      }
      lastCardPointerAt = 0
      emit('emerge-done')
    }
  })

  if (rarity === 'R') {
    // === R TIER (~4.8s): Gentle morning warmth -> clean museum slide -> 3-star constellation ===
    emergeTl.call(() => {
      ambientAudio.playCharge('R')
      emit('charge-start', 'R')
    }, null, 0.01)

    emergeTl.to(mouthObj, {
      open: 1.22,
      duration: 0.65,
      ease: 'power2.out',
      onUpdate: () => updatePackUniforms(1, mouthObj.open, mouthObj.slideOut)
    }, 0.08)

    // Gentle upward slide out of foil mouth
    emergeTl.to(cardGroup.position, {
      x: 0,
      y: 1.75,
      z: 0.45,
      duration: 0.85,
      ease: 'power2.out',
      onStart: () => {
        if (cardGroup) {
          cardGroup.visible = true
          cardGroup.position.set(0, 0.2, -0.02)
        }
      }
    }, 1.20)
    emergeTl.to(cardGroup.scale, { x: 0.94, y: 0.94, z: 0.94, duration: 0.85, ease: 'power2.out' }, 1.20)

    // 3 Stars ignite sequentially
    emergeTl.call(() => {
      ambientAudio.playStarPing(0, 3, 'R')
      emit('star-ignite', 0)
    }, null, 1.80)

    emergeTl.call(() => {
      ambientAudio.playStarPing(1, 3, 'R')
      emit('star-ignite', 1)
    }, null, 2.15)

    emergeTl.call(() => {
      ambientAudio.playStarPing(2, 3, 'R')
      emit('star-ignite', 2)
      ambientAudio.playCardRevealTone('R')
      emitTierBurstParticles('R')
      emit('burst-climax', 'R')
      sleeveDrop = { y: 0, vy: -1.1, rx: 0, rz: 0, opacity: 1, active: true }
    }, null, 2.50)

    // Clean museum settle into center foreground
    emergeTl.to(cardGroup.position, { y: 0.02, z: 0.0, duration: 2.0, ease: 'power3.out' }, 2.80)
    emergeTl.to(cardGroup.scale, { x: 1.0, y: 1.0, z: 1.0, duration: 2.0, ease: 'power3.out' }, 2.80)
    emergeTl.to(cardGroup.rotation, { x: 0.04, y: 0, z: 0, duration: 2.0, ease: 'power3.out' }, 2.80)

    if (auraMat && auraMesh) {
      emergeTl.to(auraMat, { opacity: profile.auraPeak, duration: 0.6 }, 1.4)
      emergeTl.to(auraMesh.scale, { x: 1.1, y: 1.1, duration: 1.2 }, 1.4)
      emergeTl.to(auraMat, { opacity: 0.08, duration: 1.2 }, 2.8)
    }
  } else if (rarity === 'SR') {
    // === SR TIER (~7.8s): Aurora nebula charge -> sapphire detonation -> 4-star ignition -> 360° swoop ===
    emergeTl.call(() => {
      ambientAudio.playEpicAnticipation('SR', 3.0)
      emit('charge-start', 'SR')
    }, null, 0.01)

    emergeTl.to(mouthObj, {
      open: 1.35,
      duration: 0.95,
      ease: 'power2.out',
      onUpdate: () => updatePackUniforms(1, mouthObj.open, mouthObj.slideOut)
    }, 0.10)

    // Pre-pulse 1 at 1.8s
    emergeTl.call(() => {
      emit('charge-pulse', 'SR')
      shakeIntensity = 0.025
    }, null, 1.80)
    if (ring1Mesh && ring1Mat) {
      emergeTl.to(ring1Mat, { opacity: 0.68, duration: 0.18 }, 1.80)
      emergeTl.to(ring1Mesh.scale, { x: 2.2, y: 2.2, duration: 0.75, ease: 'power2.out' }, 1.80)
      emergeTl.to(ring1Mat, { opacity: 0, duration: 0.42 }, 2.25)
    }

    // CLIMAX AURORA DETONATION at 3.2s
    emergeTl.call(() => {
      ambientAudio.playSupernovaImpact('SR')
      emitTierBurstParticles('SR')
      emit('burst-climax', 'SR')
      shakeIntensity = 0.055
      sleeveDrop = { y: 0, vy: -1.4, rx: 0, rz: 0, opacity: 1, active: true }
    }, null, 3.20)

    // Card launches skyward
    emergeTl.to(cardGroup.position, {
      x: 0,
      y: 1.95,
      z: 0.70,
      duration: 0.62,
      ease: 'power2.out',
      onStart: () => {
        if (cardGroup) {
          cardGroup.visible = true
          cardGroup.position.set(0, 0.1, -0.02)
        }
      }
    }, 3.20)
    emergeTl.to(cardGroup.scale, { x: 1.02, y: 1.02, z: 1.02, duration: 0.62, ease: 'power2.out' }, 3.20)
    emergeTl.to(cardGroup.rotation, { x: -0.08, y: 0, z: 0, duration: 0.62, ease: 'power2.out' }, 3.20)

    // 4 Stars ignite sequentially (3.6s, 3.9s, 4.2s, 4.5s)
    emergeTl.call(() => {
      ambientAudio.playStarPing(0, 4, 'SR')
      emit('star-ignite', 0)
    }, null, 3.60)
    emergeTl.call(() => {
      ambientAudio.playStarPing(1, 4, 'SR')
      emit('star-ignite', 1)
    }, null, 3.90)
    emergeTl.call(() => {
      ambientAudio.playStarPing(2, 4, 'SR')
      emit('star-ignite', 2)
    }, null, 4.20)
    emergeTl.call(() => {
      ambientAudio.playStarPing(3, 4, 'SR')
      emit('star-ignite', 3)
      ambientAudio.playCardRevealTone('SR')
    }, null, 4.50)

    // Supersonic 360° roll in mid-air (4.8s - 6.2s)
    emergeTl.call(() => {
      ambientAudio.playSSRSpinWhoosh()
      emit('confetti-blizzard', 'SR')
    }, null, 4.80)
    emergeTl.to(cardGroup.rotation, {
      y: Math.PI * 2,
      duration: 1.4,
      ease: 'power2.inOut'
    }, 4.80)

    // Graceful descent into center stage (6.2s - 7.8s)
    emergeTl.to(cardGroup.position, { y: 0.02, z: 0.0, duration: 1.6, ease: 'power3.out' }, 6.20)
    emergeTl.to(cardGroup.scale, { x: 1.0, y: 1.0, z: 1.0, duration: 1.6, ease: 'power3.out' }, 6.20)
    emergeTl.to(cardGroup.rotation, { x: 0.05, duration: 1.6, ease: 'power3.out' }, 6.20)

    if (auraMesh && auraMat) {
      emergeTl.to(auraMat, { opacity: profile.auraPeak, duration: 0.6 }, 3.20)
      emergeTl.to(auraMesh.scale, { x: 1.6, y: 1.6, duration: 1.4 }, 3.20)
      emergeTl.to(auraMat, { opacity: 0.18, duration: 1.2 }, 6.20)
    }
  } else {
    // === SSR TIER (~10.5s): Cosmic Void -> Singularity Vortex -> Supernova -> 5 Stars -> 720° Spin -> Gold Blizzard ===
    emergeTl.call(() => {
      ambientAudio.playEpicAnticipation('SSR', 4.5)
      emit('charge-start', 'SSR')
    }, null, 0.01)

    emergeTl.to(mouthObj, {
      open: 1.25,
      duration: 1.5,
      ease: 'power2.out',
      onUpdate: () => updatePackUniforms(1, mouthObj.open, mouthObj.slideOut)
    }, 0.10)

    // Singularity vortex begins pulling inward
    emergeTl.call(() => {
      emit('charge-pulse', 'SSR')
    }, null, 1.80)

    // Anticipation Pulse 1 at 2.6s
    emergeTl.call(() => {
      emit('charge-pulse', 'SSR')
      shakeIntensity = 0.028
    }, null, 2.60)
    if (ring1Mesh && ring1Mat) {
      emergeTl.to(ring1Mat, { opacity: 0.78, duration: 0.16 }, 2.60)
      emergeTl.to(ring1Mesh.scale, { x: 2.4, y: 2.4, duration: 0.85, ease: 'power2.out' }, 2.60)
      emergeTl.to(ring1Mat, { opacity: 0, duration: 0.45 }, 3.10)
    }

    // Anticipation Pulse 2 at 3.6s
    emergeTl.call(() => {
      emit('charge-pulse', 'SSR')
      shakeIntensity = 0.048
    }, null, 3.60)
    if (ring2Mesh && ring2Mat) {
      emergeTl.to(ring2Mat, { opacity: 0.88, duration: 0.16 }, 3.60)
      emergeTl.to(ring2Mesh.scale, { x: 3.2, y: 3.2, duration: 0.95, ease: 'power2.out' }, 3.60)
      emergeTl.to(ring2Mat, { opacity: 0, duration: 0.5 }, 4.15)
    }
    emergeTl.to(mouthObj, {
      open: 1.55,
      duration: 0.9,
      ease: 'power2.in',
      onUpdate: () => updatePackUniforms(1, mouthObj.open, mouthObj.slideOut)
    }, 3.80)

    // SUPERNOVA DETONATION at 4.8s
    emergeTl.call(() => {
      ambientAudio.playSupernovaImpact('SSR')
      emitTierBurstParticles('SSR')
      emit('burst-climax', 'SSR')
      shakeIntensity = 0.095
      sleeveDrop = { y: 0, vy: -1.8, rx: 0, rz: 0, opacity: 1, active: true }
    }, null, 4.80)

    // Massive dual expanding shockwave rings
    if (ring1Mesh && ring1Mat) {
      emergeTl.to(ring1Mat, { opacity: 0.95, duration: 0.12 }, 4.80)
      emergeTl.to(ring1Mesh.scale, { x: 4.8, y: 4.8, duration: 1.1, ease: 'power2.out' }, 4.80)
      emergeTl.to(ring1Mat, { opacity: 0, duration: 0.65 }, 5.40)
    }
    if (ring2Mesh && ring2Mat) {
      emergeTl.to(ring2Mat, { opacity: 0.85, duration: 0.14 }, 4.95)
      emergeTl.to(ring2Mesh.scale, { x: 5.6, y: 5.6, duration: 1.2, ease: 'power2.out' }, 4.95)
      emergeTl.to(ring2Mat, { opacity: 0, duration: 0.7 }, 5.60)
    }

    // Card launches skyward into foreground
    emergeTl.to(cardGroup.position, {
      x: 0,
      y: 2.25,
      z: 0.85,
      duration: 0.65,
      ease: 'power2.out',
      onStart: () => {
        if (cardGroup) {
          cardGroup.visible = true
          cardGroup.position.set(0, 0.1, -0.02)
        }
      }
    }, 4.80)
    emergeTl.to(cardGroup.scale, { x: 1.06, y: 1.06, z: 1.06, duration: 0.65, ease: 'power2.out' }, 4.80)
    emergeTl.to(cardGroup.rotation, { x: -0.12, y: 0, z: 0, duration: 0.65, ease: 'power2.out' }, 4.80)

    // 5 Stars ignite sequentially (5.2s, 5.5s, 5.8s, 6.1s, 6.4s)
    emergeTl.call(() => {
      ambientAudio.playStarPing(0, 5, 'SSR')
      emit('star-ignite', 0)
    }, null, 5.20)
    emergeTl.call(() => {
      ambientAudio.playStarPing(1, 5, 'SSR')
      emit('star-ignite', 1)
    }, null, 5.50)
    emergeTl.call(() => {
      ambientAudio.playStarPing(2, 5, 'SSR')
      emit('star-ignite', 2)
    }, null, 5.80)
    emergeTl.call(() => {
      ambientAudio.playStarPing(3, 5, 'SSR')
      emit('star-ignite', 3)
    }, null, 6.10)
    emergeTl.call(() => {
      ambientAudio.playStarPing(4, 5, 'SSR')
      emit('star-ignite', 4)
      ambientAudio.playCardRevealTone('SSR')
    }, null, 6.40)

    // High-altitude 720° double-axial spin & confetti blizzard (6.4s - 8.2s)
    emergeTl.call(() => {
      ambientAudio.playSSRSpinWhoosh()
      emit('confetti-blizzard', 'SSR')
    }, null, 6.40)
    emergeTl.to(cardGroup.rotation, {
      y: Math.PI * 4,
      duration: 1.8,
      ease: 'power2.inOut'
    }, 6.40)
    emergeTl.to(cardGroup.position, {
      y: 2.15,
      z: 0.95,
      duration: 1.8,
      ease: 'sine.inOut'
    }, 6.40)

    // Sovereign descent into commanding center foreground (8.2s - 10.5s)
    emergeTl.to(cardGroup.position, {
      x: 0,
      y: 0.02,
      z: 0.0,
      duration: 2.3,
      ease: 'power3.out'
    }, 8.20)
    emergeTl.to(cardGroup.scale, {
      x: 1.05,
      y: 1.05,
      z: 1.05,
      duration: 2.3,
      ease: 'power3.out'
    }, 8.20)
    emergeTl.to(cardGroup.rotation, {
      x: 0.05,
      duration: 2.3,
      ease: 'power3.out'
    }, 8.20)

    if (auraMesh && auraMat) {
      emergeTl.to(auraMat, { opacity: profile.auraPeak, duration: 0.8 }, 4.80)
      emergeTl.to(auraMesh.scale, { x: 2.2, y: 2.2, duration: 1.8 }, 4.80)
      emergeTl.to(auraMesh.position, { y: 0.02, duration: 2.3 }, 8.20)
      emergeTl.to(auraMat, { opacity: 0.28, duration: 2.0 }, 8.20)
    }
  }
}

function onWindowCardDrag(e) {
  if (!isDraggingCard.value || props.phase !== 'revealed') return
  const dx = e.clientX - dragStart.x
  const dy = e.clientY - dragStart.y
  cardDragVelocityX = e.clientX - lastPointer.x
  lastPointer = { x: e.clientX, y: e.clientY }

  // Allow generous 3D slab rotation so user can inspect metallic bevel thickness & foil angles!
  const targetRy = Math.max(-1.05, Math.min(1.05, dx * 0.0085))
  const targetRx = Math.max(-0.68, Math.min(0.68, dy * 0.0065))
  cardSprings.setTargets({
    ry: targetRy,
    rx: targetRx,
    tx: Math.max(-0.35, Math.min(0.35, dx * 0.0014)),
    ty: Math.max(-0.25, Math.min(0.25, -dy * 0.0014))
  })
}

function onWindowCardRelease(e) {
  window.removeEventListener('pointermove', onWindowCardDrag)
  window.removeEventListener('pointerup', onWindowCardRelease)
  isDraggingCard.value = false
  lastCardPointerAt = performance.now()

  const dx = e.clientX - dragStart.x
  // Strong horizontal flick or drag past threshold flips the physical 3D card slab 180°!
  if (Math.abs(cardDragVelocityX) > 22 || Math.abs(dx) > 155) {
    emit('update:flipped', !props.flipped)
    ambientAudio.playCardFlip(props.drawnPlace?.rarity || 'SR')
  }

  // Spring gently back to neutral inspection angle with inertial momentum
  cardSprings.setTargets({ rx: 0, ry: 0, tx: 0, ty: 0 })
  cardSprings.impulse({ ry: cardDragVelocityX * 0.06 })
}

function playFlyOutTransition(onDone) {
  if (!cardGroup) {
    onDone?.()
    return
  }
  isFlyingOut = true
  gsap.to(cardGroup.position, {
    y: 1.6,
    z: -4.8,
    duration: 0.52,
    ease: 'power2.in'
  })
  gsap.to(cardGroup.rotation, {
    y: cardGroup.rotation.y + 1.8,
    x: -0.4,
    duration: 0.52,
    ease: 'power2.in'
  })
  gsap.to(cardGroup.scale, {
    x: 0.14,
    y: 0.14,
    z: 0.14,
    duration: 0.52,
    ease: 'power2.in',
    onComplete: () => {
      isFlyingOut = false
      onDone?.()
    }
  })
}

function resetToSealedPack() {
  autoRipTween?.kill()
  emergeTl?.kill()
  tearProgress.value = 0
  tearStartProgress = 0
  isFlyingOut = false
  capVel.active = false
  sleeveDrop.active = false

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
  }
  if (cardGroup) {
    cardGroup.visible = false
    cardGroup.position.set(0, -0.08, -0.06)
    cardGroup.rotation.set(0, 0, 0)
    cardGroup.scale.setScalar(0.82)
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
  if (burstPositions && burstLife) {
    for (let i = 0; i < BURST_COUNT; i++) {
      burstLife[i] = 0
      burstPositions[i * 3 + 1] = -99
    }
    burstPoints.geometry.attributes.position.needsUpdate = true
  }
  shakeIntensity = 0
  pullTension = 0
  targetPullTension = 0
  smoothTearVel = 0

  updatePackUniforms(0, 0, 0)
  packSprings.snapAll({ rx: 0.04, ry: -0.06, rz: 0, tx: 0, ty: 0 })
  packSprings.impulse({ ty: 1.6, ry: -3.2 })
  cardSprings.snapAll({ rx: 0, ry: 0, flipY: 0, tx: 0, ty: 0 })
}

function handleResize() {
  const host = canvasHostRef.value
  if (!host || !renderer || !camera) return
  const w = host.clientWidth || window.innerWidth
  const h = host.clientHeight || window.innerHeight
  camera.aspect = w / h
  baseCamZ = computeResponsiveCameraZ(w, h)
  camera.position.z = baseCamZ
  camera.updateProjectionMatrix()
  renderer.setSize(w, h)
}

function animate() {
  animFrameId = requestAnimationFrame(animate)
  const now = performance.now()
  const dt = Math.min(0.032, (now - lastFrameTime) / 1000)
  lastFrameTime = now
  const elapsed = now * 0.001

  // Smooth elastic foil tension & peel velocity decay fed live to 3D Mylar pack shaders
  pullTension += (targetPullTension - pullTension) * Math.min(1, dt * 14)
  smoothTearVel *= Math.pow(0.06, dt)
  ;[sleeveFrontMat, sleeveBackMat, capFrontMat, capBackMat].forEach((m) => {
    if (!m) return
    m.uniforms.uPullTension.value = pullTension
    m.uniforms.uTearVel.value = smoothTearVel
    m.uniforms.uTime.value = elapsed
  })

  // Feed live elapsed time to card shader (drives SSR slow-breathing golden sheen ribbon!)
  if (cardFrontMat) {
    cardFrontMat.uniforms.uTime.value = elapsed
  }

  // Subtle physical camera impact tremor on SSR reveal
  if (camera) {
    if (shakeIntensity > 0.001) {
      camera.position.x = (Math.random() - 0.5) * shakeIntensity
      camera.position.y = (Math.random() - 0.5) * shakeIntensity
      camera.position.z = baseCamZ - shakeIntensity * 1.4
      shakeIntensity *= Math.pow(0.04, dt)
    } else if (camera.position.x !== 0 || camera.position.y !== 0) {
      camera.position.set(0, 0, baseCamZ)
      shakeIntensity = 0
    }
  }

  // Subtle ambient float breath when idle
  const breathY = Math.sin(elapsed * 1.45) * 0.035

  if (packRootGroup && packRootGroup.visible) {
    packRootGroup.position.set(pState.tx, pState.ty + breathY, 0)
    packRootGroup.rotation.set(pState.rx, pState.ry, pState.rz)
  }

  // Rigid-body gravity simulation for torn foil cap flying off
  if (capVel.active && capGroup) {
    capVel.y -= 11.5 * dt
    capGroup.position.x += capVel.x * dt
    capGroup.position.y += capVel.y * dt
    capGroup.position.z += capVel.z * dt
    capGroup.rotation.x += capVel.rx * dt
    capGroup.rotation.y += capVel.ry * dt
    capGroup.rotation.z += capVel.rz * dt
    if (capGroup.position.y < -6.5) {
      capVel.active = false
      capGroup.visible = false
    }
  }

  // Gravity fall for empty crinkled Mylar pouch sleeve after card emerges
  if (sleeveDrop.active && sleeveGroup) {
    sleeveDrop.vy -= 12.0 * dt
    sleeveDrop.y += sleeveDrop.vy * dt
    sleeveDrop.rx += 0.9 * dt
    sleeveDrop.rz -= 0.55 * dt
    sleeveGroup.position.y = sleeveDrop.y
    sleeveGroup.rotation.x = sleeveDrop.rx
    sleeveGroup.rotation.z = sleeveDrop.rz
    if (sleeveDrop.y < -6.2) {
      sleeveDrop.active = false
      sleeveGroup.visible = false
    }
  }

  // Card transform driven by physical spring group once in revealed mode (pause while flying out!)
  if (cardGroup && props.phase === 'revealed' && !isFlyingOut) {
    // Automatic silky Lissajous holographic showcase orbit (hands-free! Yields immediately when user interacts)
    if (!isDraggingCard.value && now - lastCardPointerAt > 1500) {
      if (!props.flipped) {
        cardSprings.setTargets({
          ry: Math.sin(elapsed * 1.25) * 0.44,
          rx: Math.sin(elapsed * 1.95) * 0.20,
          tx: Math.sin(elapsed * 1.25) * 0.05,
          ty: Math.cos(elapsed * 1.95) * 0.025
        })
      } else {
        // Gentle calm float when flipped to cotton postcard back so reading & editing notes is crystal comfortable!
        cardSprings.setTargets({
          ry: Math.sin(elapsed * 0.85) * 0.06,
          rx: Math.sin(elapsed * 1.1) * 0.03,
          tx: 0,
          ty: 0
        })
      }
    }
    cardGroup.position.x = cState.tx
    cardGroup.position.y = 0.02 + cState.ty + breathY * 0.75
    cardGroup.rotation.x = cState.rx
    cardGroup.rotation.y = cState.ry + cState.flipY
    cardGroup.rotation.z = -cState.ry * 0.06
  }

  // Update subtle 3D metallic foil tear sparks under gravity
  if (tearSparksPoints && sparkLife) {
    let anyActive = false
    for (let i = 0; i < SPARK_COUNT; i++) {
      if (sparkLife[i] > 0) {
        anyActive = true
        sparkLife[i] -= dt
        sparkVels[i * 3 + 1] -= 5.8 * dt
        sparkPositions[i * 3] += sparkVels[i * 3] * dt
        sparkPositions[i * 3 + 1] += sparkVels[i * 3 + 1] * dt
        sparkPositions[i * 3 + 2] += sparkVels[i * 3 + 2] * dt
        if (sparkLife[i] <= 0) {
          sparkPositions[i * 3 + 1] = -99
        }
      }
    }
    if (anyActive) {
      tearSparksPoints.geometry.attributes.position.needsUpdate = true
    }
  }

  // Update tiered celebratory rising golden / sapphire / silver motes (buoyant air drag!)
  if (burstPoints && burstLife) {
    let anyBurst = false
    for (let i = 0; i < BURST_COUNT; i++) {
      if (burstLife[i] > 0) {
        anyBurst = true
        burstLife[i] -= dt
        // Gentle air drag + soft upward drift & shimmer swirl
        burstVels[i * 3] *= Math.pow(0.32, dt)
        burstVels[i * 3 + 1] = burstVels[i * 3 + 1] * Math.pow(0.45, dt) + 0.18 * dt
        burstVels[i * 3 + 2] *= Math.pow(0.35, dt)
        burstPositions[i * 3] += (burstVels[i * 3] + Math.sin(elapsed * 2.4 + i) * 0.08) * dt
        burstPositions[i * 3 + 1] += burstVels[i * 3 + 1] * dt
        burstPositions[i * 3 + 2] += burstVels[i * 3 + 2] * dt
        if (burstLife[i] <= 0) {
          burstPositions[i * 3 + 1] = -99
        }
      }
    }
    if (anyBurst) {
      burstPoints.geometry.attributes.position.needsUpdate = true
    }
  }

  // Subtle living aura breath behind revealed SR / SSR card
  if (auraMesh && auraMesh.visible && props.phase === 'revealed') {
    const pulse = 1 + Math.sin(elapsed * 1.9) * 0.045
    const baseS = props.drawnPlace?.rarity === 'SSR' ? 1.25 : 1.08
    auraMesh.scale.setScalar(baseS * pulse)
  }

  // Update dynamic grounded shadow offset reacting to active 3D object's tilt!
  if (shadowMesh) {
    const activeRotY = props.phase === 'revealed' ? cState.ry : pState.ry
    const activeRotX = props.phase === 'revealed' ? cState.rx : pState.rx
    shadowMesh.position.x = -activeRotY * 0.85 + 0.12
    shadowMesh.position.y = -0.34 - activeRotX * 0.65
  }

  renderer?.render(scene, camera)
}

watch(() => props.pack, (newPack) => syncPackTheme(newPack))
watch(() => [props.drawnPlace?.id, props.activeStyle, props.note], () => {
  if (props.phase === 'revealed' || props.phase === 'pack') {
    refreshCardTextures()
  }
})
watch(
  () => props.phase,
  (val) => {
    if (val === 'emerging') {
      runCardEmergenceChoreography()
    } else if (val === 'pack') {
      resetToSealedPack()
    }
  }
)
watch(
  () => props.flipped,
  (isFlip) => {
    cardSprings.setTargets({ flipY: isFlip ? Math.PI : 0 })
  }
)

onMounted(() => {
  initThreeStage()
})

onUnmounted(() => {
  if (animFrameId) cancelAnimationFrame(animFrameId)
  autoRipTween?.kill()
  emergeTl?.kill()
  window.removeEventListener('resize', handleResize)
  window.removeEventListener('pointermove', onWindowTearMove)
  window.removeEventListener('pointerup', onWindowTearUp)
  window.removeEventListener('pointermove', onWindowPackDrag)
  window.removeEventListener('pointerup', onWindowPackRelease)
  window.removeEventListener('pointermove', onWindowCardDrag)
  window.removeEventListener('pointerup', onWindowCardRelease)
  packSprings.destroy()
  cardSprings.destroy()

  packTexCache.forEach(({ albedoMap, foilMaskMap }) => {
    albedoMap.dispose()
    foilMaskMap.dispose()
  })
  packTexCache.clear()
  if (currentCardTextures) {
    currentCardTextures.frontAlbedo.dispose()
    currentCardTextures.frontFoilMask.dispose()
    currentCardTextures.backAlbedo.dispose()
  }
  disposableGeos.forEach((g) => g.dispose())
  disposableMats.forEach((m) => m.dispose())
  disposableTexs.forEach((t) => t.dispose())
  pmremEnvRT?.dispose()
  renderer?.dispose()
  if (renderer?.domElement?.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement)
  }
})

defineExpose({ playFlyOutTransition, resetToSealedPack, skipEmergence })
</script>

<style scoped>
.stage3d-host {
  position: relative;
  width: 100%;
  height: 100%;
  touch-action: none;
  user-select: none;
}

.cursor-tear {
  cursor: ew-resize;
}

.cursor-grab {
  cursor: grab;
}

.cursor-grabbing {
  cursor: grabbing;
}

.tear-progress-hud {
  position: absolute;
  top: 16%;
  left: 50%;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 8px;
  padding: 5px 12px;
  border-radius: 99px;
  background: rgba(16, 24, 36, 0.72);
  color: #f4f7fb;
  font-family: var(--font-mono);
  font-size: 11px;
  backdrop-filter: blur(10px);
  pointer-events: none;
}

.tph-bar {
  width: 78px;
  height: 4px;
  border-radius: 99px;
  background: rgba(255, 255, 255, 0.18);
  overflow: hidden;
}

.tph-fill {
  height: 100%;
  background: linear-gradient(90deg, #dfc087, #ffffff);
}

.fade-fast-enter-active,
.fade-fast-leave-active {
  transition: opacity 0.2s ease;
}
.fade-fast-enter-from,
.fade-fast-leave-to {
  opacity: 0;
}
</style>

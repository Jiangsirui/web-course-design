<template>
  <div
    ref="containerRef"
    class="globe-canvas-root"
    :class="[`globe-theme-${theme}`, { 'is-focus-mode': focusMode }]"
    @pointerdown="onPointerDown"
    @pointermove="onPointerMove"
    @pointerup="onPointerUp"
    @pointercancel="cancelLongPress"
    @pointerleave="onPointerLeave"
  >
    <!-- Warm Obsidian Noir vs Architectural Limestone Gallery Backdrop -->
    <div class="globe-studio-backdrop" aria-hidden="true"></div>
    <div class="film-grain" aria-hidden="true"></div>
    <div v-if="theme === 'day'" class="globe-floor-shadow" :class="{ centered: !editorialShift }" aria-hidden="true"></div>

    <!-- Leica / Swiss Precision Long-Press Charge Reticle -->
    <Transition name="tip-pop">
      <div
        v-if="holdIndicator"
        class="antipode-hold-ring"
        :style="{ left: `${holdIndicator.x}px`, top: `${holdIndicator.y}px` }"
      >
        <svg viewBox="0 0 64 64" class="hold-svg">
          <circle cx="32" cy="32" r="27" class="hold-track" />
          <circle
            cx="32"
            cy="32"
            r="27"
            class="hold-fill"
            :style="{ strokeDashoffset: `${169.64 * (1 - holdIndicator.progress)}` }"
          />
        </svg>
        <span class="hold-label">穿心对跖</span>
      </div>
    </Transition>

    <!-- Minimal Rounded Watercolor Hover Callout -->
    <Transition name="tip-pop">
      <div
        v-if="!focusMode && hoveredItem"
        class="editorial-callout"
        :style="{ left: `${hoveredItem.x}px`, top: `${hoveredItem.y}px` }"
      >
        <span class="ec-crosshair" aria-hidden="true"></span>
        <div class="ec-card spatial-glass">
          <template v-if="hoveredItem.kind === 'capsule'">
            <div class="ec-meta-row">
              <span class="ec-kicker">{{ capsuleRuleLabel(hoveredItem.data.unlockRule) }}</span>
              <span class="ec-sep">·</span>
              <span class="ec-sub">{{ hoveredItem.data.placeName }}</span>
            </div>
            <div class="ec-quote">“{{ truncate(hoveredItem.data.message, 28) }}”</div>
          </template>
          <template v-else>
            <img
              v-if="hoveredItem.thumb"
              :src="hoveredItem.thumb"
              :alt="hoveredItem.data.name"
              class="ec-thumb"
            />
            <div class="ec-info">
              <div class="ec-title">{{ hoveredItem.data.name }}</div>
              <div class="ec-meta-row">
                <span class="ec-kicker">{{ hoveredItem.data.rarity }}</span>
                <span class="ec-sep">·</span>
                <span class="ec-sub">{{ hoveredItem.data.country }}</span>
              </div>
            </div>
          </template>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup>
import { onMounted, onUnmounted, ref, watch } from 'vue'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import gsap from 'gsap'
import { LANDMARKS } from '../../data/landmarks'
import { getAntipodeCoord, getCurrentUtcHour, getSunDirectionVector } from '../../utils/astronomy'
import {
  createAtmosphereMaterial,
  createAuroraMaterial,
  createCloudShellMaterial,
  createEarthSurfaceMaterial,
  createFlightArcMaterial,
  createPlanetaryCoreMaterial,
  createSeamlessCloudTexture,
  createTunnelBeamMaterial
} from '../../utils/earthShaders'

const props = defineProps({
  theme: { type: String, default: 'day' },
  solarUtcHour: { type: Number, default: () => getCurrentUtcHour() },
  editorialShift: { type: Boolean, default: false },
  autoRotate: { type: Boolean, default: true },
  focusMode: { type: Boolean, default: false },
  paused: { type: Boolean, default: false },
  drawerOpen: { type: Boolean, default: false },
  litIds: { type: Array, default: () => [] },
  routeStops: { type: Array, default: () => [] },
  capsules: { type: Array, default: () => [] },
  showCapsules: { type: Boolean, default: true },
  highlightPlaces: { type: Array, default: () => [] },
  radarOrigin: { type: Object, default: null },
  selectedCoords: { type: Object, default: null }
})

const emit = defineEmits(['pick-coordinate', 'select-landmark', 'select-capsule', 'antipode-trigger', 'hover-coords'])

const EARTH_RADIUS = 100
const LONG_PRESS_DELAY = 160
const LONG_PRESS_DURATION = 560

const containerRef = ref(null)
const hoveredItem = ref(null)
const holdIndicator = ref(null)

let scene, camera, renderer, controls
let earthMesh, earthMat, cloudsMesh, cloudMat, atmosMesh, atmosMat, auroraMesh, auroraMat
let coreMesh, coreMat, tunnelGroup, tunnelBeamMat
let graticuleGroup, starPoints, starMat
let markerGroup, capsuleGroup, footprintGroup, routeGroup, highlightGroup, pulseGroup
let pulseRings = []
let animFrameId = null
let raycaster = new THREE.Raycaster()
let pointer = new THREE.Vector2()
let downPos = { x: 0, y: 0, time: 0, active: false }
let longPressFired = false
let longPressRaf = null
let pendingHoldHit = null

let markerHitMeshes = []
let capsuleHitMeshes = []
let capsuleOrbs = []
let routeArcMats = []
let radarArcMats = []
let textures = []
let geometries = []
let materials = []
let isFlying = false
let lastCoordEmit = 0

const themeState = { nightMix: props.theme === 'night' ? 1 : 0 }
const xrayState = { mix: 0 }
const lensShiftState = { ratio: props.editorialShift ? -0.175 : 0 }
const currentSunDir = getSunDirectionVector(props.solarUtcHour)

function formatCoord(val, pos, neg) {
  const n = Number(val || 0)
  return `${Math.abs(n).toFixed(2)}°${n >= 0 ? pos : neg}`
}

function truncate(str, max = 34) {
  if (!str) return ''
  return str.length > max ? `${str.slice(0, max)}…` : str
}

function capsuleRuleLabel(rule) {
  const r = String(rule || 'ANYTIME').toUpperCase()
  if (r === 'SUNSET') return '日落胶囊'
  if (r === 'NIGHT') return '星夜胶囊'
  return '时空胶囊'
}

function latLngToVector3(lat, lng, radius = EARTH_RADIUS) {
  const phi = (90 - lat) * (Math.PI / 180)
  const theta = (lng + 180) * (Math.PI / 180)
  const x = -radius * Math.sin(phi) * Math.cos(theta)
  const y = radius * Math.cos(phi)
  const z = radius * Math.sin(phi) * Math.sin(theta)
  return new THREE.Vector3(x, y, z)
}

function vector3ToLatLng(vec) {
  const n = vec.clone().normalize()
  const lat = 90 - Math.acos(Math.max(-1, Math.min(1, n.y))) * (180 / Math.PI)
  let theta = Math.atan2(n.z, -n.x)
  if (theta < 0) theta += Math.PI * 2
  const lng = theta * (180 / Math.PI) - 180
  return {
    lat: Number(lat.toFixed(4)),
    lng: Number(lng.toFixed(4))
  }
}

function applyCameraLensShift() {
  const container = containerRef.value
  if (!container || !camera) return
  const w = container.clientWidth || window.innerWidth
  const h = container.clientHeight || window.innerHeight
  const effectiveRatio = w >= 980 ? lensShiftState.ratio : 0
  if (Math.abs(effectiveRatio) < 0.0005) {
    camera.clearViewOffset()
  } else {
    camera.setViewOffset(w, h, w * effectiveRatio, 0, w, h)
  }
  camera.updateProjectionMatrix()
}

function createStarSpriteTexture() {
  const c = document.createElement('canvas')
  c.width = 64
  c.height = 64
  const ctx = c.getContext('2d')
  const g = ctx.createRadialGradient(32, 32, 0.5, 32, 32, 28)
  g.addColorStop(0, 'rgba(255,252,245,1)')
  g.addColorStop(0.22, 'rgba(225,232,245,0.65)')
  g.addColorStop(1, 'rgba(225,232,245,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, 64, 64)
  const tex = new THREE.CanvasTexture(c)
  textures.push(tex)
  return tex
}

function buildCartographicGraticule() {
  const group = new THREE.Group()
  const lineMat = new THREE.LineBasicMaterial({
    color: props.theme === 'night' ? 0xc2d4f0 : 0x8b7b63,
    transparent: true,
    opacity: props.theme === 'night' ? 0.05 : 0.055,
    depthWrite: false
  })
  materials.push(lineMat)

  const r = EARTH_RADIUS + 0.25
  for (let lat = -60; lat <= 60; lat += 30) {
    const pts = []
    for (let lng = -180; lng <= 180; lng += 5) pts.push(latLngToVector3(lat, lng, r))
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    geometries.push(geo)
    group.add(new THREE.Line(geo, lineMat))
  }
  for (let lng = -180; lng < 180; lng += 30) {
    const pts = []
    for (let lat = -85; lat <= 85; lat += 5) pts.push(latLngToVector3(lat, lng, r))
    const geo = new THREE.BufferGeometry().setFromPoints(pts)
    geometries.push(geo)
    group.add(new THREE.Line(geo, lineMat))
  }
  group.userData.mat = lineMat
  return group
}

function initScene() {
  const container = containerRef.value
  if (!container) return

  const width = container.clientWidth || window.innerWidth
  const height = container.clientHeight || window.innerHeight

  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(32, width / height, 0.5, 2400)
  // Balanced museum framing (~62% viewport height -> symmetric airy breathing space above dock & below top island!)
  camera.position.set(46, 94, -464)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.04
  container.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.052
  controls.enablePan = false
  controls.minDistance = 148
  controls.maxDistance = 520
  controls.rotateSpeed = 0.50
  controls.zoomSpeed = 0.74
  controls.autoRotate = props.autoRotate
  controls.autoRotateSpeed = props.focusMode ? 0.12 : 0.18

  const loader = new THREE.TextureLoader()
  const dayMap = loader.load('/textures/earth-blue-marble.jpg')
  dayMap.colorSpace = THREE.SRGBColorSpace
  dayMap.anisotropy = 8
  const softMap = loader.load('/textures/earth-apple-soft.jpg')
  softMap.colorSpace = THREE.SRGBColorSpace
  softMap.anisotropy = 8
  const nightMap = loader.load('/textures/earth-night.jpg')
  nightMap.colorSpace = THREE.SRGBColorSpace
  nightMap.anisotropy = 8
  const topoMap = loader.load('/textures/earth-topology.png')
  const waterMap = loader.load('/textures/earth-water.png')
  const cloudMap = createSeamlessCloudTexture()
  textures.push(dayMap, softMap, nightMap, topoMap, waterMap, cloudMap)

  // 0. Molten Planetary Inner Core + Antipode Laser Tunnel
  const coreGeo = new THREE.SphereGeometry(22, 40, 40)
  coreMat = createPlanetaryCoreMaterial()
  geometries.push(coreGeo)
  materials.push(coreMat)
  coreMesh = new THREE.Mesh(coreGeo, coreMat)
  coreMesh.visible = false
  scene.add(coreMesh)

  tunnelGroup = new THREE.Group()
  tunnelGroup.visible = false
  tunnelBeamMat = createTunnelBeamMaterial()
  materials.push(tunnelBeamMat)
  scene.add(tunnelGroup)

  // 1. Core ISS-Grade Photorealistic Earth Sphere
  const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 128, 128)
  earthMat = createEarthSurfaceMaterial({ dayMap, softMap, nightMap, topoMap, waterMap, cloudMap })
  geometries.push(earthGeo)
  materials.push(earthMat)
  earthMesh = new THREE.Mesh(earthGeo, earthMat)
  scene.add(earthMesh)

  // 2. Whisper Architectural Graticule
  graticuleGroup = buildCartographicGraticule()
  scene.add(graticuleGroup)

  // 3. Elevated Volumetric Satellite Cloud Layer
  const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS + 1.05, 72, 72)
  cloudMat = createCloudShellMaterial(cloudMap)
  geometries.push(cloudGeo)
  materials.push(cloudMat)
  cloudsMesh = new THREE.Mesh(cloudGeo, cloudMat)
  scene.add(cloudsMesh)

  // 4. Whisper Polar Aurora Veil
  const auroraGeo = new THREE.SphereGeometry(EARTH_RADIUS + 2.15, 72, 48)
  auroraMat = createAuroraMaterial()
  geometries.push(auroraGeo)
  materials.push(auroraMat)
  auroraMesh = new THREE.Mesh(auroraGeo, auroraMat)
  scene.add(auroraMesh)

  // 5. Physically-Feathered Outer Rayleigh Atmosphere Shell
  const atmosGeo = new THREE.SphereGeometry(EARTH_RADIUS * 1.064, 72, 72)
  atmosMat = createAtmosphereMaterial()
  geometries.push(atmosGeo)
  materials.push(atmosMat)
  atmosMesh = new THREE.Mesh(atmosGeo, atmosMat)
  scene.add(atmosMesh)

  // 6. Microscopic Deep-Space Star Dust
  const starGeo = new THREE.BufferGeometry()
  const starCount = 1500
  const starPositions = new Float32Array(starCount * 3)
  const starColors = new Float32Array(starCount * 3)
  for (let i = 0; i < starCount; i++) {
    const r = 520 + Math.random() * 620
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    starPositions[i * 3 + 1] = r * Math.cos(phi)
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
    const tint = Math.random()
    const col = tint > 0.72 ? [0.98, 0.91, 0.80] : tint > 0.38 ? [0.84, 0.90, 0.98] : [0.96, 0.96, 0.96]
    starColors[i * 3] = col[0]
    starColors[i * 3 + 1] = col[1]
    starColors[i * 3 + 2] = col[2]
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
  starGeo.setAttribute('color', new THREE.BufferAttribute(starColors, 3))
  starMat = new THREE.PointsMaterial({
    map: createStarSpriteTexture(),
    vertexColors: true,
    size: 2.1,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    opacity: props.theme === 'night' ? 0.72 : 0.0
  })
  geometries.push(starGeo)
  materials.push(starMat)
  starPoints = new THREE.Points(starGeo, starMat)
  scene.add(starPoints)

  // 7. Pristine Microscopic Landmark Pinpoints (ZERO clunky bullseye rings!)
  markerGroup = new THREE.Group()
  scene.add(markerGroup)
  buildFlagshipMarkers()

  // 8. Delicate Pearlescent Geo Time Capsule Sparks
  capsuleGroup = new THREE.Group()
  scene.add(capsuleGroup)
  rebuildCapsules()

  // 9. Whisper Champagne Footprint Embers
  footprintGroup = new THREE.Group()
  scene.add(footprintGroup)
  rebuildFootprints()

  // 10. Animated Champagne Geodesic Flight Trajectories
  routeGroup = new THREE.Group()
  scene.add(routeGroup)
  rebuildRouteArcs()

  // 11. Mood Teleport Beacons
  highlightGroup = new THREE.Group()
  scene.add(highlightGroup)
  rebuildHighlights()

  // 12. Precision Hairline Selection Pulse
  pulseGroup = new THREE.Group()
  pulseGroup.visible = false
  pulseRings = []
  for (let i = 0; i < 2; i++) {
    const rGeo = new THREE.RingGeometry(1.0, 1.24, 48)
    const rMat = new THREE.MeshBasicMaterial({
      color: i === 0 ? 0xe5cca0 : 0xffffff,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
      depthWrite: false
    })
    geometries.push(rGeo)
    materials.push(rMat)
    const mesh = new THREE.Mesh(rGeo, rMat)
    pulseGroup.add(mesh)
    pulseRings.push(mesh)
  }
  scene.add(pulseGroup)

  syncSolarUniforms(props.solarUtcHour)
  applyThemeImmediate(props.theme)
  applyCameraLensShift()
  window.addEventListener('resize', handleResize)
  renderer.render(scene, camera)
  startLoop()
}

function buildFlagshipMarkers() {
  const hitGeo = new THREE.SphereGeometry(2.1, 10, 10)
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })

  // Microscopic museum-grade jewel pinpoints — keeps the Earth pristine like a Hasselblad orbital photograph!
  const ssrPinGeo = new THREE.OctahedronGeometry(0.46, 0)
  const srPinGeo = new THREE.SphereGeometry(0.28, 10, 10)
  const rPinGeo = new THREE.SphereGeometry(0.18, 8, 8)

  const ssrMat = new THREE.MeshBasicMaterial({ color: 0xe8cfa0 })
  const srMat = new THREE.MeshBasicMaterial({ color: 0xf4f1ea, transparent: true, opacity: 0.72 })
  const rMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.42 })

  geometries.push(hitGeo, ssrPinGeo, srPinGeo, rPinGeo)
  materials.push(hitMat, ssrMat, srMat, rMat)

  markerHitMeshes = []

  LANDMARKS.forEach((lm) => {
    const isSSR = lm.rarity === 'SSR'
    const isSR = lm.rarity === 'SR'
    const normal = latLngToVector3(lm.lat, lm.lng, 1).normalize()

    const hitMesh = new THREE.Mesh(hitGeo, hitMat)
    hitMesh.position.copy(normal.clone().multiplyScalar(EARTH_RADIUS + 0.8))
    hitMesh.userData = { landmark: lm }
    markerGroup.add(hitMesh)
    markerHitMeshes.push(hitMesh)

    const pin = new THREE.Mesh(isSSR ? ssrPinGeo : isSR ? srPinGeo : rPinGeo, isSSR ? ssrMat : isSR ? srMat : rMat)
    pin.position.copy(normal.clone().multiplyScalar(EARTH_RADIUS + (isSSR ? 0.58 : 0.36)))
    pin.lookAt(normal.clone().multiplyScalar(EARTH_RADIUS + 20))
    markerGroup.add(pin)
  })
}

function rebuildCapsules() {
  if (!capsuleGroup) return
  while (capsuleGroup.children.length > 0) {
    const child = capsuleGroup.children.pop()
    child.geometry?.dispose()
    child.material?.dispose()
  }
  capsuleHitMeshes = []
  capsuleOrbs = []
  capsuleGroup.visible = props.showCapsules

  if (!props.showCapsules || !props.capsules?.length) return

  const hitGeo = new THREE.SphereGeometry(2.4, 10, 10)
  const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
  const orbGeo = new THREE.OctahedronGeometry(0.62, 0)

  props.capsules.forEach((cap, idx) => {
    if (cap.lat == null || cap.lng == null) return
    const normal = latLngToVector3(cap.lat, cap.lng, 1).normalize()
    const rule = String(cap.unlockRule || 'ANYTIME').toUpperCase()
    const colorHex = rule === 'SUNSET' ? 0xf2c278 : rule === 'NIGHT' ? 0xc4b8e8 : 0xdbeafe

    const orbMat = new THREE.MeshBasicMaterial({
      color: colorHex,
      transparent: true,
      opacity: 0.9
    })

    const baseAltitude = EARTH_RADIUS + 2.6
    const orb = new THREE.Mesh(orbGeo, orbMat)
    orb.position.copy(normal.clone().multiplyScalar(baseAltitude))
    orb.userData = { normal, baseAltitude, phase: idx * 1.13 }
    capsuleGroup.add(orb)
    capsuleOrbs.push(orb)

    const tetherPts = [
      normal.clone().multiplyScalar(EARTH_RADIUS + 0.32),
      normal.clone().multiplyScalar(baseAltitude)
    ]
    const tetherGeo = new THREE.BufferGeometry().setFromPoints(tetherPts)
    const tetherMat = new THREE.LineBasicMaterial({ color: colorHex, transparent: true, opacity: 0.28 })
    capsuleGroup.add(new THREE.Line(tetherGeo, tetherMat))

    const hitMesh = new THREE.Mesh(hitGeo, hitMat)
    hitMesh.position.copy(normal.clone().multiplyScalar(baseAltitude))
    hitMesh.userData = { capsule: cap }
    capsuleGroup.add(hitMesh)
    capsuleHitMeshes.push(hitMesh)
  })
}

function rebuildFootprints() {
  if (!footprintGroup) return
  while (footprintGroup.children.length > 0) {
    const child = footprintGroup.children.pop()
    child.geometry?.dispose()
    child.material?.dispose()
  }

  // Ultra-subtle champagne star pinpoints (NO clunky bullseye circles!)
  const coreMat = new THREE.MeshBasicMaterial({ color: 0xf4dfb4, transparent: true, opacity: 0.88 })
  const coreGeo = new THREE.SphereGeometry(0.32, 10, 10)

  const seen = new Set()
  props.litIds.forEach((item) => {
    if (typeof item !== 'object' || item.lat == null) return
    const k = `${Number(item.lat).toFixed(2)},${Number(item.lng).toFixed(2)}`
    if (seen.has(k)) return
    seen.add(k)

    const normal = latLngToVector3(item.lat, item.lng, 1).normalize()
    const core = new THREE.Mesh(coreGeo, coreMat)
    core.position.copy(normal.clone().multiplyScalar(EARTH_RADIUS + 0.44))
    footprintGroup.add(core)
  })
}

function rebuildRouteArcs() {
  if (!routeGroup) return
  while (routeGroup.children.length > 0) {
    const child = routeGroup.children.pop()
    child.geometry?.dispose()
    child.material?.dispose()
  }
  routeArcMats = []

  const stops = props.routeStops || []
  if (stops.length === 0) return

  const isNight = props.theme === 'night'
  const beaconGeo = new THREE.RingGeometry(0.9, 1.18, 32)
  const beaconMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xe5cca0 : 0x8f6c38,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.86,
    depthWrite: false
  })

  stops.forEach((st) => {
    const normal = latLngToVector3(st.lat, st.lng, 1).normalize()
    const ring = new THREE.Mesh(beaconGeo, beaconMat)
    ring.position.copy(normal.clone().multiplyScalar(EARTH_RADIUS + 0.55))
    ring.lookAt(normal.clone().multiplyScalar(EARTH_RADIUS + 30))
    routeGroup.add(ring)
  })

  if (stops.length < 2) return

  for (let i = 0; i < stops.length - 1; i++) {
    const p1 = latLngToVector3(stops[i].lat, stops[i].lng, EARTH_RADIUS + 0.55)
    const p2 = latLngToVector3(stops[i + 1].lat, stops[i + 1].lng, EARTH_RADIUS + 0.55)
    const dist = p1.distanceTo(p2)
    const mid = p1.clone().add(p2).multiplyScalar(0.5)
    const lift = EARTH_RADIUS + Math.min(52, Math.max(10, dist * 0.34))
    mid.normalize().multiplyScalar(lift)

    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2)
    const tubeGeo = new THREE.TubeGeometry(curve, 64, 0.28, 8, false)
    const arcMat = createFlightArcMaterial(isNight, i * 0.22)
    routeArcMats.push(arcMat)
    routeGroup.add(new THREE.Mesh(tubeGeo, arcMat))
  }
}

function rebuildHighlights() {
  if (!highlightGroup) return
  while (highlightGroup.children.length > 0) {
    const child = highlightGroup.children.pop()
    child.geometry?.dispose()
    child.material?.dispose()
  }
  radarArcMats = []

  const places = props.highlightPlaces || []
  const origin = props.radarOrigin
  const isNight = props.theme === 'night'

  // 1. Origin city warm coral-gold compass beacon (when Escape Radar is active)
  if (origin && origin.lat != null && origin.lng != null) {
    const on = latLngToVector3(origin.lat, origin.lng, 1).normalize()
    const origOuterGeo = new THREE.RingGeometry(1.7, 2.35, 36)
    const origOuterMat = new THREE.MeshBasicMaterial({
      color: isNight ? 0xf7b974 : 0xd46a34,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.92,
      depthWrite: false
    })
    const origRing = new THREE.Mesh(origOuterGeo, origOuterMat)
    origRing.position.copy(on.clone().multiplyScalar(EARTH_RADIUS + 0.95))
    origRing.lookAt(on.clone().multiplyScalar(EARTH_RADIUS + 34))
    highlightGroup.add(origRing)

    const origDotGeo = new THREE.SphereGeometry(0.95, 16, 16)
    const origDotMat = new THREE.MeshBasicMaterial({ color: isNight ? 0xffe4b2 : 0xc85522 })
    const origDot = new THREE.Mesh(origDotGeo, origDotMat)
    origDot.position.copy(on.clone().multiplyScalar(EARTH_RADIUS + 0.95))
    highlightGroup.add(origDot)
  }

  if (!places.length) return

  // 2. Luminous watercolor beacons on every matched Escape Radar destination
  const ringGeo = new THREE.RingGeometry(1.45, 2.05, 32)
  const ringMat = new THREE.MeshBasicMaterial({
    color: isNight ? 0xf6d88b : 0xd9862e,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.92,
    depthWrite: false
  })
  const coreGeo = new THREE.SphereGeometry(0.75, 14, 14)
  const coreMatBeacon = new THREE.MeshBasicMaterial({
    color: isNight ? 0xfff2c2 : 0xf2a842
  })

  places.forEach((p, idx) => {
    if (p.lat == null || p.lng == null) return
    const n = latLngToVector3(p.lat, p.lng, 1).normalize()
    const ring = new THREE.Mesh(ringGeo, ringMat)
    ring.position.copy(n.clone().multiplyScalar(EARTH_RADIUS + 0.85))
    ring.lookAt(n.clone().multiplyScalar(EARTH_RADIUS + 32))
    highlightGroup.add(ring)

    const dot = new THREE.Mesh(coreGeo, coreMatBeacon)
    dot.position.copy(n.clone().multiplyScalar(EARTH_RADIUS + 0.85))
    highlightGroup.add(dot)

    // 3. Delicate shimmering flight arcs radiating from Origin City to top 5 live matches!
    if (origin && origin.lat != null && origin.lng != null && idx < 5) {
      const p1 = latLngToVector3(origin.lat, origin.lng, EARTH_RADIUS + 0.72)
      const p2 = latLngToVector3(p.lat, p.lng, EARTH_RADIUS + 0.72)
      const dist = p1.distanceTo(p2)
      if (dist > 3.0) {
        const mid = p1.clone().add(p2).multiplyScalar(0.5)
        const lift = EARTH_RADIUS + Math.min(48, Math.max(9, dist * 0.30))
        mid.normalize().multiplyScalar(lift)
        const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2)
        const tubeGeo = new THREE.TubeGeometry(curve, 52, 0.22, 7, false)
        const arcMat = createFlightArcMaterial(isNight, idx * 0.19)
        radarArcMats.push(arcMat)
        highlightGroup.add(new THREE.Mesh(tubeGeo, arcMat))
      }
    }
  })
}

function triggerPulseAt(lat, lng) {
  if (!pulseGroup) return
  const normal = latLngToVector3(lat, lng, 1).normalize()
  pulseGroup.position.copy(normal.clone().multiplyScalar(EARTH_RADIUS + 0.72))
  pulseGroup.lookAt(normal.clone().multiplyScalar(EARTH_RADIUS + 30))
  pulseGroup.visible = true

  pulseRings.forEach((mesh, idx) => {
    gsap.killTweensOf(mesh.scale)
    gsap.killTweensOf(mesh.material)
    mesh.scale.set(0.6, 0.6, 0.6)
    mesh.material.opacity = 0.92
    gsap.to(mesh.scale, {
      x: 4.8 + idx * 1.3,
      y: 4.8 + idx * 1.3,
      z: 4.8 + idx * 1.3,
      duration: 1.35,
      delay: idx * 0.22,
      ease: 'power2.out'
    })
    gsap.to(mesh.material, {
      opacity: 0,
      duration: 1.35,
      delay: idx * 0.22,
      ease: 'power2.out',
      onComplete: () => {
        if (idx === pulseRings.length - 1 && pulseGroup) pulseGroup.visible = false
      }
    })
  })
}

function flyTo(lat, lng, distance = 188, shiftForDrawer = false) {
  if (!camera || !controls) return
  isFlying = true
  controls.autoRotate = false

  const lngOffset = shiftForDrawer ? 12 : 0
  const targetPos = latLngToVector3(lat, lng + lngOffset, distance)
  const startPos = camera.position.clone()

  const progress = { t: 0 }
  const startLen = startPos.length()
  const startDir = startPos.clone().normalize()
  const endDir = targetPos.clone().normalize()

  gsap.killTweensOf(progress)
  gsap.to(progress, {
    t: 1,
    duration: 1.35,
    ease: 'power3.inOut',
    onUpdate: () => {
      const curDir = new THREE.Vector3().copy(startDir).lerp(endDir, progress.t).normalize()
      const arcBoost = Math.sin(progress.t * Math.PI) * 26
      const curDist = THREE.MathUtils.lerp(startLen, distance, progress.t) + arcBoost
      camera.position.copy(curDir.multiplyScalar(curDist))
      controls.update()
    },
    onComplete: () => {
      isFlying = false
    }
  })

  triggerPulseAt(lat, lng)
}

function buildTunnelGeometry(lat, lng) {
  if (!tunnelGroup) return
  while (tunnelGroup.children.length > 0) {
    const c = tunnelGroup.children.pop()
    c.geometry?.dispose()
    if (c.material !== tunnelBeamMat) c.material?.dispose()
  }
  const anti = getAntipodeCoord(lat, lng)
  const pA = latLngToVector3(lat, lng, EARTH_RADIUS + 2.2)
  const pB = latLngToVector3(anti.lat, anti.lng, EARTH_RADIUS + 2.2)
  const lineCurve = new THREE.LineCurve3(pA, pB)
  const beamGeo = new THREE.TubeGeometry(lineCurve, 48, 1.15, 12, false)
  tunnelGroup.add(new THREE.Mesh(beamGeo, tunnelBeamMat))

  const portalGeo = new THREE.RingGeometry(1.5, 2.8, 32)
  const portalMat = new THREE.MeshBasicMaterial({
    color: 0xe8cfa0,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0.9,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  })
  ;[pA, pB].forEach((pt) => {
    const n = pt.clone().normalize()
    const ring = new THREE.Mesh(portalGeo, portalMat)
    ring.position.copy(n.clone().multiplyScalar(EARTH_RADIUS + 0.9))
    ring.lookAt(n.clone().multiplyScalar(EARTH_RADIUS + 35))
    tunnelGroup.add(ring)
  })
}

function setXrayMode(enabled) {
  const target = enabled ? 1 : 0
  if (enabled) {
    if (coreMesh) coreMesh.visible = true
    if (tunnelGroup) tunnelGroup.visible = true
  }
  gsap.killTweensOf(xrayState)
  gsap.to(xrayState, {
    mix: target,
    duration: enabled ? 0.72 : 0.85,
    ease: 'power2.inOut',
    onUpdate: () => {
      if (earthMat) {
        earthMat.uniforms.uXrayMix.value = xrayState.mix
        earthMat.depthWrite = xrayState.mix < 0.08
      }
      if (coreMat) coreMat.uniforms.uOpacity.value = xrayState.mix
      if (tunnelBeamMat) tunnelBeamMat.uniforms.uOpacity.value = xrayState.mix
      if (cloudsMesh) cloudsMesh.visible = xrayState.mix < 0.65
    },
    onComplete: () => {
      if (!enabled) {
        if (coreMesh) coreMesh.visible = false
        if (tunnelGroup) tunnelGroup.visible = false
        if (earthMat) earthMat.depthWrite = true
      }
    }
  })
}

function diveToAntipode(lat, lng) {
  if (!camera || !controls) return
  buildTunnelGeometry(lat, lng)
  setXrayMode(true)
  isFlying = true
  controls.autoRotate = false

  const anti = getAntipodeCoord(lat, lng)
  const startDir = camera.position.clone().normalize()
  const endDir = latLngToVector3(anti.lat, anti.lng, 1).normalize()

  let axis = new THREE.Vector3().crossVectors(startDir, endDir)
  if (axis.lengthSq() < 0.001) {
    axis = new THREE.Vector3(0, 1, 0).cross(startDir)
    if (axis.lengthSq() < 0.001) axis.set(1, 0, 0)
  }
  axis.normalize()
  const angle = Math.acos(Math.max(-1, Math.min(1, startDir.dot(endDir))))
  const startLen = camera.position.length()
  const targetLen = 264
  const prog = { t: 0 }

  gsap.killTweensOf(prog)
  gsap.to(prog, {
    t: 1,
    duration: 2.0,
    ease: 'power2.inOut',
    onUpdate: () => {
      const dir = startDir.clone().applyAxisAngle(axis, angle * prog.t).normalize()
      const pullOut = Math.sin(prog.t * Math.PI) * 56
      const dist = THREE.MathUtils.lerp(startLen, targetLen, prog.t) + pullOut
      camera.position.copy(dir.multiplyScalar(dist))
      controls.update()
    },
    onComplete: () => {
      isFlying = false
      triggerPulseAt(anti.lat, anti.lng)
    }
  })
}

function zoomBy(factor) {
  if (!camera || !controls) return
  const curLen = camera.position.length()
  const nextLen = Math.max(controls.minDistance, Math.min(controls.maxDistance, curLen * factor))
  const dir = camera.position.clone().normalize()
  gsap.to(camera.position, {
    x: dir.x * nextLen,
    y: dir.y * nextLen,
    z: dir.z * nextLen,
    duration: 0.45,
    ease: 'power2.out',
    onUpdate: () => controls.update()
  })
}

function syncSolarUniforms(utcHour) {
  const vec = getSunDirectionVector(utcHour)
  currentSunDir.copy(vec)
  if (earthMat) earthMat.uniforms.uSunDir.value.copy(currentSunDir)
  if (cloudMat) cloudMat.uniforms.uSunDir.value.copy(currentSunDir)
  if (atmosMat) atmosMat.uniforms.uSunDir.value.copy(currentSunDir)
  if (auroraMat) auroraMat.uniforms.uSunDir.value.copy(currentSunDir)
}

function applyThemeUniforms(nightVal) {
  if (earthMat) earthMat.uniforms.uNightMix.value = nightVal
  if (cloudMat) cloudMat.uniforms.uNightMix.value = nightVal
  if (auroraMat) auroraMat.uniforms.uNightMix.value = nightVal
  if (atmosMat) {
    atmosMat.uniforms.uNightMix.value = nightVal
    atmosMat.blending = nightVal > 0.45 ? THREE.AdditiveBlending : THREE.NormalBlending
    atmosMat.needsUpdate = true
  }
  if (starMat) starMat.opacity = nightVal * 0.72
  if (graticuleGroup?.userData?.mat) {
    graticuleGroup.userData.mat.color.setHex(nightVal > 0.5 ? 0xd8c3a5 : 0x5c574e)
    graticuleGroup.userData.mat.opacity = 0.036 + nightVal * 0.014
  }
}

function applyThemeImmediate(theme) {
  themeState.nightMix = theme === 'night' ? 1 : 0
  applyThemeUniforms(themeState.nightMix)
}

function animateThemeTransition(theme) {
  const target = theme === 'night' ? 1 : 0
  gsap.killTweensOf(themeState)
  gsap.to(themeState, {
    nightMix: target,
    duration: 0.75,
    ease: 'power2.inOut',
    onUpdate: () => applyThemeUniforms(themeState.nightMix)
  })
  rebuildRouteArcs()
}

function cancelLongPress() {
  if (longPressRaf) {
    cancelAnimationFrame(longPressRaf)
    longPressRaf = null
  }
  holdIndicator.value = null
  pendingHoldHit = null
  downPos.active = false
}

function onPointerDown(e) {
  if (e.button !== 0 || props.focusMode || !renderer || !camera) return
  downPos = { x: e.clientX, y: e.clientY, time: performance.now(), active: true }
  longPressFired = false
  holdIndicator.value = null

  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)

  const lmHits = raycaster.intersectObjects(markerHitMeshes, false)
  const earthHits = raycaster.intersectObject(earthMesh, false)
  if (lmHits.length > 0) {
    const lm = lmHits[0].object.userData.landmark
    pendingHoldHit = { lat: lm.lat, lng: lm.lng, originCode: lm.id }
  } else if (earthHits.length > 0) {
    const { lat, lng } = vector3ToLatLng(earthHits[0].point)
    pendingHoldHit = { lat, lng, originCode: null }
  } else {
    pendingHoldHit = null
  }

  if (pendingHoldHit) {
    const startTs = performance.now()
    const tickHold = () => {
      if (!downPos.active || !pendingHoldHit) return
      const elapsed = performance.now() - startTs
      if (elapsed >= LONG_PRESS_DELAY) {
        const p = Math.min(1, (elapsed - LONG_PRESS_DELAY) / (LONG_PRESS_DURATION - LONG_PRESS_DELAY))
        holdIndicator.value = { x: downPos.x, y: downPos.y, progress: p }
        if (p >= 1) {
          longPressFired = true
          const hit = pendingHoldHit
          cancelLongPress()
          diveToAntipode(hit.lat, hit.lng)
          emit('antipode-trigger', hit)
          return
        }
      }
      longPressRaf = requestAnimationFrame(tickHold)
    }
    longPressRaf = requestAnimationFrame(tickHold)
  }
}

function onPointerMove(e) {
  if (!renderer || !camera) return

  if (downPos.active) {
    const moveDist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y)
    if (moveDist > 7) cancelLongPress()
  }

  if (props.focusMode) {
    hoveredItem.value = null
    return
  }

  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)

  if (props.showCapsules && capsuleHitMeshes.length > 0) {
    const capHits = raycaster.intersectObjects(capsuleHitMeshes, false)
    if (capHits.length > 0) {
      const hit = capHits[0].object
      const worldPos = hit.position.clone()
      if (worldPos.clone().normalize().dot(camera.position.clone().normalize()) > 0.08) {
        const projected = worldPos.project(camera)
        const sx = (projected.x * 0.5 + 0.5) * rect.width
        const sy = (-projected.y * 0.5 + 0.5) * rect.height
        hoveredItem.value = { kind: 'capsule', x: sx, y: sy, data: hit.userData.capsule }
        renderer.domElement.style.cursor = 'pointer'
        return
      }
    }
  }

  const hits = raycaster.intersectObjects(markerHitMeshes, false)
  if (hits.length > 0) {
    const hit = hits[0].object
    const worldPos = hit.position.clone()
    if (worldPos.clone().normalize().dot(camera.position.clone().normalize()) > 0.12) {
      const projected = worldPos.project(camera)
      const sx = (projected.x * 0.5 + 0.5) * rect.width
      const sy = (-projected.y * 0.5 + 0.5) * rect.height
      const lm = hit.userData.landmark
      const thumb = lm.artworks?.watercolor || lm.artworks?.diorama || ''
      hoveredItem.value = { kind: 'landmark', x: sx, y: sy, data: lm, thumb }
      renderer.domElement.style.cursor = 'pointer'
      emit('hover-coords', { lat: lm.lat, lng: lm.lng, label: lm.name })
      return
    }
  }

  hoveredItem.value = null
  const earthHits = raycaster.intersectObject(earthMesh, false)
  if (earthHits.length > 0) {
    renderer.domElement.style.cursor = 'grab'
    const now = performance.now()
    if (now - lastCoordEmit > 75) {
      lastCoordEmit = now
      emit('hover-coords', vector3ToLatLng(earthHits[0].point))
    }
  } else {
    renderer.domElement.style.cursor = 'default'
  }
}

function onPointerLeave() {
  hoveredItem.value = null
  cancelLongPress()
}

function onPointerUp(e) {
  const wasLongPress = longPressFired
  const dx = e.clientX - downPos.x
  const dy = e.clientY - downPos.y
  const dist = Math.hypot(dx, dy)
  const dt = performance.now() - downPos.time
  cancelLongPress()

  if (wasLongPress || props.focusMode || dist > 6 || dt > 440) return

  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1
  raycaster.setFromCamera(pointer, camera)

  if (props.showCapsules && capsuleHitMeshes.length > 0) {
    const capHits = raycaster.intersectObjects(capsuleHitMeshes, false)
    if (capHits.length > 0) {
      const cap = capHits[0].object.userData.capsule
      triggerPulseAt(cap.lat, cap.lng)
      emit('select-capsule', cap)
      return
    }
  }

  const markerHits = raycaster.intersectObjects(markerHitMeshes, false)
  if (markerHits.length > 0) {
    const lm = markerHits[0].object.userData.landmark
    emit('select-landmark', lm)
    return
  }

  const earthHits = raycaster.intersectObject(earthMesh, false)
  if (earthHits.length > 0) {
    const { lat, lng } = vector3ToLatLng(earthHits[0].point)
    triggerPulseAt(lat, lng)
    emit('pick-coordinate', { lat, lng })
  }
}

function handleResize() {
  const container = containerRef.value
  if (!container || !renderer || !camera) return
  const width = container.clientWidth || window.innerWidth
  const height = container.clientHeight || window.innerHeight
  camera.aspect = width / height
  applyCameraLensShift()
  renderer.setSize(width, height)
}

function startLoop() {
  if (animFrameId !== null || props.paused) return
  animFrameId = requestAnimationFrame(animate)
}

function stopLoop() {
  if (animFrameId !== null) {
    cancelAnimationFrame(animFrameId)
    animFrameId = null
  }
}

function animate() {
  if (props.paused) {
    animFrameId = null
    return
  }
  animFrameId = requestAnimationFrame(animate)
  const t = performance.now() * 0.001

  if (cloudsMesh) cloudsMesh.rotation.y += 0.00018
  if (earthMat) {
    earthMat.uniforms.uTime.value = t
    earthMat.uniforms.uCloudOffset.value = (earthMat.uniforms.uCloudOffset.value + 0.00003) % 1.0
  }
  if (auroraMat) auroraMat.uniforms.uTime.value = t
  if (coreMat && coreMesh?.visible) coreMat.uniforms.uTime.value = t
  if (tunnelBeamMat && tunnelGroup?.visible) tunnelBeamMat.uniforms.uTime.value = t

  if (capsuleOrbs.length > 0) {
    for (let i = 0; i < capsuleOrbs.length; i++) {
      const orb = capsuleOrbs[i]
      const bob = Math.sin(t * 1.55 + orb.userData.phase) * 0.42
      orb.position.copy(orb.userData.normal).multiplyScalar(orb.userData.baseAltitude + bob)
      orb.rotation.y = t * 0.6 + orb.userData.phase
    }
  }
  if (routeArcMats.length > 0) {
    for (let i = 0; i < routeArcMats.length; i++) {
      routeArcMats[i].uniforms.uTime.value = t
    }
  }
  if (radarArcMats.length > 0) {
    for (let i = 0; i < radarArcMats.length; i++) {
      radarArcMats[i].uniforms.uTime.value = t
    }
  }

  controls?.update()
  renderer?.render(scene, camera)
}

let footprintsDirty = false
let routesDirty = false
let capsulesDirty = false

watch(() => props.paused, (isPaused) => {
  if (isPaused) {
    stopLoop()
  } else {
    if (footprintsDirty) { footprintsDirty = false; rebuildFootprints() }
    if (routesDirty) { routesDirty = false; rebuildRouteArcs() }
    if (capsulesDirty) { capsulesDirty = false; rebuildCapsules() }
    startLoop()
  }
})
watch(() => props.theme, (val) => animateThemeTransition(val))
watch(() => props.solarUtcHour, (h) => syncSolarUniforms(h))
watch(() => props.editorialShift, (shift) => {
  gsap.killTweensOf(lensShiftState)
  gsap.to(lensShiftState, {
    ratio: shift ? -0.175 : 0,
    duration: 1.05,
    ease: 'power3.inOut',
    onUpdate: applyCameraLensShift
  })
})
watch(() => props.autoRotate, (val) => {
  if (controls && !isFlying) controls.autoRotate = val
})
watch(() => props.focusMode, (on) => {
  if (controls) {
    controls.autoRotateSpeed = on ? 0.12 : 0.18
    controls.autoRotate = on || props.autoRotate
  }
  if (on && camera) {
    const dir = camera.position.clone().normalize()
    gsap.to(camera.position, {
      x: dir.x * 270,
      y: dir.y * 270,
      z: dir.z * 270,
      duration: 1.4,
      ease: 'power2.inOut',
      onUpdate: () => controls.update()
    })
  }
})
watch(() => props.litIds, () => {
  if (props.paused) footprintsDirty = true
  else rebuildFootprints()
}, { deep: true })
watch(() => props.routeStops, () => {
  if (props.paused) routesDirty = true
  else rebuildRouteArcs()
}, { deep: true })
watch([() => props.capsules, () => props.showCapsules], () => {
  if (props.paused) capsulesDirty = true
  else rebuildCapsules()
}, { deep: true })
watch([() => props.highlightPlaces, () => props.radarOrigin], () => rebuildHighlights(), { deep: true })
watch(
  () => props.selectedCoords,
  (coords) => {
    if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
      flyTo(coords.lat, coords.lng, coords.distance || 188, Boolean(coords.shiftForDrawer ?? props.drawerOpen))
    }
  },
  { deep: true }
)

defineExpose({ flyTo, zoomBy, diveToAntipode, setXrayMode })

onMounted(() => {
  initScene()
})

onUnmounted(() => {
  cancelLongPress()
  stopLoop()
  window.removeEventListener('resize', handleResize)
  controls?.dispose()
  textures.forEach((t) => t.dispose())
  geometries.forEach((g) => g.dispose())
  materials.forEach((m) => m.dispose())
  renderer?.dispose()
  if (renderer?.domElement && renderer.domElement.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement)
  }
})
</script>

<style scoped>
.globe-canvas-root {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  overflow: hidden;
}

.globe-canvas-root :deep(canvas) {
  position: relative;
  z-index: 2;
  display: block;
}

/* Warm Hand-Painted Watercolor Paper Studio Backdrop (100% Unified with Watercolor Earth & Cards!) */
.globe-studio-backdrop {
  position: absolute;
  inset: 0;
  z-index: 0;
  pointer-events: none;
  background:
    radial-gradient(62% 64% at 50% 47%, #fffdf8 0%, #f8f4ec 46%, #eee8dc 82%, #e6dfd1 100%);
  transition: background 0.85s ease;
}

.globe-studio-backdrop::before {
  content: '';
  position: absolute;
  inset: 0;
  background:
    radial-gradient(40% 44% at 22% 20%, rgba(255, 248, 232, 0.72) 0%, transparent 72%),
    radial-gradient(42% 44% at 78% 78%, rgba(212, 234, 246, 0.34) 0%, transparent 72%);
  transition: opacity 0.8s ease;
}

.globe-theme-night .globe-studio-backdrop {
  background:
    radial-gradient(56% 58% at 50% 48%, #182138 0%, #0f1526 52%, #090c17 100%);
}

.globe-theme-night .globe-studio-backdrop::before {
  opacity: 0;
}

/* Subtle 2.2% Warm Fine Paper / Film Grain */
.film-grain {
  position: absolute;
  inset: 0;
  z-index: 3;
  pointer-events: none;
  opacity: 0.024;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23n)' opacity='1'/%3E%3C/svg%3E");
}

.globe-floor-shadow {
  position: absolute;
  left: 50%;
  bottom: 12%;
  width: min(30vw, 310px);
  height: 36px;
  transform: translateX(-50%);
  border-radius: 50%;
  z-index: 1;
  pointer-events: none;
  background: radial-gradient(ellipse at 50% 50%, rgba(110, 96, 76, 0.14) 0%, rgba(110, 96, 76, 0.045) 50%, transparent 78%);
  transition: left 0.9s cubic-bezier(0.22, 1, 0.36, 1);
}

.globe-floor-shadow.centered {
  left: 50%;
}

/* Long-Press Antipode Core Charge Reticle */
.antipode-hold-ring {
  position: fixed;
  transform: translate(-50%, -50%);
  z-index: 50;
  pointer-events: none;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.hold-svg {
  width: 64px;
  height: 64px;
  transform: rotate(-90deg);
}

.hold-track {
  fill: rgba(10, 10, 12, 0.36);
  stroke: rgba(244, 241, 234, 0.18);
  stroke-width: 1;
}

.hold-fill {
  fill: none;
  stroke: #e2caa0;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-dasharray: 169.64;
}

.hold-label {
  font-family: var(--font-rounded);
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--text-primary);
  background: var(--glass-bg-strong);
  backdrop-filter: blur(16px);
  padding: 6px 14px;
  border-radius: 999px;
  border: 1px solid rgba(176, 138, 72, 0.34);
  box-shadow: var(--shadow-pill);
}

/* Soft Porcelain Hover Reticle + Rounded Callout */
.editorial-callout {
  position: fixed;
  transform: translate(0, -50%);
  z-index: 40;
  pointer-events: none;
  display: flex;
  align-items: center;
  gap: 14px;
}

.ec-crosshair {
  position: relative;
  width: 18px;
  height: 18px;
  transform: translateX(-9px);
  border-radius: 50%;
  border: 1.5px solid rgba(186, 146, 82, 0.85);
  background: rgba(255, 255, 255, 0.25);
  box-shadow: 0 0 12px rgba(186, 146, 82, 0.32);
  flex-shrink: 0;
}

.ec-crosshair::after {
  content: '';
  position: absolute;
  left: 18px;
  top: 50%;
  width: 14px;
  height: 1px;
  background: rgba(186, 146, 82, 0.55);
}

.ec-card {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 8px 15px 8px 8px;
  border-radius: 20px;
  max-width: 276px;
}

.ec-thumb {
  width: 46px;
  height: 46px;
  border-radius: 13px;
  object-fit: cover;
  flex-shrink: 0;
  box-shadow: 0 4px 10px rgba(42, 34, 22, 0.12);
}

.ec-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}

.ec-meta-row {
  display: flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-rounded);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.03em;
}

.ec-kicker {
  color: var(--accent-champagne, #a98146);
}

.ec-sep {
  opacity: 0.35;
}

.ec-sub {
  color: var(--text-muted);
  font-weight: 500;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ec-title {
  font-family: var(--font-rounded);
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--text-primary);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.ec-quote {
  font-size: 12px;
  line-height: 1.45;
  color: var(--text-primary);
  margin: 2px 0;
}

.ec-coord {
  font-family: var(--font-mono);
  font-size: 9.5px;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}

.tip-pop-enter-active,
.tip-pop-leave-active {
  transition: opacity 0.16s ease, transform 0.2s cubic-bezier(0.22, 1, 0.36, 1);
}
.tip-pop-enter-from,
.tip-pop-leave-to {
  opacity: 0;
  transform: translate(0, -44%) scale(0.97);
}
</style>

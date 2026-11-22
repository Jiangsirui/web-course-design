<template>
  <div ref="containerRef" class="globe-canvas-root" @pointerdown="onPointerDown" @pointermove="onPointerMove" @pointerup="onPointerUp">
    <!-- Floating hover tooltip over flagship markers -->
    <Transition name="fade-fast">
      <div
        v-if="hoveredMarker"
        class="marker-tooltip glass-pill"
        :style="{ left: `${hoveredMarker.x}px`, top: `${hoveredMarker.y}px` }"
      >
        <span class="tooltip-rarity" :class="`r-${hoveredMarker.data.rarity}`">{{ hoveredMarker.data.rarity }}</span>
        <span class="tooltip-name">{{ hoveredMarker.data.name }}</span>
        <span class="tooltip-country">{{ hoveredMarker.data.country }}</span>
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

const props = defineProps({
  theme: { type: String, default: 'day' },
  autoRotate: { type: Boolean, default: true },
  drawerOpen: { type: Boolean, default: false },
  litIds: { type: Array, default: () => [] },
  routeStops: { type: Array, default: () => [] },
  selectedCoords: { type: Object, default: null }
})

const emit = defineEmits(['pick-coordinate', 'select-landmark'])

const EARTH_RADIUS = 100
const containerRef = ref(null)
const hoveredMarker = ref(null)

let scene, camera, renderer, controls
let earthMesh, cloudsMesh, atmosMesh, starPoints
let ambientLight, hemiLight, sunLight, rimLight
let markerGroup, footprintGroup, routeGroup, pulseRingMesh
let animFrameId = null
let raycaster = new THREE.Raycaster()
let pointer = new THREE.Vector2()
let downPos = { x: 0, y: 0, time: 0 }
let markerSprites = []
let routeAnimators = []
let textures = []
let geometries = []
let materials = []
let isFlying = false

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

function createSoftCloudCanvasTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 512
  const ctx = canvas.getContext('2d')
  ctx.clearRect(0, 0, canvas.width, canvas.height)

  // Soft wispy atmospheric cloud swirls
  for (let i = 0; i < 160; i++) {
    const x = Math.random() * canvas.width
    const y = 36 + Math.random() * (canvas.height - 72)
    const rx = 28 + Math.random() * 95
    const ry = 8 + Math.random() * 24
    const grad = ctx.createRadialGradient(x, y, 2, x, y, rx)
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.24)')
    grad.addColorStop(0.55, 'rgba(255, 255, 255, 0.08)')
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)')
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate((Math.random() - 0.5) * 0.45)
    ctx.scale(1, ry / rx)
    ctx.beginPath()
    ctx.arc(0, 0, rx, 0, Math.PI * 2)
    ctx.fillStyle = grad
    ctx.fill()
    ctx.restore()
  }
  const tex = new THREE.CanvasTexture(canvas)
  tex.wrapS = THREE.RepeatWrapping
  textures.push(tex)
  return tex
}

function createGlowSpriteTexture(innerColor, outerColor) {
  const canvas = document.createElement('canvas')
  canvas.width = 128
  canvas.height = 128
  const ctx = canvas.getContext('2d')
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
  grad.addColorStop(0, '#ffffff')
  grad.addColorStop(0.24, innerColor)
  grad.addColorStop(0.58, outerColor)
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  ctx.fillStyle = grad
  ctx.fillRect(0, 0, 128, 128)
  const tex = new THREE.CanvasTexture(canvas)
  textures.push(tex)
  return tex
}

function initScene() {
  const container = containerRef.value
  if (!container) return

  const width = container.clientWidth || window.innerWidth
  const height = container.clientHeight || window.innerHeight

  scene = new THREE.Scene()
  camera = new THREE.PerspectiveCamera(42, width / height, 0.5, 2000)
  camera.position.set(-85, 68, 255)

  renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.setSize(width, height)
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.06
  container.appendChild(renderer.domElement)

  controls = new OrbitControls(camera, renderer.domElement)
  controls.enableDamping = true
  controls.dampingFactor = 0.065
  controls.enablePan = false
  controls.minDistance = 132
  controls.maxDistance = 420
  controls.rotateSpeed = 0.65
  controls.zoomSpeed = 0.85
  controls.autoRotate = props.autoRotate
  controls.autoRotateSpeed = 0.36

  // Gentle studio lighting for Apple Maps soft daylight aesthetic
  ambientLight = new THREE.AmbientLight(0xf6faff, 0.72)
  scene.add(ambientLight)

  hemiLight = new THREE.HemisphereLight(0xf2f8ff, 0x9cb8d4, 1.05)
  scene.add(hemiLight)

  sunLight = new THREE.DirectionalLight(0xfff9ef, 1.15)
  sunLight.position.set(220, 140, 210)
  scene.add(sunLight)

  rimLight = new THREE.DirectionalLight(0xa7d0f5, 0.48)
  rimLight.position.set(-210, -80, -160)
  scene.add(rimLight)

  // Load Earth textures
  const loader = new THREE.TextureLoader()
  const softTex = loader.load('/textures/earth-apple-soft.jpg')
  softTex.colorSpace = THREE.SRGBColorSpace
  softTex.anisotropy = 8
  const topoTex = loader.load('/textures/earth-topology.png')
  const waterTex = loader.load('/textures/earth-water.png')
  textures.push(softTex, topoTex, waterTex)

  const earthGeo = new THREE.SphereGeometry(EARTH_RADIUS, 96, 96)
  const earthMat = new THREE.MeshStandardMaterial({
    map: softTex,
    bumpMap: topoTex,
    bumpScale: 1.5,
    roughnessMap: waterTex,
    roughness: 0.78,
    metalness: 0.04
  })
  geometries.push(earthGeo)
  materials.push(earthMat)

  earthMesh = new THREE.Mesh(earthGeo, earthMat)
  scene.add(earthMesh)

  // Soft translucent cloud veil
  const cloudGeo = new THREE.SphereGeometry(EARTH_RADIUS + 1.1, 64, 64)
  const cloudMat = new THREE.MeshLambertMaterial({
    map: createSoftCloudCanvasTexture(),
    transparent: true,
    opacity: 0.55,
    depthWrite: false
  })
  geometries.push(cloudGeo)
  materials.push(cloudMat)
  cloudsMesh = new THREE.Mesh(cloudGeo, cloudMat)
  scene.add(cloudsMesh)

  // Custom GLSL Fresnel Atmosphere Glow Shell
  const atmosGeo = new THREE.SphereGeometry(EARTH_RADIUS + 6.5, 64, 64)
  const atmosMat = new THREE.ShaderMaterial({
    uniforms: {
      glowColor: { value: new THREE.Color(0x8ec5f2) },
      intensity: { value: 0.65 }
    },
    vertexShader: `
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vNormal = normalize(normalMatrix * normal);
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        vViewPos = -mvPosition.xyz;
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform vec3 glowColor;
      uniform float intensity;
      varying vec3 vNormal;
      varying vec3 vViewPos;
      void main() {
        vec3 viewDir = normalize(vViewPos);
        float rim = clamp(0.68 - dot(vNormal, viewDir), 0.0, 1.0);
        float alpha = pow(rim, 2.8) * intensity;
        gl_FragColor = vec4(glowColor, alpha);
      }
    `,
    side: THREE.BackSide,
    blending: THREE.AdditiveBlending,
    transparent: true,
    depthWrite: false
  })
  geometries.push(atmosGeo)
  materials.push(atmosMat)
  atmosMesh = new THREE.Mesh(atmosGeo, atmosMat)
  scene.add(atmosMesh)

  // Subtle ambient star/dust field (more visible in night mode)
  const starGeo = new THREE.BufferGeometry()
  const starCount = 900
  const starPositions = new Float32Array(starCount * 3)
  for (let i = 0; i < starCount; i++) {
    const r = 460 + Math.random() * 420
    const theta = Math.random() * Math.PI * 2
    const phi = Math.acos(2 * Math.random() - 1)
    starPositions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
    starPositions[i * 3 + 1] = r * Math.cos(phi)
    starPositions[i * 3 + 2] = r * Math.sin(phi) * Math.sin(theta)
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3))
  const starMat = new THREE.PointsMaterial({
    color: 0xcfe4fa,
    size: 1.8,
    transparent: true,
    opacity: props.theme === 'night' ? 0.65 : 0.14
  })
  geometries.push(starGeo)
  materials.push(starMat)
  starPoints = new THREE.Points(starGeo, starMat)
  scene.add(starPoints)

  // Flagship landmark markers
  markerGroup = new THREE.Group()
  scene.add(markerGroup)
  buildFlagshipMarkers()

  // Lit footprint group
  footprintGroup = new THREE.Group()
  scene.add(footprintGroup)
  rebuildFootprints()

  // Route curves group
  routeGroup = new THREE.Group()
  scene.add(routeGroup)
  rebuildRouteArcs()

  // Pulse selection ring
  const ringGeo = new THREE.RingGeometry(1.1, 2.1, 40)
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    side: THREE.DoubleSide,
    transparent: true,
    opacity: 0,
    depthWrite: false
  })
  geometries.push(ringGeo)
  materials.push(ringMat)
  pulseRingMesh = new THREE.Mesh(ringGeo, ringMat)
  pulseRingMesh.visible = false
  scene.add(pulseRingMesh)

  applyThemeLighting(props.theme)
  window.addEventListener('resize', handleResize)
  animate()
}

function buildFlagshipMarkers() {
  const ssrTex = createGlowSpriteTexture('rgba(255, 221, 138, 0.96)', 'rgba(240, 178, 92, 0.40)')
  const srTex = createGlowSpriteTexture('rgba(165, 224, 255, 0.94)', 'rgba(72, 162, 224, 0.34)')
  const rTex = createGlowSpriteTexture('rgba(182, 240, 218, 0.88)', 'rgba(84, 184, 152, 0.28)')

  // Shared core pin geometries & materials for clean GPU memory across all 100 world landmarks
  const dotGeoSSR = new THREE.SphereGeometry(0.95, 14, 14)
  const dotGeoSR = new THREE.SphereGeometry(0.72, 12, 12)
  const dotGeoR = new THREE.SphereGeometry(0.46, 10, 10)
  const dotMatSSR = new THREE.MeshBasicMaterial({ color: 0xf5be64 })
  const dotMatSR = new THREE.MeshBasicMaterial({ color: 0x5ab4eb })
  const dotMatR = new THREE.MeshBasicMaterial({ color: 0x62c4a3 })
  geometries.push(dotGeoSSR, dotGeoSR, dotGeoR)
  materials.push(dotMatSSR, dotMatSR, dotMatR)

  markerSprites = []
  LANDMARKS.forEach((lm) => {
    const isSSR = lm.rarity === 'SSR'
    const isSR = lm.rarity === 'SR'
    const pos = latLngToVector3(lm.lat, lm.lng, EARTH_RADIUS + (isSSR ? 1.55 : isSR ? 1.35 : 1.15))
    const tex = isSSR ? ssrTex : isSR ? srTex : rTex

    const spriteMat = new THREE.SpriteMaterial({
      map: tex,
      transparent: true,
      depthWrite: false
    })
    materials.push(spriteMat)
    const sprite = new THREE.Sprite(spriteMat)
    sprite.position.copy(pos)
    const baseScale = isSSR ? 6.8 : isSR ? 4.8 : 3.1
    sprite.scale.set(baseScale, baseScale, 1)
    sprite.userData = { landmark: lm, baseScale, phase: Math.random() * Math.PI * 2 }
    markerGroup.add(sprite)
    markerSprites.push(sprite)

    // Pin dot core on surface
    const dot = new THREE.Mesh(
      isSSR ? dotGeoSSR : isSR ? dotGeoSR : dotGeoR,
      isSSR ? dotMatSSR : isSR ? dotMatSR : dotMatR
    )
    dot.position.copy(latLngToVector3(lm.lat, lm.lng, EARTH_RADIUS + 0.42))
    markerGroup.add(dot)
  })
}

function rebuildFootprints() {
  if (!footprintGroup) return
  while (footprintGroup.children.length > 0) {
    const child = footprintGroup.children.pop()
    child.geometry?.dispose()
    child.material?.dispose()
  }
  const litTex = createGlowSpriteTexture('rgba(255, 241, 198, 0.95)', 'rgba(246, 195, 112, 0.4)')
  props.litIds.forEach((item) => {
    if (typeof item !== 'object' || item.lat == null) return
    const pos = latLngToVector3(item.lat, item.lng, EARTH_RADIUS + 1.1)
    const mat = new THREE.SpriteMaterial({ map: litTex, transparent: true, depthWrite: false })
    const sp = new THREE.Sprite(mat)
    sp.position.copy(pos)
    sp.scale.set(4.6, 4.6, 1)
    footprintGroup.add(sp)
  })
}

function rebuildRouteArcs() {
  if (!routeGroup) return
  while (routeGroup.children.length > 0) {
    const child = routeGroup.children.pop()
    child.geometry?.dispose()
    child.material?.dispose()
  }
  routeAnimators = []

  const stops = props.routeStops || []
  if (stops.length < 2) return

  for (let i = 0; i < stops.length - 1; i++) {
    const p1 = latLngToVector3(stops[i].lat, stops[i].lng, EARTH_RADIUS + 0.6)
    const p2 = latLngToVector3(stops[i + 1].lat, stops[i + 1].lng, EARTH_RADIUS + 0.6)
    const dist = p1.distanceTo(p2)
    const mid = p1.clone().add(p2).multiplyScalar(0.5)
    const lift = EARTH_RADIUS + Math.min(48, Math.max(8, dist * 0.32))
    mid.normalize().multiplyScalar(lift)

    const curve = new THREE.QuadraticBezierCurve3(p1, mid, p2)
    const tubeGeo = new THREE.TubeGeometry(curve, 52, 0.45, 8, false)
    const tubeMat = new THREE.MeshBasicMaterial({
      color: props.theme === 'night' ? 0x87d5ff : 0x3b8bb8,
      transparent: true,
      opacity: 0.78
    })
    const tubeMesh = new THREE.Mesh(tubeGeo, tubeMat)
    routeGroup.add(tubeMesh)

    // Animated traveler spark along the arc
    const sparkGeo = new THREE.SphereGeometry(1.15, 12, 12)
    const sparkMat = new THREE.MeshBasicMaterial({ color: 0xffe49e })
    const spark = new THREE.Mesh(sparkGeo, sparkMat)
    routeGroup.add(spark)
    routeAnimators.push({ curve, mesh: spark, offset: i * 0.25 })
  }
}

function triggerPulseAt(lat, lng) {
  if (!pulseRingMesh) return
  const pos = latLngToVector3(lat, lng, EARTH_RADIUS + 0.85)
  pulseRingMesh.position.copy(pos)
  pulseRingMesh.lookAt(pos.clone().multiplyScalar(2))
  pulseRingMesh.scale.set(1, 1, 1)
  pulseRingMesh.material.opacity = 0.95
  pulseRingMesh.visible = true

  gsap.killTweensOf(pulseRingMesh.scale)
  gsap.killTweensOf(pulseRingMesh.material)
  gsap.to(pulseRingMesh.scale, { x: 4.5, y: 4.5, z: 4.5, duration: 1.25, ease: 'power2.out' })
  gsap.to(pulseRingMesh.material, {
    opacity: 0,
    duration: 1.25,
    ease: 'power2.out',
    onComplete: () => {
      if (pulseRingMesh) pulseRingMesh.visible = false
    }
  })
}

function flyTo(lat, lng, distance = 185, shiftForDrawer = true) {
  if (!camera || !controls) return
  isFlying = true
  controls.autoRotate = false

  // Offset slightly east so target visually sits left-of-center when right drawer is open
  const lngOffset = shiftForDrawer ? 12 : 0
  const targetPos = latLngToVector3(lat, lng + lngOffset, distance)
  const startPos = camera.position.clone()

  // Spherical slerp-like interpolation so camera never clips inside the globe
  const progress = { t: 0 }
  const startLen = startPos.length()
  const startDir = startPos.clone().normalize()
  const endDir = targetPos.clone().normalize()

  gsap.killTweensOf(progress)
  gsap.to(progress, {
    t: 1,
    duration: 1.45,
    ease: 'power3.inOut',
    onUpdate: () => {
      const curDir = new THREE.Vector3().copy(startDir).lerp(endDir, progress.t).normalize()
      // Subtle arc lift midway during long flights
      const arcBoost = Math.sin(progress.t * Math.PI) * 32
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

function applyThemeLighting(theme) {
  if (!ambientLight || !atmosMesh) return
  if (theme === 'night') {
    ambientLight.intensity = 0.42
    hemiLight.intensity = 0.55
    sunLight.intensity = 0.92
    sunLight.color.setHex(0xdcebff)
    atmosMesh.material.uniforms.glowColor.value.setHex(0x56a3e8)
    atmosMesh.material.uniforms.intensity.value = 0.78
    if (starPoints) starPoints.material.opacity = 0.75
  } else {
    ambientLight.intensity = 0.76
    hemiLight.intensity = 1.08
    sunLight.intensity = 1.15
    sunLight.color.setHex(0xfff9ef)
    atmosMesh.material.uniforms.glowColor.value.setHex(0x8bc7f5)
    atmosMesh.material.uniforms.intensity.value = 0.62
    if (starPoints) starPoints.material.opacity = 0.14
  }
}

function onPointerDown(e) {
  downPos = { x: e.clientX, y: e.clientY, time: performance.now() }
}

function onPointerMove(e) {
  if (!renderer || !camera) return
  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(pointer, camera)
  const hits = raycaster.intersectObjects(markerSprites, false)
  if (hits.length > 0) {
    const sprite = hits[0].object
    const worldPos = sprite.position.clone()
    // Ensure marker is on front-facing hemisphere
    const camDir = camera.position.clone().normalize()
    if (worldPos.clone().normalize().dot(camDir) > 0.15) {
      const projected = worldPos.project(camera)
      const sx = (projected.x * 0.5 + 0.5) * rect.width
      const sy = (-projected.y * 0.5 + 0.5) * rect.height
      hoveredMarker.value = { x: sx, y: sy - 18, data: sprite.userData.landmark }
      renderer.domElement.style.cursor = 'pointer'
      return
    }
  }
  hoveredMarker.value = null
  const earthHits = raycaster.intersectObject(earthMesh, false)
  renderer.domElement.style.cursor = earthHits.length > 0 ? 'grab' : 'default'
}

function onPointerUp(e) {
  const dx = e.clientX - downPos.x
  const dy = e.clientY - downPos.y
  const dist = Math.hypot(dx, dy)
  if (dist > 6 || performance.now() - downPos.time > 450) return

  const rect = renderer.domElement.getBoundingClientRect()
  pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1
  pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1

  raycaster.setFromCamera(pointer, camera)
  const markerHits = raycaster.intersectObjects(markerSprites, false)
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
  camera.updateProjectionMatrix()
  renderer.setSize(width, height)
}

function animate() {
  animFrameId = requestAnimationFrame(animate)
  const t = performance.now() * 0.001

  if (cloudsMesh) {
    cloudsMesh.rotation.y += 0.00022
  }
  if (markerSprites.length > 0) {
    markerSprites.forEach((sp) => {
      const { baseScale, phase } = sp.userData
      const pulse = 1 + Math.sin(t * 2.2 + phase) * 0.14
      sp.scale.set(baseScale * pulse, baseScale * pulse, 1)
    })
  }
  if (routeAnimators.length > 0) {
    routeAnimators.forEach((item) => {
      const u = (t * 0.24 + item.offset) % 1
      item.mesh.position.copy(item.curve.getPointAt(u))
    })
  }

  controls?.update()
  renderer?.render(scene, camera)
}

watch(() => props.theme, (val) => applyThemeLighting(val))
watch(() => props.autoRotate, (val) => {
  if (controls && !isFlying) controls.autoRotate = val
})
watch(() => props.litIds, () => rebuildFootprints(), { deep: true })
watch(() => props.routeStops, () => rebuildRouteArcs(), { deep: true })
watch(
  () => props.selectedCoords,
  (coords) => {
    if (coords && typeof coords.lat === 'number' && typeof coords.lng === 'number') {
      flyTo(coords.lat, coords.lng, coords.distance || 182, props.drawerOpen)
    }
  },
  { deep: true }
)

onMounted(() => {
  initScene()
})

onUnmounted(() => {
  if (animFrameId) cancelAnimationFrame(animFrameId)
  window.removeEventListener('resize', handleResize)
  controls?.dispose()
  geometries.forEach((g) => g.dispose())
  materials.forEach((m) => m.dispose())
  textures.forEach((t) => t.dispose())
  renderer?.dispose()
  if (renderer?.domElement?.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement)
  }
})

defineExpose({ flyTo })
</script>

<style scoped>
.globe-canvas-root {
  position: fixed;
  inset: 0;
  z-index: 1;
}

.marker-tooltip {
  position: fixed;
  transform: translate(-50%, -100%);
  pointer-events: none;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 11px;
  border-radius: 999px;
  font-size: 12px;
  z-index: 25;
  white-space: nowrap;
}

.tooltip-rarity {
  font-size: 10px;
  font-weight: 700;
  padding: 1px 6px;
  border-radius: 99px;
}

.tooltip-rarity.r-SSR {
  background: linear-gradient(135deg, #f3cb77, #dfa145);
  color: #3f2804;
}

.tooltip-rarity.r-SR {
  background: linear-gradient(135deg, #8ccbf5, #839ef2);
  color: #0e2444;
}

.tooltip-rarity.r-R {
  background: rgba(112, 178, 152, 0.25);
  color: #205c49;
}

.tooltip-name {
  font-weight: 600;
  color: var(--text-primary);
}

.tooltip-country {
  color: var(--text-muted);
  font-size: 11px;
}

.fade-fast-enter-active,
.fade-fast-leave-active {
  transition: opacity 0.16s ease, transform 0.16s ease;
}
.fade-fast-enter-from,
.fade-fast-leave-to {
  opacity: 0;
  transform: translate(-50%, -90%);
}
</style>

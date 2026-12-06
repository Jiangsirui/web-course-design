import { buildCollectorCardFrontCanvases } from './cardTextureBuilder'
import { COLLECTOR_FOIL_FRAGMENT_BODY } from './collectorFoilShader'

/**
 * Single-Context High-DPI WebGL Physically-Based Holographic Collector Card Engine
 * - Uses EXACTLY ONE shared offscreen WebGL context for the entire application (zero context limit issues!)
 * - Renders true linear-space PBR SAR micro-grooves, 3D raised metallic filigree emboss, Topps Chrome/Superfractor
 *   dispersion, selective ink-over-foil contrast, and 3D half-vector micro-facet starlight sparkles at 60fps!
 * - Blits seamlessly onto each card's local 2D canvas so Chromium `preserve-3d` flips, rounded corners & 5-card spreads
 *   stay 100% smooth and hardware-accelerated!
 */

const VERT_SRC = /* glsl */ `
  attribute vec2 aPos;
  uniform vec2 uTilt; // (rxRad, ryRad)

  varying vec2 vUv;
  varying vec3 vNormalView;
  varying vec3 vViewPos;

  void main() {
    vUv = aPos * 0.5 + 0.5;
    // Physically rotate card surface normal & local position by exact card tilt (rx, ry)!
    float cx = cos(uTilt.x);
    float sx = sin(uTilt.x);
    float cy = cos(uTilt.y);
    float sy = sin(uTilt.y);

    // Local normal (0, 0, 1) rotated by Rx then Ry
    vec3 n1 = vec3(0.0, -sx, cx);
    vec3 n2 = vec3(n1.z * sy, n1.y, n1.z * cy);
    vNormalView = normalize(n2);

    // Perspective view ray across the 5:7 collector slab toward camera at z = 3.2
    vec3 localP = vec3(aPos.x * 0.5, aPos.y * 0.7, 0.0);
    vec3 p1 = vec3(localP.x, localP.y * cx, localP.y * sx);
    vec3 p2 = vec3(p1.x * cy + p1.z * sy, p1.y, -p1.x * sy + p1.z * cy);
    vViewPos = vec3(0.0, 0.0, 3.2) - p2;

    gl_Position = vec4(aPos, 0.0, 1.0);
  }
`

const FRAG_SRC = /* glsl */ `
  precision highp float;
  ${COLLECTOR_FOIL_FRAGMENT_BODY}
`

let glCanvas = null
let gl = null
let program = null
let quadBuf = null
let uniforms = null
let initFailed = false

const MAX_GL_TEXTURES = 28
const MAX_GL_W = 360
const MAX_GL_H = 504
const COMPACT_W = 192
const COMPACT_H = 269
const texEntryMap = new Map() // key -> { status: 'loading' | 'ready' | 'error', albedoTex, maskTex, flowTex, sceneId, promise }
const ctx2dCache = new WeakMap()

function getCached2dContext(targetCanvas) {
  let ctx = ctx2dCache.get(targetCanvas)
  if (!ctx) {
    ctx = targetCanvas.getContext('2d', { alpha: false })
    if (ctx) ctx2dCache.set(targetCanvas, ctx)
  }
  return ctx
}

function compileShader(context, type, src) {
  const sh = context.createShader(type)
  context.shaderSource(sh, src)
  context.compileShader(sh)
  if (!context.getShaderParameter(sh, context.COMPILE_STATUS)) {
    console.warn('[foilCardWebGL] Shader compile error:', context.getShaderInfoLog(sh))
    context.deleteShader(sh)
    return null
  }
  return sh
}

function ensureWebGL() {
  if (gl) return true
  if (initFailed) return false

  try {
    glCanvas = document.createElement('canvas')
    glCanvas.width = MAX_GL_W
    glCanvas.height = MAX_GL_H
    // Fullscreen 2-triangle quad needs ZERO MSAA (`antialias: false` avoids 4x MSAA resolve stalls on Windows ANGLE!)
    gl =
      glCanvas.getContext('webgl', {
        alpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        premultipliedAlpha: false,
        preserveDrawingBuffer: false,
        powerPreference: 'high-performance'
      }) ||
      glCanvas.getContext('experimental-webgl')

    if (!gl) {
      initFailed = true
      return false
    }

    const vs = compileShader(gl, gl.VERTEX_SHADER, VERT_SRC)
    const fs = compileShader(gl, gl.FRAGMENT_SHADER, FRAG_SRC)
    if (!vs || !fs) {
      initFailed = true
      return false
    }

    program = gl.createProgram()
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('[foilCardWebGL] Program link error:', gl.getProgramInfoLog(program))
      initFailed = true
      return false
    }
    gl.deleteShader(vs)
    gl.deleteShader(fs)

    quadBuf = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf)
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW)

    uniforms = {
      aPos: gl.getAttribLocation(program, 'aPos'),
      uAlbedo: gl.getUniformLocation(program, 'uAlbedo'),
      uFoilMask: gl.getUniformLocation(program, 'uFoilMask'),
      uFlowMap: gl.getUniformLocation(program, 'uFlowMap'),
      uRarityTier: gl.getUniformLocation(program, 'uRarityTier'),
      uSceneId: gl.getUniformLocation(program, 'uSceneId'),
      uHoloStrength: gl.getUniformLocation(program, 'uHoloStrength'),
      uOpacity: gl.getUniformLocation(program, 'uOpacity'),
      uTime: gl.getUniformLocation(program, 'uTime'),
      uTilt: gl.getUniformLocation(program, 'uTilt'),
      uLightPos: gl.getUniformLocation(program, 'uLightPos'),
      uHyp: gl.getUniformLocation(program, 'uHyp')
    }

    gl.useProgram(program)
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf)
    gl.enableVertexAttribArray(uniforms.aPos)
    gl.vertexAttribPointer(uniforms.aPos, 2, gl.FLOAT, false, 0, 0)
    gl.uniform1i(uniforms.uAlbedo, 0)
    gl.uniform1i(uniforms.uFoilMask, 1)
    gl.uniform1i(uniforms.uFlowMap, 2)

    return true
  } catch (err) {
    console.warn('[foilCardWebGL] Init failed:', err)
    initFailed = true
    return false
  }
}

function uploadCanvasTexture(srcCanvas) {
  const tex = gl.createTexture()
  gl.bindTexture(gl.TEXTURE_2D, tex)
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR)
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, srcCanvas)
  return tex
}

function evictOldestIfNeeded() {
  if (texEntryMap.size < MAX_GL_TEXTURES) return
  const oldestKey = texEntryMap.keys().next().value
  const old = texEntryMap.get(oldestKey)
  if (old && gl) {
    if (old.albedoTex) gl.deleteTexture(old.albedoTex)
    if (old.maskTex) gl.deleteTexture(old.maskTex)
    if (old.flowTex) gl.deleteTexture(old.flowTex)
  }
  texEntryMap.delete(oldestKey)
}

export function prefetchCollectorCardTextures(place, style = 'watercolor', onReady = null) {
  if (!place || !ensureWebGL()) return null
  const rarity = place.rarity || 'R'
  const key = `${place.id || place.name}|${style}|${rarity}`

  const existing = texEntryMap.get(key)
  if (existing) {
    if (existing.status === 'ready' && onReady) onReady()
    else if (existing.promise && onReady) existing.promise.then(onReady)
    return existing
  }

  evictOldestIfNeeded()
  const entry = { status: 'loading', albedoTex: null, maskTex: null, flowTex: null, sceneId: 0, promise: null }
  entry.promise = buildCollectorCardFrontCanvases(place, style)
    .then(({ frontCanvas, maskCanvas, flowCanvas, sceneId }) => {
      if (!gl) return
      entry.albedoTex = uploadCanvasTexture(frontCanvas)
      entry.maskTex = uploadCanvasTexture(maskCanvas)
      entry.flowTex = uploadCanvasTexture(flowCanvas)
      entry.sceneId = sceneId || 0
      entry.status = 'ready'
      if (onReady) onReady()
    })
    .catch(() => {
      entry.status = 'error'
    })

  texEntryMap.set(key, entry)
  return entry
}

/**
 * Renders one physical PBR holographic collector frame for `place` onto `targetCanvas`.
 * Returns `true` if drawn, or `false` if texture is still asynchronously loading.
 */
export function renderCollectorCardFrame(targetCanvas, place, style = 'watercolor', state = {}) {
  if (!targetCanvas || !place || !ensureWebGL()) return false
  const rarity = place.rarity || 'R'
  const key = `${place.id || place.name}|${style}|${rarity}`
  let entry = texEntryMap.get(key)
  if (!entry) {
    entry = prefetchCollectorCardTextures(place, style)
  }
  if (!entry || entry.status !== 'ready') return false

  // Fixed pre-allocated WebGL backing buffer (ZERO framebuffer reallocations when mixing full & compact cards!)
  const desiredW = state.compact ? COMPACT_W : MAX_GL_W
  const desiredH = state.compact ? COMPACT_H : MAX_GL_H

  if (targetCanvas.width !== desiredW || targetCanvas.height !== desiredH) {
    targetCanvas.width = desiredW
    targetCanvas.height = desiredH
  }

  gl.viewport(0, 0, desiredW, desiredH)

  gl.activeTexture(gl.TEXTURE0)
  gl.bindTexture(gl.TEXTURE_2D, entry.albedoTex)

  gl.activeTexture(gl.TEXTURE1)
  gl.bindTexture(gl.TEXTURE_2D, entry.maskTex)

  gl.activeTexture(gl.TEXTURE2)
  gl.bindTexture(gl.TEXTURE_2D, entry.flowTex)

  const tier = rarity === 'SSR' ? 2.0 : rarity === 'SR' ? 1.0 : 0.0
  const holoStrength = rarity === 'SSR' ? 1.18 : rarity === 'SR' ? 1.08 : 0.0
  const rxRad = ((state.rx || 0) * Math.PI) / 180
  const ryRad = ((state.ry || 0) * Math.PI) / 180
  const pxNorm = Math.max(0, Math.min(1, (state.px ?? 50) / 100))
  const pyNorm = Math.max(0, Math.min(1, (state.py ?? 50) / 100))

  gl.uniform1f(uniforms.uRarityTier, tier)
  gl.uniform1f(uniforms.uSceneId, entry.sceneId || 0.0)
  gl.uniform1f(uniforms.uHoloStrength, holoStrength)
  gl.uniform1f(uniforms.uOpacity, 1.0)
  gl.uniform1f(uniforms.uTime, state.time || 0)
  gl.uniform2f(uniforms.uTilt, rxRad, ryRad)
  gl.uniform2f(uniforms.uLightPos, pxNorm, pyNorm)
  gl.uniform1f(uniforms.uHyp, Math.max(0, Math.min(1, state.hyp ?? 0.35)))

  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)

  const ctx2d = getCached2dContext(targetCanvas)
  if (ctx2d) {
    // WebGL viewport (0, 0, desiredW, desiredH) occupies bottom-left of glCanvas -> read from y = MAX_GL_H - desiredH!
    ctx2d.drawImage(glCanvas, 0, MAX_GL_H - desiredH, desiredW, desiredH, 0, 0, desiredW, desiredH)
  }
  return true
}

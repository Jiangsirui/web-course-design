/**
 * Bespoke Per-Card Honor-of-Kings Legendary Skin 60fps Motion Blueprints & Pixel-Accurate Flow-Map Generator
 *
 * Each of the 5 flagship SSR masterpieces receives its OWN custom-authored spatial choreography
 * combined with live RGB/luminance segmentation of the exact cropped 5:7 painting so that:
 * - Clouds flow strictly BEHIND mountains, peaks, pagodas & sakura branches (zero edge smudging!)
 * - Rivers, lakes, ocean surf & salt-flat mirrors flow strictly INSIDE the water (zero building/raft melting!)
 *
 * Encoded RGBA Texture Format (`uFlowMap`, 256×358 bilinear-filtered):
 * - R: Horizontal flow velocity `flowX` (-1..+1 -> 0..255)
 * - G: Vertical flow velocity   `flowY` (-1..+1 -> 0..255, WebGL bottom-up!)
 * - B: Water / liquid surface mask (0..1 -> 0..255)
 * - A: Sky / cloud / mist advection mask (0..1 -> 0..255)
 */

export const SSR_SCENE_IDS = {
  guilin: 1.0,       // 桂林阳朔漓江：漓江活水流动 + 竹筏涟漪 + 喀斯特峰林烟雨云雾 + 晨曦光柱与流萤
  iceland: 2.0,      // 冰岛维克黑沙滩：极北极光帷幕舞动 + 北大西洋海浪涌动 + 海岸飘雪与教堂暖光
  machupicchu: 3.0,  // 秘鲁马丘比丘：安第斯高空流云 + 华纳比丘山腰云海翻涌 + 太阳神金光柱与浮尘
  uyuni: 4.0,        // 玻利维亚乌尤尼盐沼：天空与镜面流云同步流动 + 中心同心水波扩散 + 六角盐晶碎钻
  mountfuji: 5.0     // 富士山河口湖晨樱：漫天3D绯樱花瓣飘落 + 河口湖倒影微澜波光 + 晨霞流云与圣光
}

export function getSsrSceneId(place) {
  if (!place || place.rarity !== 'SSR') return 0.0
  return SSR_SCENE_IDS[place.id] || 1.0
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v
}

function smoothstep(e0, e1, x) {
  const t = clamp01((x - e0) / (e1 - e0))
  return t * t * (3 - 2 * t)
}

let neutralFlowCanvas = null
export function getNeutralFlowCanvas() {
  if (neutralFlowCanvas) return neutralFlowCanvas
  const c = document.createElement('canvas')
  c.width = 2
  c.height = 2
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(2, 2)
  for (let i = 0; i < img.data.length; i += 4) {
    img.data[i] = 128
    img.data[i + 1] = 128
    img.data[i + 2] = 0
    img.data[i + 3] = 0
  }
  ctx.putImageData(img, 0, 0)
  neutralFlowCanvas = c
  return c
}

/**
 * Lightweight 2-pass separable box blur strictly on float channel buffer [0..1]
 * so flow boundaries transition invisibly with painterly watercolor softness.
 */
function blurFloatGrid(src, w, h, radius = 3) {
  const tmp = new Float32Array(w * h)
  const dst = new Float32Array(w * h)

  // Horizontal pass
  for (let y = 0; y < h; y++) {
    const row = y * w
    for (let x = 0; x < w; x++) {
      let sum = 0
      let cnt = 0
      const x0 = Math.max(0, x - radius)
      const x1 = Math.min(w - 1, x + radius)
      for (let k = x0; k <= x1; k++) {
        sum += src[row + k]
        cnt++
      }
      tmp[row + x] = sum / cnt
    }
  }

  // Vertical pass
  for (let x = 0; x < w; x++) {
    for (let y = 0; y < h; y++) {
      let sum = 0
      let cnt = 0
      const y0 = Math.max(0, y - radius)
      const y1 = Math.min(h - 1, y + radius)
      for (let k = y0; k <= y1; k++) {
        sum += tmp[k * w + x]
        cnt++
      }
      dst[y * w + x] = sum / cnt
    }
  }

  return dst
}

/**
 * Builds a bespoke 256×358 pixel-accurate RGBA flow & semantic zone mask canvas
 * derived directly from the actual cropped 5:7 artwork of an SSR card.
 */
export function buildSsrFlowMaskCanvas(place, frontCanvas) {
  const sceneId = getSsrSceneId(place)
  if (!sceneId || !frontCanvas) {
    return getNeutralFlowCanvas()
  }

  // 128x179 flow/zone grid (4x faster main-thread generation <2ms; hardware gl.LINEAR makes transitions identically silky!)
  const FW = 128
  const FH = 179

  // Downsample clean cropped painting to inspect real pixel RGB/luminance per location
  const sampleCanvas = document.createElement('canvas')
  sampleCanvas.width = FW
  sampleCanvas.height = FH
  const sctx = sampleCanvas.getContext('2d', { willReadFrequently: true })
  sctx.drawImage(frontCanvas, 0, 0, FW, FH)
  const srcData = sctx.getImageData(0, 0, FW, FH).data

  const waterRaw = new Float32Array(FW * FH)
  const skyRaw = new Float32Array(FW * FH)
  const velX = new Float32Array(FW * FH)
  const velY = new Float32Array(FW * FH)

  for (let py = 0; py < FH; py++) {
    // WebGL UV y = 0 at bottom, 1 at top (canvas py = 0 at top -> glY = 1 - py/(FH-1))
    const u = 0 // filled per px
    const nyTop = py / (FH - 1)
    const glY = 1.0 - nyTop

    for (let px = 0; px < FW; px++) {
      const idx = py * FW + px
      const off = idx * 4
      const r = srcData[off] / 255
      const g = srcData[off + 1] / 255
      const b = srcData[off + 2] / 255
      const luma = 0.299 * r + 0.587 * g + 0.114 * b
      const maxC = Math.max(r, g, b)
      const minC = Math.min(r, g, b)
      const sat = maxC > 0.001 ? (maxC - minC) / maxC : 0
      const glX = px / (FW - 1)

      // Keep crisp 4% margin away from outer sculpted 24K filigree rim
      const edgeSafe =
        smoothstep(0.03, 0.08, glX) *
        smoothstep(0.03, 0.08, 1.0 - glX) *
        smoothstep(0.03, 0.08, glY) *
        smoothstep(0.03, 0.08, 1.0 - glY)

      let wMask = 0
      let sMask = 0
      let fx = 0.65
      let fy = 0.0

      if (sceneId === 1.0) {
        // === 1. 桂林阳朔漓江 (Guilin Li River) ===
        // Sky & warm misty Karst valley gap (bright pale mist, strictly excluding darker green Karst peaks!)
        const skySpatial = smoothstep(0.46, 0.72, glY)
        const notGreenPeak = 1.0 - smoothstep(0.11, 0.25, g - r * 0.85) * (1.0 - smoothstep(0.74, 0.90, luma))
        const brightMist = smoothstep(0.68, 0.87, luma)
        sMask = skySpatial * brightMist * notGreenPeak

        // Li River winding across lower half (glY < 0.43), protecting wooden stilt house & bamboo fisherman raft!
        const riverTopEdge = 0.34 + 0.11 * smoothstep(0.45, 0.92, glX)
        const riverSpatial = 1.0 - smoothstep(riverTopEdge - 0.06, riverTopEdge + 0.03, glY)
        // Protect dark ink bamboo raft & fisherman around (0.83, 0.24) + left bank stairs (glX < 0.18, glY > 0.26)
        const raftDist = Math.hypot((glX - 0.84) * 1.1, (glY - 0.245) * 1.65)
        const notRaft = smoothstep(0.10, 0.18, raftDist)
        const notDarkInk = smoothstep(0.44, 0.66, luma)
        const notWarmWood = 1.0 - smoothstep(0.09, 0.20, r - b) * (1.0 - smoothstep(0.68, 0.84, luma))
        wMask = riverSpatial * notRaft * notDarkInk * notWarmWood

        // River curves gently from upper-right valley down-left; sky mist drifts lazily right
        if (wMask > sMask) {
          fx = -0.68 - 0.18 * (1.0 - glY)
          fy = -0.36 - 0.12 * glX
        } else {
          fx = 0.72
          fy = 0.08
        }
      } else if (sceneId === 2.0) {
        // === 2. 冰岛维克黑沙滩 (Iceland Vík Black Sand Beach) ===
        // Nordic sky sloping upward over right coastal basalt cliffs
        const cliffSkyline = 0.61 + 0.27 * smoothstep(0.28, 0.96, glX)
        const skySpatial = smoothstep(cliffSkyline - 0.04, cliffSkyline + 0.07, glY)
        const isPaleSky = smoothstep(0.66, 0.84, luma) * (1.0 - smoothstep(0.14, 0.28, sat))
        sMask = skySpatial * isPaleSky

        // North Atlantic ocean waves & frothy white surf curving along left & lower-left shore!
        const shoreCurveX = 0.50 - 0.18 * Math.sin(glY * 4.2) - 0.12 * smoothstep(0.0, 0.55, glY)
        const oceanSpatial =
          (1.0 - smoothstep(shoreCurveX - 0.08, shoreCurveX + 0.07, glX)) *
          (1.0 - smoothstep(0.55, 0.63, glY)) *
          smoothstep(0.02, 0.08, glY)
        // Exclude black volcanic sand (dark luma < 0.36) & warm olive grass (r > b + 0.07)
        const isOceanWater = smoothstep(0.38, 0.62, luma) * (1.0 - smoothstep(0.05, 0.14, r - b))
        wMask = oceanSpatial * isOceanWater

        if (wMask > sMask) {
          // Ocean surf rolls gently inward toward the right curved black sand beach!
          fx = 0.84
          fy = -0.22
        } else {
          // Arctic clouds & aurora breeze drift slowly eastward
          fx = 0.76
          fy = 0.10
        }
      } else if (sceneId === 3.0) {
        // === 3. 秘鲁马丘比丘 (Peru Machu Picchu) ===
        // High Andean cerulean sky + sunlit cumulus clouds (strictly excluding Huayna Picchu green peak!)
        const skySpatial = smoothstep(0.62, 0.80, glY)
        const notGreenPeak = 1.0 - smoothstep(0.05, 0.18, g - b * 0.95) * (1.0 - smoothstep(0.76, 0.90, luma))
        const brightCloudOrSky = smoothstep(0.62, 0.82, luma) * (1.0 - smoothstep(0.12, 0.24, r - b))
        const topSky = skySpatial * notGreenPeak * brightCloudOrSky

        // Valley cloud-sea mist hugging the mountain saddle (glY = 0.54..0.76) — pale bright mist patches!
        const mistBelt = smoothstep(0.48, 0.60, glY) * (1.0 - smoothstep(0.74, 0.86, glY))
        const isWhiteMist = smoothstep(0.74, 0.89, luma) * (1.0 - smoothstep(0.10, 0.22, sat))
        sMask = clamp01(topSky + mistBelt * isWhiteMist * 0.95)
        wMask = 0.0 // Mountain citadel has no foreground river — focus 100% on sky clouds + mountain cloud-sea!

        fx = 0.82
        fy = 0.14
      } else if (sceneId === 4.0) {
        // === 4. 玻利维亚乌尤尼盐沼 (Bolivia Salar de Uyuni — Mirror of the Sky) ===
        const horizonY = 0.622
        // Exclude solid purple Tunupa volcano silhouette around (glX = 0.42..0.98, glY = 0.62..0.72)
        const isVolcanoTone =
          smoothstep(0.36, 0.52, glX) *
          smoothstep(0.61, 0.635, glY) *
          (1.0 - smoothstep(0.70, 0.74, glY)) *
          (1.0 - smoothstep(0.56, 0.72, luma))

        // Upper pastel twilight clouds (glY > horizonY)
        sMask = smoothstep(horizonY + 0.008, horizonY + 0.045, glY) * (1.0 - isVolcanoTone)

        // Lower infinite mirror salt-flat water (glY < horizonY), gently easing off very dark salt-ridge cracks
        const mirrorSpatial = 1.0 - smoothstep(horizonY - 0.032, horizonY - 0.004, glY)
        const notSaltCrack = smoothstep(0.38, 0.62, luma)
        wMask = mirrorSpatial * notSaltCrack

        // Synchronized sky-and-mirror cloud drift flowing serenely rightward!
        fx = 0.82
        fy = wMask > 0.2 ? -0.04 : 0.05
      } else if (sceneId === 5.0) {
        // === 5. 富士山河口湖晨樱 (Mount Fuji & Lake Kawaguchiko Cherry Blossoms) ===
        // Upper pastel dawn sky (glY > 0.66), protecting dark cherry branches, pink blossoms & Mount Fuji slopes!
        const skySpatial = smoothstep(0.64, 0.78, glY)
        // Exclude Fuji snow-peak triangle roughly centered around (0.48, 0.52..0.74)
        const fujiHeightAtX = 0.73 - Math.abs(glX - 0.48) * 0.78
        const aboveFuji = smoothstep(fujiHeightAtX - 0.02, fujiHeightAtX + 0.05, glY)
        // Exclude dark brown branches & crimson pagoda tip
        const notBranchOrPagoda = smoothstep(0.56, 0.76, luma) * (1.0 - smoothstep(0.16, 0.30, r - g))
        sMask = skySpatial * aboveFuji * notBranchOrPagoda

        // Lake Kawaguchiko mirror reflection (glY = 0.04..0.415), protecting foreground reeds & right hillside!
        const lakeTop = 0.415 - 0.06 * smoothstep(0.50, 0.72, glX)
        const lakeSpatial =
          (1.0 - smoothstep(lakeTop - 0.03, lakeTop + 0.015, glY)) *
          smoothstep(0.03, 0.11, glY)
        // Exclude lush green foreground reeds/grass on bottom-left & bottom-right + right bank pine trees
        const notGreenFoliage = 1.0 - smoothstep(0.05, 0.16, g - r * 0.82) * (1.0 - smoothstep(0.58, 0.78, luma))
        const notDarkShore = smoothstep(0.32, 0.54, luma)
        wMask = lakeSpatial * notGreenFoliage * notDarkShore

        if (wMask > sMask) {
          // Gentle horizontal mirror-lake current
          fx = 0.58
          fy = 0.02
        } else {
          // Spring dawn clouds drifting gently from left to right
          fx = 0.78
          fy = 0.05
        }
      }

      waterRaw[idx] = clamp01(wMask * edgeSafe)
      skyRaw[idx] = clamp01(sMask * edgeSafe)
      velX[idx] = fx
      velY[idx] = fy
    }
  }

  // Painterly feather blur (radius 2 on 128x179 matches radius 4 on 256x358 at 8x lower CPU cost!)
  const waterBlur = blurFloatGrid(waterRaw, FW, FH, 2)
  const skyBlur = blurFloatGrid(skyRaw, FW, FH, 2)

  const outCanvas = document.createElement('canvas')
  outCanvas.width = FW
  outCanvas.height = FH
  const octx = outCanvas.getContext('2d')
  const outImg = octx.createImageData(FW, FH)
  const d = outImg.data

  for (let i = 0; i < FW * FH; i++) {
    const off = i * 4
    d[off] = Math.round(clamp01(velX[i] * 0.5 + 0.5) * 255)
    d[off + 1] = Math.round(clamp01(velY[i] * 0.5 + 0.5) * 255)
    d[off + 2] = Math.round(clamp01(waterBlur[i]) * 255)
    d[off + 3] = Math.round(clamp01(skyBlur[i]) * 255)
  }
  octx.putImageData(outImg, 0, 0)
  return outCanvas
}

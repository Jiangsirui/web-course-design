import * as THREE from 'three'

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.onload = () => resolve(img)
    img.onerror = reject
    img.src = src
  })
}

const NO_LINE_START_PUNCT = new Set(['”', '’', '。', '，', '、', '！', '？', '；', '：', '》', '」', '』', '）', '.', ',', '!', '?'])

function wrapText(ctx, text, maxWidth) {
  const chars = Array.from(text || '')
  const lines = []
  let line = ''
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i]
    const test = line + ch
    if (ctx.measureText(test).width > maxWidth && line) {
      if (NO_LINE_START_PUNCT.has(ch)) {
        // Attach closing punctuation to current line instead of leaving an orphan mark on the next line
        line += ch
        continue
      }
      lines.push(line)
      line = ch
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

function formatCoord(val, pos, neg) {
  const n = Number(val || 0)
  return `${Math.abs(n).toFixed(2)}°${n >= 0 ? pos : neg}`
}

/**
 * Generates vibrant, brand-new luxury 1024x1536 Albedo + Foil Mask CanvasTextures
 * for each 3D Mylar Foil Booster Pack using bespoke jewel-toned watercolor cover art
 */
export async function buildPackTextures(pack) {
  const W = 1024
  const H = 1536

  const albedoCanvas = document.createElement('canvas')
  albedoCanvas.width = W
  albedoCanvas.height = H
  const ctx = albedoCanvas.getContext('2d')

  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = W
  maskCanvas.height = H
  const mctx = maskCanvas.getContext('2d')

  // Bright, fresh jewel-toned metallic packaging themes per pack
  const palettes = {
    global: {
      crimp1: '#d6b6ff',
      crimp2: '#ffe7a6',
      crimp3: '#9de5ff',
      stripTint: 'rgba(38, 24, 78, 0.56)',
      footTint1: 'rgba(26, 18, 62, 0)',
      footTint2: 'rgba(22, 16, 56, 0.78)',
      accent: '#ffe8a8',
      badgeBg: 'rgba(26, 18, 62, 0.72)',
      badgeText: '#ffeaad'
    },
    'east-asia': {
      crimp1: '#9cefd9',
      crimp2: '#ffefc2',
      crimp3: '#ffc9db',
      stripTint: 'rgba(14, 62, 62, 0.50)',
      footTint1: 'rgba(10, 50, 52, 0)',
      footTint2: 'rgba(10, 44, 48, 0.76)',
      accent: '#fff0c4',
      badgeBg: 'rgba(12, 54, 56, 0.72)',
      badgeText: '#fff0c4'
    },
    europe: {
      crimp1: '#9ed9ff',
      crimp2: '#f2f9ff',
      crimp3: '#c8b8ff',
      stripTint: 'rgba(14, 54, 108, 0.52)',
      footTint1: 'rgba(12, 42, 88, 0)',
      footTint2: 'rgba(10, 36, 78, 0.76)',
      accent: '#e8f5ff',
      badgeBg: 'rgba(14, 46, 98, 0.72)',
      badgeText: '#eaf6ff'
    },
    wild: {
      crimp1: '#ffd08e',
      crimp2: '#ff9fa6',
      crimp3: '#80eee0',
      stripTint: 'rgba(84, 30, 38, 0.50)',
      footTint1: 'rgba(42, 18, 30, 0)',
      footTint2: 'rgba(22, 34, 46, 0.78)',
      accent: '#ffebb0',
      badgeBg: 'rgba(64, 24, 32, 0.72)',
      badgeText: '#ffebb0'
    }
  }
  const pal = palettes[pack.id] || palettes.global

  // Load bespoke full-bleed vibrant pack cover illustration
  let coverImg = null
  if (pack.coverArt) {
    try {
      coverImg = await loadImage(pack.coverArt)
    } catch {
      coverImg = null
    }
  }

  // 1. Vibrant Full-Bleed Cover Illustration across pouch body
  if (coverImg) {
    const bodyY = 98
    const bodyH = H - 196
    const sc = Math.max(W / coverImg.width, bodyH / coverImg.height)
    const dw = coverImg.width * sc
    const dh = coverImg.height * sc
    ctx.save()
    ctx.beginPath()
    ctx.rect(0, bodyY, W, bodyH)
    ctx.clip()
    ctx.drawImage(coverImg, (W - dw) / 2, bodyY + (bodyH - dh) / 2, dw, dh)
    ctx.restore()
  } else {
    const fallbackGrad = ctx.createLinearGradient(0, 0, W, H)
    fallbackGrad.addColorStop(0, pal.crimp1)
    fallbackGrad.addColorStop(0.5, pal.crimp2)
    fallbackGrad.addColorStop(1, pal.crimp3)
    ctx.fillStyle = fallbackGrad
    ctx.fillRect(0, 0, W, H)
  }

  // Base foil mask: keep illustrated cover vivid & crisp (R=28 low metallic sheen so colors shine bright!)
  mctx.fillStyle = 'rgb(28, 120, 0)'
  mctx.fillRect(0, 0, W, H)

  // 2. Gleaming Brand-New Pearl/Iridescent Metallic Heat-Seal Crimp Flanges (Top & Bottom)
  const drawCrimpFlange = (y0, h0) => {
    const cg = ctx.createLinearGradient(0, y0, W, y0 + h0)
    cg.addColorStop(0, pal.crimp1)
    cg.addColorStop(0.35, pal.crimp2)
    cg.addColorStop(0.68, pal.crimp3)
    cg.addColorStop(1, pal.crimp2)
    ctx.fillStyle = cg
    ctx.fillRect(0, y0, W, h0)

    // Subtle crisp metallic sheen highlight bar across flange
    const sheen = ctx.createLinearGradient(0, y0, 0, y0 + h0)
    sheen.addColorStop(0, 'rgba(255, 255, 255, 0.35)')
    sheen.addColorStop(0.5, 'rgba(255, 255, 255, 0.04)')
    sheen.addColorStop(1, 'rgba(0, 0, 0, 0.16)')
    ctx.fillStyle = sheen
    ctx.fillRect(0, y0, W, h0)

    // Full holographic metallic mask on crimp seals
    mctx.fillStyle = 'rgb(245, 240, 120)'
    mctx.fillRect(0, y0, W, h0)
  }
  drawCrimpFlange(0, 100)
  drawCrimpFlange(H - 100, 100)

  // Crisp subtle heat-weld hairline groove separating crimp & illustrated pouch
  ctx.fillStyle = 'rgba(255, 255, 255, 0.45)'
  ctx.fillRect(0, 100, W, 3)
  ctx.fillRect(0, H - 103, W, 3)

  // 3. Sleek Translucent Jewel Top Tear Strip (y = 103..tearY)
  const tearY = Math.round((1 - 0.845) * H) // 238
  ctx.fillStyle = pal.stripTint
  ctx.fillRect(0, 103, W, tearY - 103)

  // Laser-scored dashed silver-white tear seam
  ctx.save()
  ctx.setLineDash([12, 10])
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.72)'
  ctx.lineWidth = 2.6
  ctx.beginPath()
  ctx.moveTo(30, tearY)
  ctx.lineTo(W - 30, tearY)
  ctx.stroke()
  ctx.restore()

  ctx.fillStyle = pal.accent
  ctx.font = '700 24px "Source Code Pro", "SF Mono", "Consolas", monospace'
  ctx.textAlign = 'left'
  ctx.fillText('▸ TEAR HERE', 46, tearY - 46)

  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)'
  ctx.font = '600 20px "Source Code Pro", "SF Mono", "Consolas", monospace'
  ctx.textAlign = 'right'
  ctx.fillText(pack.enName || 'WANDERSPHERE', W - 46, tearY - 46)

  // 4. Soft Translucent Bottom Jewel Vignette (ONLY bottom ~22% so cover illustration breathes freely!)
  const footH = 340
  const footGrad = ctx.createLinearGradient(0, H - 100 - footH, 0, H - 100)
  footGrad.addColorStop(0, pal.footTint1)
  footGrad.addColorStop(0.45, 'rgba(18, 24, 44, 0.34)')
  footGrad.addColorStop(1, pal.footTint2)
  ctx.fillStyle = footGrad
  ctx.fillRect(0, H - 100 - footH, W, footH)

  // 5. Exquisite Hot-Stamped Foil Frame, Arch Corners & Top Crest (mapped to high-sheen holographic mask!)
  const drawFoilFiligree = (targetCtx, strokeCol, fillCol, lwScale = 1) => {
    targetCtx.save()
    const fx = 42
    const fy = tearY + 34
    const fw = W - 84
    const fh = H - 100 - fy - 34

    // Outer gleaming foil hairline border
    targetCtx.strokeStyle = strokeCol
    targetCtx.lineWidth = 3.2 * lwScale
    roundRect(targetCtx, fx, fy, fw, fh, 28)
    targetCtx.stroke()

    // Inner delicate double frame
    targetCtx.lineWidth = 1.6 * lwScale
    roundRect(targetCtx, fx + 12, fy + 12, fw - 24, fh - 24, 20)
    targetCtx.stroke()

    // 4-corner delicate diamond-star filigree brackets
    const corners = [
      [fx + 22, fy + 22, 1, 1],
      [fx + fw - 22, fy + 22, -1, 1],
      [fx + 22, fy + fh - 22, 1, -1],
      [fx + fw - 22, fy + fh - 22, -1, -1]
    ]
    corners.forEach(([x, y, sx, sy]) => {
      targetCtx.lineWidth = 3.2 * lwScale
      targetCtx.beginPath()
      targetCtx.moveTo(x, y + sy * 42)
      targetCtx.lineTo(x, y)
      targetCtx.lineTo(x + sx * 42, y)
      targetCtx.stroke()

      const px = x + sx * 13
      const py = y + sy * 13
      targetCtx.fillStyle = fillCol
      targetCtx.beginPath()
      targetCtx.moveTo(px, py - 8)
      targetCtx.lineTo(px + 2.6, py - 2.6)
      targetCtx.lineTo(px + 8, py)
      targetCtx.lineTo(px + 2.6, py + 2.6)
      targetCtx.lineTo(px, py + 8)
      targetCtx.lineTo(px - 2.6, py + 2.6)
      targetCtx.lineTo(px - 8, py)
      targetCtx.lineTo(px - 2.6, py - 2.6)
      targetCtx.closePath()
      targetCtx.fill()
    })

    // Small refined 4-point compass star centered near top inside frame
    const cx = W / 2
    const sy = fy + 48
    targetCtx.fillStyle = fillCol
    targetCtx.beginPath()
    targetCtx.moveTo(cx, sy - 20)
    targetCtx.lineTo(cx + 5, sy - 5)
    targetCtx.lineTo(cx + 20, sy)
    targetCtx.lineTo(cx + 5, sy + 5)
    targetCtx.lineTo(cx, sy + 20)
    targetCtx.lineTo(cx - 5, sy + 5)
    targetCtx.lineTo(cx - 20, sy)
    targetCtx.lineTo(cx - 5, sy - 5)
    targetCtx.closePath()
    targetCtx.fill()

    targetCtx.restore()
  }
  drawFoilFiligree(ctx, 'rgba(255, 245, 220, 0.88)', 'rgba(255, 248, 232, 0.96)', 1)
  drawFoilFiligree(mctx, 'rgb(255, 248, 230)', 'rgb(255, 255, 255)', 1.5)

  // 6. Luminous Top-Right Jewel-Glass Edition Capsule Badge (crisp contrast against bright sky!)
  ctx.save()
  roundRect(ctx, W - 242, tearY + 62, 160, 46, 23)
  ctx.fillStyle = pal.badgeBg
  ctx.fill()
  ctx.strokeStyle = pal.accent
  ctx.lineWidth = 2.2
  ctx.stroke()
  ctx.fillStyle = pal.badgeText
  ctx.font = '700 22px "Noto Serif SC", "STZhongsong", serif'
  ctx.textAlign = 'center'
  ctx.fillText(pack.badge, W - 162, tearY + 93)
  ctx.restore()

  mctx.save()
  roundRect(mctx, W - 242, tearY + 62, 160, 46, 23)
  mctx.strokeStyle = 'rgb(255, 245, 230)'
  mctx.lineWidth = 3.5
  mctx.stroke()
  mctx.restore()

  // 7. Crisp Embossed Editorial Serif Pack Title at Bottom Center (zero clutter!)
  ctx.save()
  ctx.textAlign = 'center'
  ctx.shadowColor = 'rgba(12, 16, 36, 0.72)'
  ctx.shadowBlur = 24
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 68px "Noto Serif SC", "STZhongsong", "Songti SC", Georgia, serif'
  ctx.fillText(pack.name, W / 2, H - 226)
  ctx.restore()

  mctx.textAlign = 'center'
  mctx.fillStyle = 'rgb(255, 250, 245)'
  mctx.font = '700 68px "Noto Serif SC", "STZhongsong", "Songti SC", Georgia, serif'
  mctx.fillText(pack.name, W / 2, H - 226)

  // Minimal gleaming edition line underneath title
  ctx.save()
  ctx.textAlign = 'center'
  ctx.fillStyle = pal.accent
  ctx.font = '600 20px "Source Code Pro", "SF Mono", "Consolas", monospace'
  ctx.fillText('WANDERSPHERE  ·  100 HOLO WATERCOLOR CARDS', W / 2, H - 170)
  ctx.restore()

  const albedoMap = new THREE.CanvasTexture(albedoCanvas)
  albedoMap.colorSpace = THREE.SRGBColorSpace
  albedoMap.anisotropy = 8

  const foilMaskMap = new THREE.CanvasTexture(maskCanvas)
  foilMaskMap.anisotropy = 4

  return { albedoMap, foilMaskMap }
}

/**
 * Generates ultra-clean FULL-BLEED Watercolor Storybook Collector Card textures (1024x1436):
 * - Artwork fills the entire card face edge-to-edge
 * - ONLY the location name (+ discreet tier hallmark), zero cluttered subtext!
 * - R / SR / SSR remain unmistakably distinct through frame architecture, filigree & foil masks
 */
export async function buildCardTextures(place, style = 'watercolor', note = '') {
  const W = 1024
  const H = 1436

  const frontCanvas = document.createElement('canvas')
  frontCanvas.width = W
  frontCanvas.height = H
  const ctx = frontCanvas.getContext('2d')

  const maskCanvas = document.createElement('canvas')
  maskCanvas.width = W
  maskCanvas.height = H
  const mctx = maskCanvas.getContext('2d')

  const backCanvas = document.createElement('canvas')
  backCanvas.width = W
  backCanvas.height = H
  const bctx = backCanvas.getContext('2d')

  const artworkUrl =
    (place.artworks && (place.artworks[style] || place.artworks.watercolor || place.artworks.diorama)) ||
    '/artworks/guilin_watercolor.webp'

  let artImg = null
  try {
    artImg = await loadImage(artworkUrl)
  } catch {
    artImg = null
  }

  const rarity = place.rarity || 'SR'

  // === 1. FRONT ALBEDO & SELECTIVE FOIL MASK (FULL-BLEED WATERCOLOR ARTBOOK EDITION) ===
  if (rarity === 'R') {
    // --- R TIER: Minimalist Museum Cotton Art Print (warm ivory mat + clean full-height watercolor + ink title) ---
    // Slim brushed satin platinum outer rim
    const rimGrad = ctx.createLinearGradient(0, 0, W, H)
    rimGrad.addColorStop(0, '#808e90')
    rimGrad.addColorStop(0.35, '#d6dfdf')
    rimGrad.addColorStop(0.7, '#6b7a7c')
    rimGrad.addColorStop(1, '#c8d3d3')
    ctx.fillStyle = rimGrad
    ctx.fillRect(0, 0, W, H)

    mctx.fillStyle = 'rgb(165, 165, 115)'
    mctx.fillRect(0, 0, W, H)

    // Warm ivory museum cotton paper mat
    const rim = 14
    const matGrad = ctx.createLinearGradient(0, 0, W, H)
    matGrad.addColorStop(0, '#f8f4eb')
    matGrad.addColorStop(1, '#ece4d5')
    ctx.save()
    roundRect(ctx, rim, rim, W - rim * 2, H - rim * 2, 34)
    ctx.fillStyle = matGrad
    ctx.fill()
    ctx.restore()

    mctx.save()
    roundRect(mctx, rim, rim, W - rim * 2, H - rim * 2, 34)
    mctx.fillStyle = 'rgb(10, 28, 18)'
    mctx.fill()
    mctx.restore()

    // Subtle paper cotton grain
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(115, 102, 82, 0.04)' : 'rgba(255, 255, 255, 0.08)'
      ctx.fillRect(rim + Math.random() * (W - rim * 2), rim + Math.random() * (H - rim * 2), 2, 2)
    }

    // Large edge-to-edge watercolor plate occupying ~86% of card height (gallery print proportion!)
    const artX = 36
    const artY = 36
    const artW = W - 72
    const artH = H - 190
    ctx.save()
    roundRect(ctx, artX, artY, artW, artH, 22)
    ctx.clip()
    if (artImg) {
      const sc = Math.max(artW / artImg.width, artH / artImg.height)
      const dw = artImg.width * sc
      const dh = artImg.height * sc
      ctx.drawImage(artImg, artX + (artW - dw) / 2, artY + (artH - dh) / 2, dw, dh)
    } else {
      ctx.fillStyle = '#d8e2e8'
      ctx.fillRect(artX, artY, artW, artH)
    }
    ctx.restore()

    // Delicate hairline around painting
    ctx.save()
    roundRect(ctx, artX, artY, artW, artH, 22)
    ctx.strokeStyle = 'rgba(44, 72, 84, 0.16)'
    ctx.lineWidth = 2
    ctx.stroke()
    ctx.restore()

    mctx.save()
    roundRect(mctx, artX, artY, artW, artH, 22)
    mctx.fillStyle = 'rgb(8, 125, 14)'
    mctx.fill()
    mctx.restore()

    // ONLY location name on clean ivory museum strip + tiny R ink seal
    ctx.textAlign = 'left'
    ctx.fillStyle = '#1b2733'
    ctx.font = '700 54px "Noto Serif SC", "STZhongsong", "Songti SC", Georgia, serif'
    ctx.fillText(place.name, 52, H - 64)

    // Minimalist ink-teal circular R stamp
    ctx.save()
    ctx.strokeStyle = 'rgba(44, 94, 108, 0.58)'
    ctx.lineWidth = 2.4
    ctx.beginPath()
    ctx.arc(W - 76, H - 82, 26, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#2c5e6c'
    ctx.font = '700 24px "Source Code Pro", "SF Mono", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('R', W - 76, H - 73)
    ctx.restore()
  } else if (rarity === 'SR') {
    // --- SR TIER: Full-Bleed Polar Sapphire Holographic Watercolor Card ---
    const rimGrad = ctx.createLinearGradient(0, 0, W, H)
    rimGrad.addColorStop(0, '#2c4666')
    rimGrad.addColorStop(0.28, '#b2dcfb')
    rimGrad.addColorStop(0.56, '#1e334d')
    rimGrad.addColorStop(0.84, '#9ccdf5')
    rimGrad.addColorStop(1, '#263c57')
    ctx.fillStyle = rimGrad
    ctx.fillRect(0, 0, W, H)

    // Full holographic metallic bezel mask
    mctx.fillStyle = 'rgb(250, 240, 225)'
    mctx.fillRect(0, 0, W, H)

    // Full-bleed watercolor painting filling the ENTIRE interior!
    const pad = 24
    ctx.save()
    roundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 34)
    ctx.clip()
    if (artImg) {
      const innerW = W - pad * 2
      const innerH = H - pad * 2
      const sc = Math.max(innerW / artImg.width, innerH / artImg.height)
      const dw = artImg.width * sc
      const dh = artImg.height * sc
      ctx.drawImage(artImg, pad + (innerW - dw) / 2, pad + (innerH - dh) / 2, dw, dh)
    } else {
      ctx.fillStyle = '#192a3e'
      ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2)
    }

    // Whisper-soft translucent midnight-indigo gradient ONLY at very bottom for crisp title legibility
    const footGrad = ctx.createLinearGradient(0, H - 310, 0, H - pad)
    footGrad.addColorStop(0, 'rgba(11, 20, 34, 0)')
    footGrad.addColorStop(0.55, 'rgba(11, 20, 34, 0.36)')
    footGrad.addColorStop(1, 'rgba(10, 18, 32, 0.72)')
    ctx.fillStyle = footGrad
    ctx.fillRect(pad, H - 310, W - pad * 2, 310 - pad)
    ctx.restore()

    // Keep artwork window crystal clear (low foil mask R=16, satin print G=155, recessed B=16)
    mctx.save()
    roundRect(mctx, pad, pad, W - pad * 2, H - pad * 2, 34)
    mctx.fillStyle = 'rgb(16, 155, 16)'
    mctx.fill()
    mctx.strokeStyle = 'rgb(255, 245, 235)'
    mctx.lineWidth = 6
    mctx.stroke()
    mctx.restore()

    // Crisp silver inner frame + geometric corner brackets + whisper celestial corner arcs
    const drawSRFrame = (targetCtx, strokeCol, lwScale = 1) => {
      targetCtx.save()
      targetCtx.strokeStyle = strokeCol
      targetCtx.lineWidth = 2.6 * lwScale
      roundRect(targetCtx, pad, pad, W - pad * 2, H - pad * 2, 34)
      targetCtx.stroke()

      const pts = [
        [pad + 22, pad + 22, 1, 1],
        [W - pad - 22, pad + 22, -1, 1],
        [pad + 22, H - pad - 22, 1, -1],
        [W - pad - 22, H - pad - 22, -1, -1]
      ]
      targetCtx.lineWidth = 3 * lwScale
      pts.forEach(([x, y, sx, sy]) => {
        targetCtx.beginPath()
        targetCtx.moveTo(x, y + sy * 34)
        targetCtx.lineTo(x, y)
        targetCtx.lineTo(x + sx * 34, y)
        targetCtx.stroke()
      })

      // Subtle holographic celestial arc watermark in lower-right corner (non-intrusive over painting!)
      roundRect(targetCtx, pad, pad, W - pad * 2, H - pad * 2, 34)
      targetCtx.clip()
      targetCtx.lineWidth = 1.9 * lwScale
      for (let r = 80; r <= 230; r += 52) {
        targetCtx.beginPath()
        targetCtx.arc(W - 44, H - 44, r, Math.PI, Math.PI * 1.55)
        targetCtx.stroke()
      }
      targetCtx.restore()
    }
    drawSRFrame(ctx, 'rgba(182, 224, 255, 0.72)', 1)
    drawSRFrame(mctx, 'rgb(245, 235, 220)', 1.4)

    // Discreet ice-silver SR hallmark top-left
    ctx.save()
    const bGrad = ctx.createLinearGradient(58, 56, 178, 102)
    bGrad.addColorStop(0, 'rgba(198, 232, 255, 0.92)')
    bGrad.addColorStop(1, 'rgba(128, 186, 236, 0.92)')
    roundRect(ctx, 58, 56, 124, 46, 23)
    ctx.fillStyle = bGrad
    ctx.fill()
    ctx.fillStyle = '#0c1b2e'
    ctx.font = '800 24px "Source Code Pro", "SF Mono", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillText('✦ SR', 120, 88)
    ctx.restore()

    mctx.save()
    roundRect(mctx, 58, 56, 124, 46, 23)
    mctx.fillStyle = 'rgb(255, 245, 240)'
    mctx.fill()
    mctx.restore()

    // ONLY Location Name anchored cleanly at bottom center in embossed silver-white serif!
    ctx.save()
    ctx.textAlign = 'center'
    ctx.shadowColor = 'rgba(8, 16, 28, 0.65)'
    ctx.shadowBlur = 22
    ctx.fillStyle = '#f4f9ff'
    ctx.font = '700 66px "Noto Serif SC", "STZhongsong", "Songti SC", Georgia, serif'
    ctx.fillText(place.name, W / 2, H - 86)
    ctx.restore()

    mctx.textAlign = 'center'
    mctx.fillStyle = 'rgb(240, 230, 235)'
    mctx.font = '700 66px "Noto Serif SC", "STZhongsong", "Songti SC", Georgia, serif'
    mctx.fillText(place.name, W / 2, H - 86)
  } else {
    // --- SSR TIER: Sovereign Full-Bleed Forged 24K Gold Collector Masterpiece ---
    const rimGrad = ctx.createLinearGradient(0, 0, W, H)
    rimGrad.addColorStop(0, '#6a4e21')
    rimGrad.addColorStop(0.26, '#f6db96')
    rimGrad.addColorStop(0.52, '#412e11')
    rimGrad.addColorStop(0.80, '#efd082')
    rimGrad.addColorStop(1, '#63481d')
    ctx.fillStyle = rimGrad
    ctx.fillRect(0, 0, W, H)

    // Maximum raised 24K forged gold foil mask on outer bezel
    mctx.fillStyle = 'rgb(255, 255, 248)'
    mctx.fillRect(0, 0, W, H)

    // Full-bleed watercolor painting filling the ENTIRE interior!
    const pad = 30
    ctx.save()
    roundRect(ctx, pad, pad, W - pad * 2, H - pad * 2, 34)
    ctx.clip()
    if (artImg) {
      const innerW = W - pad * 2
      const innerH = H - pad * 2
      const sc = Math.max(innerW / artImg.width, innerH / artImg.height)
      const dw = artImg.width * sc
      const dh = artImg.height * sc
      ctx.drawImage(artImg, pad + (innerW - dw) / 2, pad + (innerH - dh) / 2, dw, dh)
    } else {
      ctx.fillStyle = '#1b1712'
      ctx.fillRect(pad, pad, W - pad * 2, H - pad * 2)
    }

    // Soft velvety espresso-gold bottom vignette ONLY at bottom ~22% so full watercolor shines untouched!
    const footGrad = ctx.createLinearGradient(0, H - 330, 0, H - pad)
    footGrad.addColorStop(0, 'rgba(16, 13, 9, 0)')
    footGrad.addColorStop(0.5, 'rgba(16, 13, 9, 0.40)')
    footGrad.addColorStop(1, 'rgba(14, 11, 8, 0.78)')
    ctx.fillStyle = footGrad
    ctx.fillRect(pad, H - 330, W - pad * 2, 330 - pad)

    // Very subtle top dark halo strictly behind the tiny gilded crown emblem
    const topGrad = ctx.createLinearGradient(0, pad, 0, pad + 110)
    topGrad.addColorStop(0, 'rgba(16, 13, 9, 0.34)')
    topGrad.addColorStop(1, 'rgba(16, 13, 9, 0)')
    ctx.fillStyle = topGrad
    ctx.fillRect(pad, pad, W - pad * 2, 110)
    ctx.restore()

    // Keep full-bleed watercolor window crystal clear (low foil R=14, satin lacquer G=155, recessed B=16)
    mctx.save()
    roundRect(mctx, pad, pad, W - pad * 2, H - pad * 2, 34)
    mctx.fillStyle = 'rgb(14, 155, 16)'
    mctx.fill()
    mctx.strokeStyle = 'rgb(255, 255, 250)'
    mctx.lineWidth = 9
    mctx.stroke()
    mctx.restore()

    // Forged 24K gold double pinstripe + 4-corner compass filigree + top gilded crown + embossed corner wax seal
    const drawSSRFiligree = (targetCtx, strokeCol, fillCol, lwScale = 1) => {
      targetCtx.save()
      targetCtx.strokeStyle = strokeCol
      targetCtx.lineWidth = 3.2 * lwScale
      roundRect(targetCtx, pad, pad, W - pad * 2, H - pad * 2, 34)
      targetCtx.stroke()

      targetCtx.lineWidth = 1.8 * lwScale
      roundRect(targetCtx, pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2, 26)
      targetCtx.stroke()

      // 4-corner forged diamond-compass filigree brackets
      const corners = [
        [pad + 24, pad + 24, 1, 1],
        [W - pad - 24, pad + 24, -1, 1],
        [pad + 24, H - pad - 24, 1, -1],
        [W - pad - 24, H - pad - 24, -1, -1]
      ]
      corners.forEach(([x, y, sx, sy]) => {
        targetCtx.beginPath()
        targetCtx.moveTo(x, y + sy * 48)
        targetCtx.lineTo(x, y)
        targetCtx.lineTo(x + sx * 48, y)
        targetCtx.lineWidth = 3.4 * lwScale
        targetCtx.stroke()

        const px = x + sx * 14
        const py = y + sy * 14
        targetCtx.fillStyle = fillCol
        targetCtx.beginPath()
        targetCtx.moveTo(px, py - 9)
        targetCtx.lineTo(px + 3, py - 3)
        targetCtx.lineTo(px + 9, py)
        targetCtx.lineTo(px + 3, py + 3)
        targetCtx.lineTo(px, py + 9)
        targetCtx.lineTo(px - 3, py + 3)
        targetCtx.lineTo(px - 9, py)
        targetCtx.lineTo(px - 3, py - 3)
        targetCtx.closePath()
        targetCtx.fill()
      })

      // Top-center sovereign 8-point gilded compass crown emblem
      const tx = W / 2
      const ty = pad + 46
      targetCtx.fillStyle = fillCol
      targetCtx.beginPath()
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI) / 8 - Math.PI / 2
        const r = i % 2 === 0 ? 22 : 7
        if (i === 0) targetCtx.moveTo(tx + Math.cos(a) * r, ty + Math.sin(a) * r)
        else targetCtx.lineTo(tx + Math.cos(a) * r, ty + Math.sin(a) * r)
      }
      targetCtx.closePath()
      targetCtx.fill()
      targetCtx.beginPath()
      targetCtx.arc(tx, ty, 27, 0, Math.PI * 2)
      targetCtx.lineWidth = 1.8 * lwScale
      targetCtx.stroke()

      // Subtle golden astrolabe corner filigree (lower-right edge only, never obscuring the watercolor center!)
      targetCtx.save()
      roundRect(targetCtx, pad + 12, pad + 12, W - (pad + 12) * 2, H - (pad + 12) * 2, 26)
      targetCtx.clip()
      targetCtx.lineWidth = 1.6 * lwScale
      for (let r = 82; r <= 240; r += 50) {
        targetCtx.beginPath()
        targetCtx.arc(W - 40, H - 40, r, Math.PI * 0.96, Math.PI * 1.56)
        targetCtx.stroke()
      }
      targetCtx.restore()

      // Embossed gilded circular wax seal at bottom-right
      const wx = W - 112
      const wy = H - 108
      targetCtx.lineWidth = 2.6 * lwScale
      targetCtx.beginPath()
      targetCtx.arc(wx, wy, 40, 0, Math.PI * 2)
      targetCtx.stroke()
      targetCtx.setLineDash([4, 4])
      targetCtx.lineWidth = 1.6 * lwScale
      targetCtx.beginPath()
      targetCtx.arc(wx, wy, 31, 0, Math.PI * 2)
      targetCtx.stroke()
      targetCtx.setLineDash([])
      targetCtx.fillStyle = fillCol
      targetCtx.font = '700 17px "Noto Serif", Georgia, serif'
      targetCtx.textAlign = 'center'
      targetCtx.fillText('SSR', wx, wy + 6)
      targetCtx.restore()
    }
    drawSSRFiligree(ctx, 'rgba(242, 212, 138, 0.85)', 'rgba(248, 224, 158, 0.92)', 1)
    drawSSRFiligree(mctx, 'rgb(255, 245, 240)', 'rgb(255, 255, 255)', 1.4)

    // Prestigious compact ✧ SSR gold hallmark top-left
    ctx.save()
    const bGrad = ctx.createLinearGradient(68, 66, 206, 114)
    bGrad.addColorStop(0, '#fae2a2')
    bGrad.addColorStop(0.5, '#d6a64c')
    bGrad.addColorStop(1, '#fae7b6')
    roundRect(ctx, 68, 66, 136, 48, 24)
    ctx.fillStyle = bGrad
    ctx.fill()
    ctx.strokeStyle = '#fff6dc'
    ctx.lineWidth = 2.2
    ctx.stroke()
    ctx.fillStyle = '#1b1204'
    ctx.font = '800 24px "Noto Serif SC", "STZhongsong", Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText('✧ SSR', 136, 99)
    ctx.restore()

    mctx.save()
    roundRect(mctx, 68, 66, 136, 48, 24)
    mctx.fillStyle = 'rgb(255, 255, 255)'
    mctx.fill()
    mctx.restore()

    // ONLY Location Name anchored cleanly at bottom center in embossed forged champagne-gold serif!
    ctx.save()
    ctx.textAlign = 'center'
    ctx.shadowColor = 'rgba(10, 7, 3, 0.72)'
    ctx.shadowBlur = 24
    const titleGrad = ctx.createLinearGradient(W * 0.25, H - 140, W * 0.75, H - 64)
    titleGrad.addColorStop(0, '#fff4d4')
    titleGrad.addColorStop(0.5, '#f2cf7e')
    titleGrad.addColorStop(1, '#fff6dd')
    ctx.fillStyle = titleGrad
    ctx.font = '700 68px "Noto Serif SC", "STZhongsong", "Songti SC", Georgia, serif'
    ctx.fillText(place.name, W / 2, H - 88)
    ctx.restore()

    mctx.textAlign = 'center'
    mctx.fillStyle = 'rgb(255, 252, 252)'
    mctx.font = '700 68px "Noto Serif SC", "STZhongsong", "Songti SC", Georgia, serif'
    mctx.fillText(place.name, W / 2, H - 88)
  }

  // === 2. BACK ALBEDO: ULTRA-CLEAN, RAZOR-LEGIBLE GALLERY COTTON POSTCARD (MATCHES FRONT TIER RIM!) ===
  const backRimPad = rarity === 'SSR' ? 28 : rarity === 'SR' ? 22 : 14
  const backRimGrad = bctx.createLinearGradient(0, 0, W, H)
  if (rarity === 'SSR') {
    backRimGrad.addColorStop(0, '#6a4e21')
    backRimGrad.addColorStop(0.28, '#f5da94')
    backRimGrad.addColorStop(0.56, '#473314')
    backRimGrad.addColorStop(0.84, '#eccb7a')
    backRimGrad.addColorStop(1, '#664b1f')
  } else if (rarity === 'SR') {
    backRimGrad.addColorStop(0, '#2c4666')
    backRimGrad.addColorStop(0.3, '#b0dafb')
    backRimGrad.addColorStop(0.6, '#1f3550')
    backRimGrad.addColorStop(1, '#98c9f2')
  } else {
    backRimGrad.addColorStop(0, '#808e90')
    backRimGrad.addColorStop(0.38, '#d4dede')
    backRimGrad.addColorStop(0.72, '#6b7a7c')
    backRimGrad.addColorStop(1, '#c5d0d0')
  }
  bctx.fillStyle = backRimGrad
  bctx.fillRect(0, 0, W, H)

  // Warm archival cotton paper interior (calibrated crisp ivory — zero washout with custom back shader!)
  const paperGrad = bctx.createLinearGradient(backRimPad, backRimPad, W - backRimPad, H - backRimPad)
  paperGrad.addColorStop(0, '#f6f0e4')
  paperGrad.addColorStop(1, '#ece2cf')
  bctx.save()
  roundRect(bctx, backRimPad, backRimPad, W - backRimPad * 2, H - backRimPad * 2, 34)
  bctx.fillStyle = paperGrad
  bctx.fill()
  bctx.restore()

  // Subtle archival cotton speckles
  for (let i = 0; i < 1100; i++) {
    bctx.fillStyle = i % 2 === 0 ? 'rgba(92, 80, 60, 0.055)' : 'rgba(255, 255, 255, 0.09)'
    bctx.fillRect(
      backRimPad + Math.random() * (W - backRimPad * 2),
      backRimPad + Math.random() * (H - backRimPad * 2),
      2,
      2
    )
  }

  const inkAccent = rarity === 'SSR' ? '#7a5210' : rarity === 'SR' ? '#194a75' : '#21515e'

  // Refined inner stationery hairline frame matching card front elegance
  bctx.save()
  bctx.strokeStyle = rarity === 'SSR' ? 'rgba(138, 98, 28, 0.45)' : rarity === 'SR' ? 'rgba(30, 84, 134, 0.38)' : 'rgba(42, 82, 94, 0.34)'
  bctx.lineWidth = 2.4
  roundRect(bctx, backRimPad + 28, backRimPad + 28, W - (backRimPad + 28) * 2, H - (backRimPad + 28) * 2, 24)
  bctx.stroke()
  bctx.restore()

  // Top-left minimal editorial brand + region + bold crisp coordinate stamp
  bctx.textAlign = 'left'
  bctx.fillStyle = '#0d1722'
  bctx.font = '700 38px "Noto Serif", "Georgia", serif'
  bctx.fillText('WanderSphere', 98, 162)

  bctx.fillStyle = '#334150'
  bctx.font = '500 24px "Noto Serif SC", "STZhongsong", serif'
  bctx.fillText(`${place.country || ''} · ${place.region || ''}`.replace(/^\s*·\s*|\s*·\s*$/g, ''), 98, 208)

  bctx.fillStyle = inkAccent
  bctx.font = '700 24px "Source Code Pro", "SF Mono", monospace'
  bctx.fillText(`${formatCoord(place.lat, 'N', 'S')}  ·  ${formatCoord(place.lng, 'E', 'W')}`, 98, 250)

  // Top-right miniature watercolor postage stamp
  const sx = W - 266
  const sy = 104
  const sw = 166
  const sh = 206
  bctx.save()
  bctx.fillStyle = '#ffffff'
  bctx.shadowColor = 'rgba(18, 28, 42, 0.16)'
  bctx.shadowBlur = 18
  bctx.fillRect(sx, sy, sw, sh)
  bctx.restore()
  bctx.save()
  bctx.setLineDash([6, 5])
  bctx.strokeStyle = '#7e8e9e'
  bctx.lineWidth = 2.6
  bctx.strokeRect(sx, sy, sw, sh)
  bctx.restore()
  if (artImg) {
    bctx.save()
    bctx.beginPath()
    bctx.rect(sx + 12, sy + 12, sw - 24, sh - 24)
    bctx.clip()
    const sc = Math.max((sw - 24) / artImg.width, (sh - 24) / artImg.height)
    bctx.drawImage(
      artImg,
      sx + 12 + (sw - 24 - artImg.width * sc) / 2,
      sy + 12 + (sh - 24 - artImg.height * sc) / 2,
      artImg.width * sc,
      artImg.height * sc
    )
    bctx.restore()
  }

  // Crisp, high-contrast circular inked postmark overlapping stamp corner
  bctx.save()
  bctx.translate(sx - 44, sy + 150)
  bctx.rotate(-0.16)
  bctx.strokeStyle = inkAccent
  bctx.globalAlpha = 0.92
  bctx.lineWidth = 3.4
  bctx.beginPath()
  bctx.arc(0, 0, 76, 0, Math.PI * 2)
  bctx.stroke()
  bctx.setLineDash([5, 5])
  bctx.lineWidth = 2.2
  bctx.beginPath()
  bctx.arc(0, 0, 62, 0, Math.PI * 2)
  bctx.stroke()
  bctx.setLineDash([])
  bctx.fillStyle = inkAccent
  bctx.textAlign = 'center'
  bctx.font = '700 20px "Source Code Pro", "SF Mono", monospace'
  bctx.fillText(formatCoord(place.lat, 'N', 'S'), 0, -9)
  bctx.fillText(formatCoord(place.lng, 'E', 'W'), 0, 20)
  bctx.restore()

  // Spacious Gallery Centerpiece: Bold Deep-Ink Location Title + Diamond Rule + Crisp Serif Note
  bctx.textAlign = 'center'
  bctx.fillStyle = '#0b141e'
  bctx.font = '700 66px "Noto Serif SC", "STZhongsong", "Songti SC", Georgia, serif'
  bctx.fillText(place.name, W / 2, 560)

  // Clean centered ornament rule with subtle diamond jewel
  bctx.save()
  bctx.strokeStyle = inkAccent
  bctx.fillStyle = inkAccent
  bctx.globalAlpha = 0.68
  bctx.lineWidth = 2.2
  bctx.beginPath()
  bctx.moveTo(W / 2 - 92, 622)
  bctx.lineTo(W / 2 - 14, 622)
  bctx.moveTo(W / 2 + 14, 622)
  bctx.lineTo(W / 2 + 92, 622)
  bctx.stroke()
  bctx.beginPath()
  bctx.moveTo(W / 2, 615)
  bctx.lineTo(W / 2 + 7, 622)
  bctx.lineTo(W / 2, 629)
  bctx.lineTo(W / 2 - 7, 622)
  bctx.closePath()
  bctx.fill()
  bctx.restore()

  // Crisp, deep-ink, razor-legible travel note in editorial serif (zero thin washed strokes or orphan punctuation!)
  const displayNote = note || place.defaultNote || place.tagline
  bctx.fillStyle = '#14202c'
  bctx.font = '500 38px "Noto Serif SC", "STZhongsong", "STSong", Georgia, serif'
  const noteLines = wrapText(bctx, `“${displayNote}”`, W - 220)
  const startNoteY = noteLines.length <= 2 ? 758 : 720
  noteLines.slice(0, 4).forEach((ln, idx) => {
    bctx.fillText(ln, W / 2, startNoteY + idx * 74)
  })

  // Discreet gallery bottom hallmark matching tier + collector serial number
  bctx.textAlign = 'center'
  bctx.fillStyle = inkAccent
  bctx.font = '700 25px "Noto Serif SC", "Noto Serif", serif'
  const tierHallmark =
    rarity === 'SSR'
      ? '✧  SSR · 传世典藏  ✧'
      : rarity === 'SR'
        ? '✦  SR · 极光珍藏  ✦'
        : '·  R · 风物手记  ·'
  bctx.fillText(tierHallmark, W / 2, H - 148)

  if (place.cardNo) {
    const serial = `NO. ${String(place.cardNo).padStart(3, '0')} / ${place.totalCards || 100}`
    bctx.fillStyle = 'rgba(34, 48, 64, 0.62)'
    bctx.font = '600 20px "Source Code Pro", "SF Mono", monospace'
    bctx.fillText(serial, W / 2, H - 104)
  }

  const frontAlbedo = new THREE.CanvasTexture(frontCanvas)
  frontAlbedo.colorSpace = THREE.SRGBColorSpace
  frontAlbedo.anisotropy = 8

  const frontFoilMask = new THREE.CanvasTexture(maskCanvas)
  frontFoilMask.anisotropy = 4

  const backAlbedo = new THREE.CanvasTexture(backCanvas)
  backAlbedo.colorSpace = THREE.SRGBColorSpace
  backAlbedo.anisotropy = 8

  return { frontAlbedo, frontFoilMask, backAlbedo }
}

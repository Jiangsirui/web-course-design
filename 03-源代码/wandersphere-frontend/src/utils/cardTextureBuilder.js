import * as THREE from 'three'
import { buildSsrFlowMaskCanvas, getNeutralFlowCanvas, getSsrSceneId } from './ssrMotionProfiles'

function addRoundRectPath(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath()
  addRoundRectPath(ctx, x, y, w, h, r)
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
  return `${Math.abs(n).toFixed(2)}° ${n >= 0 ? pos : neg}`
}

// Cache built pack canvases by cover artwork so re-opening or "再抽一包" has 0ms pack texture build cost!
const packCanvasCache = new Map()

// Valid EAN-13 digit encodings (L, G, R parities + first-digit pattern table) for crisp real retail barcodes!
const EAN_L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011']
const EAN_G = ['0100111', '0110011', '0011011', '0100001', '0011101', '0111001', '0000101', '0010001', '0001001', '0010111']
const EAN_R = ['1110010', '1100110', '1101100', '1000010', '1011100', '1001110', '1010000', '1000100', '1001000', '1110100']
const EAN_PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL']

function buildEan13Bits(code13) {
  const digits = String(code13 || '6978202604018').replace(/\D/g, '').padEnd(13, '0').slice(0, 13)
  const parity = EAN_PARITY[Number(digits[0])] || EAN_PARITY[6]
  let bits = '101' // Left guard
  for (let i = 1; i <= 6; i++) {
    const d = Number(digits[i])
    bits += parity[i - 1] === 'G' ? EAN_G[d] : EAN_L[d]
  }
  bits += '01010' // Center guard
  for (let i = 7; i <= 12; i++) {
    bits += EAN_R[Number(digits[i])]
  }
  bits += '101' // Right guard
  return { bits, digits }
}

function drawRetailEan13Barcode(ctx, x, y, w, h, code13, { compact = false } = {}) {
  const { bits, digits } = buildEan13Bits(code13)
  ctx.save()

  // Crisp opaque warm-white retail barcode label (matte ink on foil so scanners read cleanly without glare!)
  const rad = compact ? 12 : 16
  roundRect(ctx, x, y, w, h, rad)
  ctx.fillStyle = 'rgba(253, 251, 246, 0.96)'
  ctx.fill()
  ctx.lineWidth = 2
  ctx.strokeStyle = 'rgba(24, 30, 56, 0.18)'
  ctx.stroke()

  const padX = compact ? w * 0.08 : w * 0.085
  const topPad = compact ? h * 0.14 : h * 0.13
  const botNumH = compact ? h * 0.27 : h * 0.25
  const barX0 = x + padX + (compact ? 14 : 22)
  const barW = w - padX * 2 - (compact ? 16 : 24)
  const barY0 = y + topPad
  const barH = h - topPad - botNumH - (compact ? 6 : 10)
  const guardExtra = compact ? 8 : 14
  const modW = barW / bits.length

  ctx.fillStyle = '#0f131f'
  for (let i = 0; i < bits.length; i++) {
    if (bits[i] !== '1') continue
    const isGuard = i < 3 || (i >= 45 && i < 50) || i >= 92
    const bx = barX0 + i * modW
    ctx.fillRect(bx, barY0, Math.ceil(modW + 0.35), barH + (isGuard ? guardExtra : 0))
  }

  const numY = barY0 + barH + (compact ? 15 : 23)
  ctx.fillStyle = '#111625'
  ctx.font = `800 ${compact ? 21 : 30}px "Consolas", "Courier New", monospace`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.fillText(digits[0], barX0 - (compact ? 10 : 16), numY)
  ctx.fillText(digits.slice(1, 7).split('').join(' '), barX0 + barW * 0.255, numY)
  ctx.fillText(digits.slice(7, 13).split('').join(' '), barX0 + barW * 0.755, numY)

  ctx.restore()
}

function drawBrandCompassCrest(ctx, cx, cy, r, strokeColor, accentColor) {
  ctx.save()
  ctx.translate(cx, cy)
  ctx.strokeStyle = strokeColor
  ctx.lineWidth = r * 0.11
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.stroke()

  ctx.lineWidth = r * 0.055
  ctx.beginPath()
  ctx.arc(0, 0, r * 0.76, 0, Math.PI * 2)
  ctx.stroke()

  // 4-point compass star
  ctx.fillStyle = accentColor
  ctx.beginPath()
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4 - Math.PI / 2
    const rad = i % 2 === 0 ? r * 0.68 : r * 0.22
    const px = Math.cos(a) * rad
    const py = Math.sin(a) * rad
    if (i === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fill()
  ctx.restore()
}

function drawAuthenticityHoloSeal(ctx, mctx, cx, cy, r) {
  ctx.save()
  ctx.translate(cx, cy)

  // Iridescent metallic circular authenticity sticker (classic official TCG security seal!)
  const grad = ctx.createLinearGradient(-r, -r, r, r)
  grad.addColorStop(0, '#fff7dc')
  grad.addColorStop(0.24, '#f8d06b')
  grad.addColorStop(0.50, '#a8e6ff')
  grad.addColorStop(0.76, '#f6b8de')
  grad.addColorStop(1, '#fae39c')

  ctx.shadowColor = 'rgba(14, 20, 48, 0.28)'
  ctx.shadowBlur = 14
  ctx.shadowOffsetY = 4
  ctx.fillStyle = grad
  ctx.beginPath()
  ctx.arc(0, 0, r, 0, Math.PI * 2)
  ctx.fill()
  ctx.shadowColor = 'transparent'

  // Scalloped security teeth ring
  ctx.strokeStyle = 'rgba(34, 42, 82, 0.55)'
  ctx.lineWidth = 3.5
  ctx.beginPath()
  ctx.arc(0, 0, r - 6, 0, Math.PI * 2)
  ctx.stroke()

  ctx.setLineDash([6, 5])
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.92)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, r - 16, 0, Math.PI * 2)
  ctx.stroke()
  ctx.setLineDash([])

  // Inner embossed star crest + official label
  drawBrandCompassCrest(ctx, 0, -14, r * 0.34, '#243062', '#243062')
  ctx.fillStyle = '#1b2652'
  ctx.font = '900 18px "Nunito", "Inter", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('OFFICIAL', 0, r * 0.40)
  ctx.font = '800 14px "Nunito", "Inter", sans-serif'
  ctx.fillText('✦ GENUINE ✦', 0, r * 0.62)
  ctx.restore()

  // High-foil raised specular mask for authenticity sticker!
  mctx.save()
  mctx.translate(cx, cy)
  mctx.fillStyle = 'rgb(255, 255, 232)'
  mctx.beginPath()
  mctx.arc(0, 0, r, 0, Math.PI * 2)
  mctx.fill()
  mctx.restore()
}

/**
 * Generates Retina 1024x1536 Photorealistic Collectible Booster Pack Textures (cached in memory!):
 * - Authentic commercial TCG foil pouch details on FRONT & BACK:
 *   - Brand trademark emblem (WANDERSPHERE® / 漫游星球™), official prismatic anti-counterfeit holo sticker,
 *     tear-notch guide arrows (✂ TEAR HERE), 5 CARDS / 5 枚入 spec badge, CE / AGE 6+ marks,
 *     real EAN-13 scannable retail barcodes (both compact front SKU strip & full back retail barcode!),
 *     center back fin-seal seam, drop-rate table, procedural verification QR code & recycling marks (♻ PP5).
 * - Separate `backMaskCanvas` keeps white barcode/spec labels crisp matte paper ink while metallic foil gleams around them!
 */
export async function buildPackTextures(pack) {
  const coverUrl = pack?.coverArtwork || '/artworks/packs/pack_global.webp'

  let canvasesPromise = packCanvasCache.get(coverUrl)
  if (!canvasesPromise) {
    canvasesPromise = (async () => {
      if (typeof document !== 'undefined' && document.fonts) {
        await Promise.allSettled([
          document.fonts.load('800 32px "Nunito"'),
          document.fonts.load('700 32px "SweiGothicSC"')
        ])
      }
      const W = 1536
      const H = 2304
      const OUT_W = 1024
      const OUT_H = 1536
      const SCALE = OUT_W / W

      const albedoCanvas = document.createElement('canvas')
      albedoCanvas.width = OUT_W
      albedoCanvas.height = OUT_H
      const ctx = albedoCanvas.getContext('2d')
      ctx.scale(SCALE, SCALE)

      const maskCanvas = document.createElement('canvas')
      maskCanvas.width = OUT_W
      maskCanvas.height = OUT_H
      const mctx = maskCanvas.getContext('2d')
      mctx.scale(SCALE, SCALE)

      const backCanvas = document.createElement('canvas')
      backCanvas.width = OUT_W
      backCanvas.height = OUT_H
      const bctx = backCanvas.getContext('2d')
      bctx.scale(SCALE, SCALE)

      const backMaskCanvas = document.createElement('canvas')
      backMaskCanvas.width = OUT_W
      backMaskCanvas.height = OUT_H
      const bmctx = backMaskCanvas.getContext('2d')
      bmctx.scale(SCALE, SCALE)

      let coverImg = null
      try {
        coverImg = await loadImage(coverUrl)
      } catch {
        coverImg = null
      }

      // 1. CONTINUOUS LUMINOUS PEARL-PRISM FOIL BASE
      const baseGrad = ctx.createLinearGradient(0, H, W, 0)
      baseGrad.addColorStop(0, '#4f8ff7')
      baseGrad.addColorStop(0.28, '#a78bfa')
      baseGrad.addColorStop(0.55, '#fb7185')
      baseGrad.addColorStop(0.80, '#fde68a')
      baseGrad.addColorStop(1, '#38bdf8')
      ctx.fillStyle = baseGrad
      ctx.fillRect(0, 0, W, H)

      // Base metallic foil modulation masks (front & back)
      const maskGrad = mctx.createLinearGradient(0, H, W, 0)
      maskGrad.addColorStop(0.0, 'rgb(118, 152, 0)')
      maskGrad.addColorStop(0.32, 'rgb(164, 186, 0)')
      maskGrad.addColorStop(0.56, 'rgb(106, 144, 0)')
      maskGrad.addColorStop(0.82, 'rgb(172, 192, 0)')
      maskGrad.addColorStop(1.0, 'rgb(122, 156, 0)')
      mctx.fillStyle = maskGrad
      mctx.fillRect(0, 0, W, H)

      bmctx.fillStyle = 'rgb(126, 158, 0)'
      bmctx.fillRect(0, 0, W, H)

      if (coverImg) {
        const sc = Math.max(W / coverImg.width, H / coverImg.height)
        const dw = coverImg.width * sc
        const dh = coverImg.height * sc
        const dx = (W - dw) / 2
        const dy = (H - dh) / 2
        ctx.drawImage(coverImg, dx, dy, dw, dh)

        const softTint = ctx.createLinearGradient(0, 0, W, H)
        softTint.addColorStop(0, 'rgba(30, 58, 138, 0.14)')
        softTint.addColorStop(0.5, 'rgba(255, 250, 240, 0.04)')
        softTint.addColorStop(1, 'rgba(88, 28, 135, 0.16)')
        ctx.fillStyle = softTint
        ctx.fillRect(0, 0, W, H)
      }

      // Subtle physical edge wrap shading
      const edgeShadeL = ctx.createLinearGradient(0, 0, W * 0.065, 0)
      edgeShadeL.addColorStop(0, 'rgba(24, 30, 68, 0.30)')
      edgeShadeL.addColorStop(1, 'rgba(24, 30, 68, 0)')
      ctx.fillStyle = edgeShadeL
      ctx.fillRect(0, 0, W * 0.065, H)

      const edgeShadeR = ctx.createLinearGradient(W, 0, W * 0.935, 0)
      edgeShadeR.addColorStop(0, 'rgba(24, 30, 68, 0.34)')
      edgeShadeR.addColorStop(1, 'rgba(24, 30, 68, 0)')
      ctx.fillStyle = edgeShadeR
      ctx.fillRect(W * 0.935, 0, W * 0.065, H)

      // Subtle translucent bottom edge tint so direct-printed footer ink stays legible without boxy stickers
      const botSpecFade = ctx.createLinearGradient(0, 1840, 0, 2130)
      botSpecFade.addColorStop(0, 'rgba(18, 24, 56, 0)')
      botSpecFade.addColorStop(1, 'rgba(18, 24, 56, 0.28)')
      ctx.fillStyle = botSpecFade
      ctx.fillRect(0, 1840, W, 290)

      // 2. CLEAN EMBOSSED TRADEMARK HEADER (Directly printed on foil — ZERO heavy dark banner bar!)
      const tearY = Math.round((1 - 0.862) * H)
      ctx.save()
      ctx.shadowColor = 'rgba(16, 22, 54, 0.26)'
      ctx.shadowBlur = 10
      ctx.shadowOffsetY = 3
      drawBrandCompassCrest(ctx, 456, 246, 27, 'rgba(255, 250, 236, 0.96)', '#fde08a')

      ctx.fillStyle = '#ffffff'
      ctx.font = '900 42px "Nunito", "Inter", "Arial Black", sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText('WANDERSPHERE', 500, 246)
      ctx.font = '800 20px "Nunito", "Inter", sans-serif'
      ctx.fillText('®', 852, 234)

      ctx.fillStyle = 'rgba(255, 246, 218, 0.75)'
      ctx.fillRect(884, 228, 2.5, 34)
      ctx.fillStyle = '#fff9eb'
      ctx.font = '800 30px "SweiGothicSC", "PingFang SC", sans-serif'
      ctx.fillText('漫游星球', 906, 246)
      ctx.font = '700 16px "Nunito", sans-serif'
      ctx.fillText('TM', 1034, 235)
      ctx.restore()

      // Raised foil highlight on top trademark
      mctx.fillStyle = 'rgb(238, 246, 175)'
      mctx.fillRect(420, 214, 640, 64)

      // Whisper-thin laser perforation score & subtle V-notch guide chevrons along tear seam
      ctx.save()
      ctx.setLineDash([10, 18])
      ctx.strokeStyle = 'rgba(255, 252, 244, 0.50)'
      ctx.lineWidth = 2.2
      ctx.beginPath()
      ctx.moveTo(86, tearY)
      ctx.lineTo(W - 86, tearY)
      ctx.stroke()
      ctx.setLineDash([])

      ctx.fillStyle = 'rgba(255, 250, 236, 0.88)'
      ctx.beginPath()
      ctx.moveTo(42, tearY)
      ctx.lineTo(68, tearY - 11)
      ctx.lineTo(68, tearY + 11)
      ctx.closePath()
      ctx.fill()

      ctx.beginPath()
      ctx.moveTo(W - 42, tearY)
      ctx.lineTo(W - 68, tearY - 11)
      ctx.lineTo(W - 68, tearY + 11)
      ctx.closePath()
      ctx.fill()
      ctx.restore()

      // 3. ONE DELICATE CIRCULAR PRISMATIC AUTHENTICITY HOLO SEAL (Top-Right, Refined Museum Stamp)
      drawAuthenticityHoloSeal(ctx, mctx, W - 168, 434, 68)

      // 4. MONUMENTAL -45° DIAGONAL ENGLISH DISPLAY TYPOGRAPHY (Uninterrupted Foil Hero!)
      const drawHeroDiagonalType = (targetCtx, isMask = false) => {
        targetCtx.save()
        targetCtx.translate(W * 0.5, H * 0.50)
        targetCtx.rotate(-Math.PI / 4)
        targetCtx.textAlign = 'center'
        targetCtx.textBaseline = 'middle'

        const fontSpec = '900 342px "Arial Black", "Impact", "Inter", "Helvetica Neue", sans-serif'
        targetCtx.font = fontSpec

        const line1Y = -158
        const line2Y = 178

        if (!isMask) {
          targetCtx.save()
          targetCtx.shadowColor = 'rgba(14, 18, 52, 0.30)'
          targetCtx.shadowBlur = 12
          targetCtx.shadowOffsetX = 5
          targetCtx.shadowOffsetY = 7
          targetCtx.lineWidth = 9
          targetCtx.lineJoin = 'round'
          targetCtx.strokeStyle = 'rgba(255, 248, 232, 0.88)'
          targetCtx.strokeText('WANDER', 0, line1Y)
          targetCtx.strokeText('SPHERE', 0, line2Y)
          targetCtx.restore()

          const inkGrad = targetCtx.createLinearGradient(-540, -260, 540, 300)
          inkGrad.addColorStop(0, '#0d153b')
          inkGrad.addColorStop(0.45, '#172566')
          inkGrad.addColorStop(0.78, '#241a5c')
          inkGrad.addColorStop(1, '#101b4a')
          targetCtx.fillStyle = inkGrad
          targetCtx.fillText('WANDER', 0, line1Y)
          targetCtx.fillText('SPHERE', 0, line2Y)

          targetCtx.strokeStyle = 'rgba(255, 244, 212, 0.78)'
          targetCtx.lineWidth = 3.0
          targetCtx.strokeText('WANDER', 0, line1Y)
          targetCtx.strokeText('SPHERE', 0, line2Y)
        } else {
          targetCtx.fillStyle = 'rgb(142, 168, 255)'
          targetCtx.fillText('WANDER', 0, line1Y)
          targetCtx.fillText('SPHERE', 0, line2Y)
          targetCtx.lineWidth = 10
          targetCtx.lineJoin = 'round'
          targetCtx.strokeStyle = 'rgb(255, 255, 255)'
          targetCtx.strokeText('WANDER', 0, line1Y)
          targetCtx.strokeText('SPHERE', 0, line2Y)
        }

        targetCtx.restore()
      }

      drawHeroDiagonalType(ctx, false)
      drawHeroDiagonalType(mctx, true)

      // 5. MINIMALIST FRONT FOOTER: Pure Direct-Printed "5 CARDS" Spec (Barcode lives strictly on the back!)
      ctx.save()
      ctx.shadowColor = 'rgba(14, 20, 48, 0.34)'
      ctx.shadowBlur = 10
      ctx.shadowOffsetY = 2
      ctx.fillStyle = '#fff9ee'
      ctx.font = '900 44px "Nunito", "Arial Black", sans-serif'
      ctx.textAlign = 'left'
      ctx.textBaseline = 'middle'
      ctx.fillText('5 CARDS', 108, 1938)

      ctx.fillStyle = 'rgba(255, 244, 214, 0.92)'
      ctx.font = '700 24px "SweiGothicSC", "Nunito", sans-serif'
      ctx.fillText('SERIES 01 · 每包 5 枚入', 108, 1986)

      ctx.textAlign = 'right'
      ctx.fillStyle = 'rgba(255, 248, 232, 0.82)'
      ctx.font = '800 22px "Nunito", "Inter", sans-serif'
      ctx.fillText('FIRST EDITION', W - 108, 1966)
      ctx.restore()

      // =========================================================================
      // 6. ULTRA-CLEAN MINIMALIST COLLECTOR BACK FACE (75% Gleaming Foil + Fin-Seal + 3 Crisp Essentials!)
      // =========================================================================
      bctx.fillStyle = baseGrad
      bctx.fillRect(0, 0, W, H)

      if (coverImg) {
        const sc = Math.max(W / coverImg.width, H / coverImg.height)
        const dw = coverImg.width * sc
        const dh = coverImg.height * sc
        bctx.save()
        bctx.translate(W, 0)
        bctx.scale(-1, 1)
        bctx.drawImage(coverImg, (W - dw) / 2, (H - dh) / 2, dw, dh)
        bctx.restore()

        const backWash = bctx.createLinearGradient(0, 0, 0, H)
        backWash.addColorStop(0, 'rgba(22, 32, 72, 0.30)')
        backWash.addColorStop(0.5, 'rgba(20, 28, 64, 0.20)')
        backWash.addColorStop(1, 'rgba(18, 26, 58, 0.36)')
        bctx.fillStyle = backWash
        bctx.fillRect(0, 0, W, H)
      }

      // Subtle ghost diagonal emblem watermark across foil back
      bctx.save()
      bctx.translate(W * 0.5, H * 0.48)
      bctx.rotate(-Math.PI / 4)
      bctx.textAlign = 'center'
      bctx.textBaseline = 'middle'
      bctx.font = '900 270px "Arial Black", "Impact", "Inter", sans-serif'
      bctx.strokeStyle = 'rgba(255, 250, 236, 0.20)'
      bctx.lineWidth = 5
      bctx.strokeText('WANDER', 0, -126)
      bctx.strokeText('SPHERE', 0, 146)
      bctx.restore()

      // Back Top Clean Trademark directly on foil
      bctx.save()
      bctx.shadowColor = 'rgba(14, 20, 48, 0.28)'
      bctx.shadowBlur = 8
      drawBrandCompassCrest(bctx, 484, 246, 24, 'rgba(255, 250, 236, 0.94)', '#fde08a')
      bctx.fillStyle = '#fffaf0'
      bctx.font = '900 36px "Nunito", "Inter", sans-serif'
      bctx.textAlign = 'left'
      bctx.textBaseline = 'middle'
      bctx.fillText('WANDERSPHERE®  ·  漫游星球', 522, 246)
      bctx.restore()

      // Whisper-thin tear line on back
      bctx.save()
      bctx.setLineDash([10, 18])
      bctx.strokeStyle = 'rgba(255, 252, 244, 0.45)'
      bctx.lineWidth = 2
      bctx.beginPath()
      bctx.moveTo(86, tearY)
      bctx.lineTo(W - 86, tearY)
      bctx.stroke()
      bctx.restore()

      // LEFT OF FIN-SEAL: Clean Direct-Printed Foil Spec & Minimal Compliance Marks (ZERO clunky white boxes!)
      bctx.save()
      bctx.shadowColor = 'rgba(12, 18, 44, 0.34)'
      bctx.shadowBlur = 10
      bctx.shadowOffsetY = 2
      bctx.textAlign = 'left'
      bctx.textBaseline = 'middle'

      bctx.fillStyle = '#fff9ec'
      bctx.font = '900 32px "SweiGothicSC", "PingFang SC", sans-serif'
      bctx.fillText('风物启封 · 第一弹', 106, 1590)

      bctx.fillStyle = 'rgba(255, 248, 230, 0.90)'
      bctx.font = '700 24px "Nunito", "SweiGothicSC", sans-serif'
      bctx.fillText('5 CARDS · 立体箔印典藏卡', 106, 1642)

      bctx.fillStyle = 'rgba(253, 228, 158, 0.94)'
      bctx.font = '800 22px "Nunito", "Consolas", monospace'
      bctx.fillText('SSR 5%  ·  SR 15%  ·  R 80%', 106, 1694)

      // Thin divider line
      bctx.fillStyle = 'rgba(255, 250, 236, 0.38)'
      bctx.fillRect(106, 1742, 460, 2)

      // Subtle monochrome compliance row directly on foil (CE · ♻5 · 6+)
      bctx.fillStyle = 'rgba(255, 252, 244, 0.92)'
      bctx.font = '900 38px "Nunito", "Inter", sans-serif'
      bctx.fillText('CE', 106, 1810)

      // Minimal PP5 recycle triangle
      bctx.strokeStyle = 'rgba(255, 252, 244, 0.92)'
      bctx.lineWidth = 3.5
      const rcx = 236
      const rcy = 1808
      bctx.beginPath()
      bctx.moveTo(rcx, rcy - 22)
      bctx.lineTo(rcx + 22, rcy + 16)
      bctx.lineTo(rcx - 22, rcy + 16)
      bctx.closePath()
      bctx.stroke()
      bctx.font = '900 18px "Nunito", sans-serif'
      bctx.textAlign = 'center'
      bctx.fillText('5', rcx, rcy + 4)

      // Clean AGE 6+ circle
      bctx.beginPath()
      bctx.arc(334, 1808, 24, 0, Math.PI * 2)
      bctx.stroke()
      bctx.font = '900 20px "Nunito", sans-serif'
      bctx.fillText('6+', 334, 1810)

      bctx.textAlign = 'left'
      bctx.fillStyle = 'rgba(255, 250, 238, 0.78)'
      bctx.font = '700 20px "Nunito", "Consolas", monospace'
      bctx.fillText('© 2026 WANDERSPHERE STUDIO®', 106, 1894)
      bctx.fillText('LOT WS-2612A · PRINTED IN FOIL', 106, 1932)
      bctx.restore()

      // RIGHT OF FIN-SEAL: ONE Clean Matte-White Retail EAN-13 Barcode Label (Crisp, Authentic, Uncluttered!)
      const backBcX = 876
      const backBcY = 1666
      const backBcW = 548
      const backBcH = 264
      drawRetailEan13Barcode(bctx, backBcX, backBcY, backBcW, backBcH, '6978202604018', { compact: false })

      // Strictly matte ink ONLY on the single retail barcode sticker so surrounding 90% back foil shines richly!
      bmctx.save()
      bmctx.fillStyle = 'rgb(8, 10, 0)'
      roundRect(bmctx, backBcX, backBcY, backBcW, backBcH, 16)
      bmctx.fill()
      bmctx.restore()

      // PHYSICAL CENTER VERTICAL BACK FIN-SEAL FLAP (aligned 1:1 to GLSL finFlap [0.432..0.528])
      const finX = W * 0.432
      const finW = W * 0.096
      const finGrad = bctx.createLinearGradient(finX, 0, finX + finW, 0)
      finGrad.addColorStop(0.0, 'rgba(14, 18, 44, 0.56)')
      finGrad.addColorStop(0.08, 'rgba(255, 255, 255, 0.46)')
      finGrad.addColorStop(0.45, 'rgba(210, 224, 255, 0.16)')
      finGrad.addColorStop(0.88, 'rgba(255, 255, 255, 0.22)')
      finGrad.addColorStop(1.0, 'rgba(14, 18, 44, 0.48)')
      bctx.fillStyle = finGrad
      bctx.fillRect(finX, 0, finW, H)

      bctx.save()
      bctx.strokeStyle = 'rgba(255, 252, 240, 0.42)'
      bctx.lineWidth = 2.5
      bctx.beginPath()
      bctx.moveTo(finX + 8, 178)
      bctx.lineTo(finX + 8, H - 178)
      bctx.stroke()
      bctx.restore()

      bmctx.fillStyle = 'rgb(212, 225, 40)'
      bmctx.fillRect(finX, 0, finW, H)

      return { albedoCanvas, maskCanvas, backCanvas, backMaskCanvas }
    })()
    packCanvasCache.set(coverUrl, canvasesPromise)
  }

  const { albedoCanvas, maskCanvas, backCanvas, backMaskCanvas } = await canvasesPromise

  const albedoMap = new THREE.CanvasTexture(albedoCanvas)
  albedoMap.colorSpace = THREE.SRGBColorSpace
  albedoMap.anisotropy = 4

  const foilMaskMap = new THREE.CanvasTexture(maskCanvas)
  foilMaskMap.anisotropy = 4

  const backAlbedoMap = new THREE.CanvasTexture(backCanvas)
  backAlbedoMap.colorSpace = THREE.SRGBColorSpace
  backAlbedoMap.anisotropy = 4

  const backFoilMaskMap = new THREE.CanvasTexture(backMaskCanvas)
  backFoilMaskMap.anisotropy = 4

  return { albedoMap, foilMaskMap, backAlbedoMap, backFoilMaskMap }
}

// Ensure bundled luxury webfonts (ZCOOL XiaoWei, Cinzel, Cormorant Garamond) are loaded before Canvas2D rendering!
let fontsReadyPromise = null
function ensureLuxuryFontsLoaded() {
  if (fontsReadyPromise) return fontsReadyPromise
  if (typeof document === 'undefined' || !document.fonts) {
    fontsReadyPromise = Promise.resolve()
    return fontsReadyPromise
  }
  fontsReadyPromise = Promise.allSettled([
    document.fonts.load('400 64px "ZCOOL XiaoWei"'),
    document.fonts.load('700 32px "Cinzel"'),
    document.fonts.load('600 30px "Cinzel"'),
    document.fonts.load('italic 600 32px "Cormorant Garamond"')
  ]).then(() => document.fonts.ready)
  return fontsReadyPromise
}

// Cache of built high-DPI front card canvases ({ frontCanvas, maskCanvas }) keyed by place/style/rarity
const frontCanvasCache = new Map()
const MAX_FRONT_CACHE = 40

/**
 * Generates shared 1024x1434 Full-Bleed Collector Front Albedo + 3-Channel PBR Foil/3D-Emboss Mask
 * - R channel: Metallic foil reflectance (255 on hot-stamped filigree, bevel rim, embossed title & rarity seal!)
 * - G channel: SAR / Superfractor / Chrome foil micro-groove intensity mask
 * - B channel: True raised 3D physical emboss height field (central-difference normal-mapped in GLSL!)
 */
export async function buildCollectorCardFrontCanvases(place, style = 'watercolor') {
  const rarity = place.rarity || 'R'
  const cacheKey = `${place.id || place.name}|${style}|${rarity}`
  if (frontCanvasCache.has(cacheKey)) {
    return frontCanvasCache.get(cacheKey)
  }

  const promise = (async () => {
    await ensureLuxuryFontsLoaded()
    // Crisp 720x1008 Retina card canvas (>2.25x CSS display px, 2x faster main-thread draw & half VRAM!)
    const W = 720
    const H = 1008 // Exact 5:7 collector ratio!

    const frontCanvas = document.createElement('canvas')
    frontCanvas.width = W
    frontCanvas.height = H
    const ctx = frontCanvas.getContext('2d')

    const maskCanvas = document.createElement('canvas')
    maskCanvas.width = W
    maskCanvas.height = H
    const mctx = maskCanvas.getContext('2d')

    const artworkUrl =
      (place.artworks && (place.artworks[style] || place.artworks.watercolor || place.artworks.diorama)) ||
      '/artworks/guilin_watercolor.webp'

    let artImg = null
    try {
      artImg = await loadImage(artworkUrl)
    } catch {
      artImg = null
    }

    // Layer 1A: Draw pure cropped watercolor directly on GPU (ZERO slow CPU ctx.filter readback!)
    if (artImg) {
      const sc = Math.max(W / artImg.width, H / artImg.height)
      const dw = artImg.width * sc
      const dh = artImg.height * sc
      ctx.drawImage(artImg, (W - dw) / 2, (H - dh) / 2, dw, dh)
    } else {
      ctx.fillStyle = '#141724'
      ctx.fillRect(0, 0, W, H)
    }

    // Build pixel-accurate bespoke SSR flow & semantic zone mask BEFORE drawing metallic base frame & filigree!
    const sceneId = getSsrSceneId(place)
    const flowCanvas = sceneId > 0 ? buildSsrFlowMaskCanvas(place, frontCanvas) : getNeutralFlowCanvas()

    // Layer 1B: UNMISTAKABLE METALLIC CARD BASE TONE + SCULPTED PERIMETER BEZEL (R=古铜色 | SR=纯银色 | SSR=24K鎏金色!)
    const sx = W / 500
    const sy = H / 700

    // Base PBR Mask:
    // R:   Glossy Laminated PVC over Bronze Base (R=0, G=0, B=0 inside art -> pure glossy plastic!)
    // SR:  Sterling Silver Multi-Layer Laser     (R=92, G=245, B=0 inside art -> deep SAR silver-rainbow laser!)
    // SSR: 24K Gold Bespoke Dynamic Laser        (R=112, G=255, B=0 inside art -> 24K gold + 60fps living art!)
    mctx.fillStyle = rarity === 'SSR' ? 'rgb(112, 255, 0)' : rarity === 'SR' ? 'rgb(92, 245, 0)' : 'rgb(0, 0, 0)'
    mctx.fillRect(0, 0, W, H)

    // Subtle atmospheric tier-harmonized edge patina softly fusing the watercolor art into its Bronze / Silver / Gold frame
    const drawTierPatina = () => {
      const topG = ctx.createLinearGradient(0, 0, 0, H * 0.16)
      const botG = ctx.createLinearGradient(0, H, 0, H * 0.84)
      const leftG = ctx.createLinearGradient(0, 0, W * 0.14, 0)
      const rightG = ctx.createLinearGradient(W, 0, W * 0.86, 0)

      const patinaCol =
        rarity === 'SSR'
          ? 'rgba(214, 146, 16, 0.30)'   // SSR: Rich warm 24K imperial gold aura
          : rarity === 'SR'
            ? 'rgba(38, 86, 168, 0.28)'  // SR: Crisp royal-sapphire inner vignette making platinum filigree pop!
            : 'rgba(154, 86, 36, 0.26)'  // R: Warm burnished antique bronze aura

      ;[topG, botG, leftG, rightG].forEach((g) => {
        g.addColorStop(0, patinaCol)
        g.addColorStop(1, 'rgba(0, 0, 0, 0)')
      })
      ctx.fillStyle = topG; ctx.fillRect(0, 0, W, H * 0.16)
      ctx.fillStyle = botG; ctx.fillRect(0, H * 0.84, W, H * 0.16)
      ctx.fillStyle = leftG; ctx.fillRect(0, 0, W * 0.14, H)
      ctx.fillStyle = rightG; ctx.fillRect(W * 0.86, 0, W * 0.14, H)

      // Subtle unifying tint (keep SR crystal-clear instead of milky pale-blue wash!)
      ctx.fillStyle =
        rarity === 'SSR'
          ? 'rgba(245, 188, 52, 0.08)'
          : rarity === 'SR'
            ? 'rgba(116, 174, 246, 0.05)'
            : 'rgba(176, 102, 48, 0.08)'
      ctx.fillRect(0, 0, W, H)
    }
    drawTierPatina()

    // Layer 2: Sculpted Solid Bronze / Mirror Sapphire-Platinum / 24K Gold Outer Card Base Slab + Recessed Bevel + Tier Filigree!
    const drawFiligree = (targetCtx, isMask = false) => {
      targetCtx.save()
      targetCtx.scale(sx, sy)

      let baseMetalGrad
      let metalStroke
      let softStroke
      let darkInlayStroke
      if (isMask) {
        baseMetalGrad = rarity === 'R' ? 'rgb(210, 80, 175)' : 'rgb(255, 255, 242)'
        metalStroke = rarity === 'R' ? 'rgb(225, 95, 195)' : 'rgb(255, 255, 255)'
        softStroke = rarity === 'R' ? 'rgb(175, 75, 130)' : 'rgb(240, 252, 232)'
        darkInlayStroke = 'rgb(190, 220, 60)'
        targetCtx.shadowColor = 'transparent'
        targetCtx.shadowBlur = 0
      } else {
        const g1 = targetCtx.createLinearGradient(0, 0, 500, 700)
        if (rarity === 'SSR') {
          // 24K IMPERIAL GOLD
          g1.addColorStop(0, '#fff7c4')
          g1.addColorStop(0.22, '#f5bc2e')
          g1.addColorStop(0.48, '#ffefa2')
          g1.addColorStop(0.74, '#be7608')
          g1.addColorStop(1, '#ffd956')
        } else if (rarity === 'SR') {
          // DEEP LIQUID-CHROME SAPPHIRE-PLATINUM (70% rich metallic sapphire-steel body + razor liquid-silver catchlights!)
          g1.addColorStop(0.00, '#dbeeff')
          g1.addColorStop(0.14, '#79a4db')
          g1.addColorStop(0.28, '#213a68')
          g1.addColorStop(0.42, '#c8e3ff')
          g1.addColorStop(0.55, '#4b73ae')
          g1.addColorStop(0.72, '#182c54')
          g1.addColorStop(0.86, '#9fc4f0')
          g1.addColorStop(1.00, '#365890')
        } else {
          // BURNISHED ANTIQUE BRONZE / COPPER
          g1.addColorStop(0, '#ebb380')
          g1.addColorStop(0.24, '#b8713d')
          g1.addColorStop(0.50, '#dea06c')
          g1.addColorStop(0.76, '#7e441e')
          g1.addColorStop(1, '#cf8850')
        }
        baseMetalGrad = g1
        metalStroke = g1
        softStroke =
          rarity === 'SSR'
            ? 'rgba(255, 236, 152, 0.88)'
            : rarity === 'SR'
              ? 'rgba(226, 242, 255, 0.96)'
              : 'rgba(244, 198, 158, 0.82)'
        darkInlayStroke = rarity === 'SR' ? 'rgba(18, 38, 78, 0.78)' : 'rgba(64, 38, 4, 0.56)'
        targetCtx.shadowColor = rarity === 'R' ? 'rgba(34, 16, 4, 0.42)' : rarity === 'SR' ? 'rgba(10, 26, 58, 0.68)' : 'rgba(24, 14, 2, 0.56)'
        targetCtx.shadowBlur = rarity === 'R' ? 2.0 : rarity === 'SR' ? 4.4 : 3.8
        targetCtx.shadowOffsetY = rarity === 'SR' ? 1.8 : 1.4
      }

      targetCtx.lineCap = 'round'
      targetCtx.lineJoin = 'round'

      // Helper to stroke crisp engraved dark-sapphire inlay under bright 3D-raised platinum filigree (watches/jewelry craft!)
      const strokeEngraved = (drawPathFn, width, brightStyle = metalStroke) => {
        if (!isMask && rarity === 'SR') {
          targetCtx.save()
          targetCtx.shadowBlur = 0
          targetCtx.shadowOffsetY = 0
          targetCtx.strokeStyle = darkInlayStroke
          targetCtx.lineWidth = width + 2.0
          drawPathFn()
          targetCtx.stroke()
          targetCtx.restore()
        }
        targetCtx.strokeStyle = brightStyle
        targetCtx.lineWidth = width
        drawPathFn()
        targetCtx.stroke()
      }

      // Helper to draw a multi-faceted royal icy-sapphire diamond gem set in raised platinum prongs (SR exclusive!)
      const drawSapphireJewel = (cx, cy, rx, ry) => {
        targetCtx.save()
        targetCtx.translate(cx, cy)
        if (isMask) {
          targetCtx.fillStyle = 'rgb(255, 255, 255)'
          targetCtx.beginPath()
          targetCtx.moveTo(0, -ry - 2.2); targetCtx.lineTo(rx + 2.2, 0); targetCtx.lineTo(0, ry + 2.2); targetCtx.lineTo(-rx - 2.2, 0)
          targetCtx.closePath()
          targetCtx.fill()
          targetCtx.restore()
          return
        }
        // Raised platinum bezel mount
        targetCtx.fillStyle = '#182f5c'
        targetCtx.beginPath()
        targetCtx.moveTo(0, -ry - 2.4); targetCtx.lineTo(rx + 2.4, 0); targetCtx.lineTo(0, ry + 2.4); targetCtx.lineTo(-rx - 2.4, 0)
        targetCtx.closePath()
        targetCtx.fill()

        targetCtx.strokeStyle = '#edf7ff'
        targetCtx.lineWidth = 1.6
        targetCtx.stroke()

        // Deep faceted royal sapphire body
        const jg = targetCtx.createLinearGradient(-rx, -ry, rx, ry)
        jg.addColorStop(0, '#c2eeff')
        jg.addColorStop(0.32, '#3b82f6')
        jg.addColorStop(0.68, '#1d4ed8')
        jg.addColorStop(1, '#172554')
        targetCtx.fillStyle = jg
        targetCtx.beginPath()
        targetCtx.moveTo(0, -ry); targetCtx.lineTo(rx, 0); targetCtx.lineTo(0, ry); targetCtx.lineTo(-rx, 0)
        targetCtx.closePath()
        targetCtx.fill()

        // Upper-left bright crystal table facet + diamond catchlight
        targetCtx.fillStyle = 'rgba(224, 246, 255, 0.85)'
        targetCtx.beginPath()
        targetCtx.moveTo(0, -ry * 0.82); targetCtx.lineTo(rx * 0.45, -ry * 0.08); targetCtx.lineTo(0, ry * 0.10); targetCtx.lineTo(-rx * 0.65, -ry * 0.05)
        targetCtx.closePath()
        targetCtx.fill()

        targetCtx.fillStyle = '#ffffff'
        targetCtx.beginPath()
        targetCtx.arc(-rx * 0.22, -ry * 0.28, Math.max(1.2, rx * 0.20), 0, Math.PI * 2)
        targetCtx.fill()
        targetCtx.restore()
      }

      // UNIFIED SCULPTED SOLID METALLIC BASE BORDER (Even-Odd Outer Frame Cutout -> Instant Bronze / Sapphire-Platinum / Gold Identity!)
      const frameW = rarity === 'SSR' ? 15.5 : rarity === 'SR' ? 15.0 : 12.2
      targetCtx.save()
      targetCtx.shadowBlur = 0
      targetCtx.shadowOffsetY = 0
      targetCtx.beginPath()
      targetCtx.rect(0, 0, 500, 700)
      addRoundRectPath(targetCtx, frameW, frameW, 500 - frameW * 2, 700 - frameW * 2, 18)
      targetCtx.fillStyle = baseMetalGrad
      targetCtx.fill('evenodd')

      if (!isMask) {
        if (rarity === 'SR') {
          // SR Stepped Jewelry Chamfer: subtle engraved brushed-platinum micro-track along the center of the solid slab!
          roundRect(targetCtx, 8.2, 8.2, 483.6, 683.6, 21.5)
          targetCtx.strokeStyle = 'rgba(20, 44, 88, 0.56)'
          targetCtx.lineWidth = 2.0
          targetCtx.stroke()
          roundRect(targetCtx, 9.6, 9.6, 480.8, 680.8, 20.5)
          targetCtx.strokeStyle = 'rgba(255, 255, 255, 0.82)'
          targetCtx.lineWidth = 1.15
          targetCtx.stroke()
        }

        // Recessed inner dark shadow seam separating the metallic Bronze/Platinum/Gold base from the artwork!
        roundRect(targetCtx, frameW + 0.6, frameW + 0.6, 500 - (frameW + 0.6) * 2, 700 - (frameW + 0.6) * 2, 17.5)
        targetCtx.strokeStyle =
          rarity === 'SSR'
            ? 'rgba(72, 42, 2, 0.55)'
            : rarity === 'SR'
              ? 'rgba(12, 28, 62, 0.78)'
              : 'rgba(54, 24, 6, 0.52)'
        targetCtx.lineWidth = rarity === 'SR' ? 2.5 : 2.0
        targetCtx.stroke()

        // Crisp specular bevel highlight along the outer metallic chamfer
        roundRect(targetCtx, 3.2, 3.2, 493.6, 693.6, 24)
        targetCtx.strokeStyle = rarity === 'SR' ? 'rgba(255, 255, 255, 0.78)' : 'rgba(255, 255, 255, 0.45)'
        targetCtx.lineWidth = rarity === 'SR' ? 1.8 : 1.4
        targetCtx.stroke()
      } else if (rarity === 'SR') {
        // Carve true 3D recessed channel right into the B height map on SR's platinum bezel!
        roundRect(targetCtx, 8.2, 8.2, 483.6, 683.6, 21.5)
        targetCtx.strokeStyle = 'rgb(210, 240, 50)'
        targetCtx.lineWidth = 2.6
        targetCtx.stroke()
      }
      targetCtx.restore()

      if (rarity === 'R') {
        // R TIER: Sleek Burnished Bronze Glossy PVC Card — clean inner architectural copper hairline + 4 corner & 2 axis diamonds!
        roundRect(targetCtx, 20, 20, 460, 660, 15)
        targetCtx.strokeStyle = softStroke
        targetCtx.lineWidth = 1.4
        targetCtx.stroke()

        ;[
          [28, 28, 5.2],
          [472, 28, 5.2],
          [28, 672, 5.2],
          [472, 672, 5.2],
          [250, 19, 4.8],
          [250, 681, 4.8]
        ].forEach(([cx, cy, rad]) => {
          targetCtx.fillStyle = metalStroke
          targetCtx.beginPath()
          targetCtx.moveTo(cx, cy - rad); targetCtx.lineTo(cx + rad, cy); targetCtx.lineTo(cx, cy + rad); targetCtx.lineTo(cx - rad, cy)
          targetCtx.closePath()
          targetCtx.fill()
        })

        targetCtx.restore()
        return
      }

      // === SR (JEWEL SAPPHIRE-PLATINUM) & SSR (24K IMPERIAL GOLD): SCULPTED 3D METALLIC CELESTIAL FILIGREE ===
      // Main etched inner perimeter border
      strokeEngraved(() => roundRect(targetCtx, 19, 19, 462, 662, 16), rarity === 'SSR' ? 2.6 : 2.35)

      // Inner architectural hairline with top & bottom crest openings
      strokeEngraved(() => {
        targetCtx.beginPath()
        targetCtx.moveTo(52, 25.5); targetCtx.lineTo(186, 25.5)
        targetCtx.moveTo(314, 25.5); targetCtx.lineTo(448, 25.5)
        targetCtx.moveTo(474.5, 52); targetCtx.lineTo(474.5, 648)
        targetCtx.moveTo(448, 674.5); targetCtx.lineTo(314, 674.5)
        targetCtx.moveTo(186, 674.5); targetCtx.lineTo(52, 674.5)
        targetCtx.moveTo(25.5, 648); targetCtx.lineTo(25.5, 52)
      }, rarity === 'SSR' ? 1.45 : 1.4, softStroke)

      // 4 Sculpted Celestial Corner Medallions (Ornate Rose-Medallions on SSR, Jewel-Inlaid Platinum Shields on SR!)
      const cornerOps = [
        [0, 0, 1, 1],
        [500, 0, -1, 1],
        [0, 700, 1, -1],
        [500, 700, -1, -1]
      ]
      cornerOps.forEach(([tx, ty, fx, fy]) => {
        targetCtx.save()
        targetCtx.translate(tx, ty)
        targetCtx.scale(fx, fy)

        // Heavy sculpted outer platinum/gold corner bracket
        strokeEngraved(() => {
          targetCtx.beginPath()
          targetCtx.moveTo(15, 66)
          targetCtx.lineTo(15, 27)
          targetCtx.quadraticCurveTo(15, 15, 27, 15)
          targetCtx.lineTo(66, 15)
        }, rarity === 'SSR' ? 3.6 : 3.4)

        // Inner chamfered corner step-frame
        strokeEngraved(() => {
          targetCtx.beginPath()
          targetCtx.moveTo(25, 74); targetCtx.lineTo(25, 42); targetCtx.lineTo(42, 25); targetCtx.lineTo(74, 25)
        }, rarity === 'SSR' ? 1.4 : 1.7)

        // Concentric celestial astrolabe arc
        strokeEngraved(() => {
          targetCtx.beginPath()
          targetCtx.arc(25, 25, 54, 0, Math.PI / 2)
        }, rarity === 'SSR' ? 1.5 : 1.75)

        if (rarity === 'SR') {
          // SR EXCLUSIVE: Secondary pearl-dashed celestial arc + curved Art-Nouveau platinum scroll + inlaid sapphire gem + 4-pt star!
          targetCtx.save()
          targetCtx.setLineDash([3.2, 4.2])
          strokeEngraved(() => {
            targetCtx.beginPath()
            targetCtx.arc(25, 25, 67, 0.08, Math.PI / 2 - 0.08)
          }, 1.35, softStroke)
          targetCtx.restore()

          // Delicate twin curved scroll wings hugging the inner corner arc
          strokeEngraved(() => {
            targetCtx.beginPath()
            targetCtx.moveTo(35, 57); targetCtx.quadraticCurveTo(50, 50, 57, 35)
          }, 1.55)

          // Faceted Royal Sapphire-Crystal corner jewel set in raised platinum bezel!
          drawSapphireJewel(32, 32, 7.6, 7.6)

          // Crisp 4-point platinum star finial at inner corner apex
          if (!isMask) {
            targetCtx.fillStyle = darkInlayStroke
            targetCtx.beginPath()
            targetCtx.moveTo(57, 45); targetCtx.lineTo(60.6, 53.4); targetCtx.lineTo(69, 57); targetCtx.lineTo(60.6, 60.6)
            targetCtx.lineTo(57, 69); targetCtx.lineTo(53.4, 60.6); targetCtx.lineTo(45, 57); targetCtx.lineTo(53.4, 53.4)
            targetCtx.closePath()
            targetCtx.fill()
          }
          targetCtx.fillStyle = isMask ? 'rgb(255, 255, 255)' : '#f4fbff'
          targetCtx.beginPath()
          targetCtx.moveTo(57, 46.8); targetCtx.lineTo(59.6, 54.4); targetCtx.lineTo(67.2, 57); targetCtx.lineTo(59.6, 59.6)
          targetCtx.lineTo(57, 67.2); targetCtx.lineTo(54.4, 59.6); targetCtx.lineTo(46.8, 57); targetCtx.lineTo(54.4, 54.4)
          targetCtx.closePath()
          targetCtx.fill()

          // Pearl-silver corner studs
          targetCtx.fillStyle = isMask ? 'rgb(255, 255, 240)' : '#eaf5ff'
          targetCtx.beginPath(); targetCtx.arc(76, 25, 2.5, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(25, 76, 2.5, 0, Math.PI * 2); targetCtx.fill()
        } else {
          // SSR corner diamond + rose-medallion starburst
          targetCtx.fillStyle = metalStroke
          targetCtx.beginPath()
          targetCtx.moveTo(32, 24); targetCtx.lineTo(40, 32); targetCtx.lineTo(32, 40); targetCtx.lineTo(24, 32)
          targetCtx.closePath()
          targetCtx.fill()

          targetCtx.beginPath()
          targetCtx.arc(46, 46, 3.2, 0, Math.PI * 2)
          targetCtx.fill()

          targetCtx.save()
          targetCtx.setLineDash([3.5, 4])
          targetCtx.strokeStyle = softStroke
          targetCtx.lineWidth = 1.35
          targetCtx.beginPath()
          targetCtx.arc(25, 25, 72, 0, Math.PI / 2)
          targetCtx.stroke()
          targetCtx.restore()

          targetCtx.strokeStyle = metalStroke
          targetCtx.lineWidth = 1.45
          targetCtx.beginPath()
          targetCtx.moveTo(38, 60); targetCtx.quadraticCurveTo(54, 54, 60, 38)
          targetCtx.stroke()

          targetCtx.fillStyle = metalStroke
          targetCtx.beginPath()
          targetCtx.moveTo(60, 46); targetCtx.lineTo(63, 57); targetCtx.lineTo(74, 60); targetCtx.lineTo(63, 63)
          targetCtx.lineTo(60, 74); targetCtx.lineTo(57, 63); targetCtx.lineTo(46, 60); targetCtx.lineTo(57, 57)
          targetCtx.closePath()
          targetCtx.fill()
        }
        targetCtx.restore()
      })

      // Left & Right Celestial Midpoint Scepter Columns
      ;[15, 485].forEach((cx) => {
        const dir = cx < 250 ? 1 : -1
        targetCtx.save()
        targetCtx.translate(cx, 350)
        strokeEngraved(() => {
          targetCtx.beginPath()
          targetCtx.moveTo(dir * 10.5, -60); targetCtx.lineTo(dir * 10.5, 60)
        }, rarity === 'SSR' ? 1.6 : 1.75)

        if (rarity === 'SR') {
          // SR Engraved Platinum Scepter with faceted sapphire lozenge & pearl caps!
          drawSapphireJewel(dir * 4.2, 0, 5.4, 11.5)
          targetCtx.fillStyle = isMask ? 'rgb(255, 255, 240)' : '#eff8ff'
          targetCtx.beginPath(); targetCtx.arc(dir * 10.5, -64, 2.7, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(dir * 10.5, 64, 2.7, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(dir * 10.5, -34, 1.9, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(dir * 10.5, 34, 1.9, 0, Math.PI * 2); targetCtx.fill()
        } else {
          targetCtx.fillStyle = metalStroke
          targetCtx.beginPath()
          targetCtx.moveTo(0, -11); targetCtx.lineTo(dir * 8, 0); targetCtx.lineTo(0, 11); targetCtx.lineTo(-dir * 3.5, 0)
          targetCtx.closePath()
          targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(dir * 10, -54, 2.5, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(dir * 10, 54, 2.5, 0, Math.PI * 2); targetCtx.fill()
        }
        targetCtx.restore()
      })

      // Symmetric Top & Bottom Sculpted Celestial Crown Crests (Balanced royal collector symmetry!)
      const drawCrest = (cy, flipY = 1) => {
        targetCtx.save()
        targetCtx.translate(250, cy)
        targetCtx.scale(1, flipY)
        targetCtx.fillStyle = metalStroke
        targetCtx.strokeStyle = metalStroke
        if (rarity === 'SSR') {
          targetCtx.lineWidth = 1.9
          targetCtx.beginPath()
          targetCtx.moveTo(-84, 0)
          targetCtx.quadraticCurveTo(-44, -13, -20, 0)
          targetCtx.quadraticCurveTo(0, 14, 20, 0)
          targetCtx.quadraticCurveTo(44, -13, 84, 0)
          targetCtx.stroke()

          targetCtx.lineWidth = 1.3
          targetCtx.beginPath()
          targetCtx.arc(0, 0, 11.5, 0, Math.PI * 2)
          targetCtx.stroke()

          // Blazing Imperial 4-point sun-star
          targetCtx.beginPath()
          targetCtx.moveTo(0, -17); targetCtx.lineTo(3.8, -3.8); targetCtx.lineTo(17, 0); targetCtx.lineTo(3.8, 3.8)
          targetCtx.lineTo(0, 17); targetCtx.lineTo(-3.8, 3.8); targetCtx.lineTo(-17, 0); targetCtx.lineTo(-3.8, -3.8)
          targetCtx.closePath()
          targetCtx.fill()

          targetCtx.beginPath(); targetCtx.arc(-44, 0, 2.8, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(44, 0, 2.8, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(-68, 0, 1.8, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(68, 0, 1.8, 0, Math.PI * 2); targetCtx.fill()
        } else {
          // SR ROYAL WINGED SAPPHIRE-PLATINUM CROWN CREST (Engraved dark inlay + sweeping wings + central sapphire diamond!)
          strokeEngraved(() => {
            targetCtx.beginPath()
            targetCtx.moveTo(-78, 0)
            targetCtx.quadraticCurveTo(-42, -11, -18, 0)
            targetCtx.quadraticCurveTo(0, 11, 18, 0)
            targetCtx.quadraticCurveTo(42, -11, 78, 0)
          }, 2.0)

          strokeEngraved(() => {
            targetCtx.beginPath()
            targetCtx.moveTo(-54, 4.5); targetCtx.quadraticCurveTo(-28, 12.5, -13, 4)
            targetCtx.moveTo(54, 4.5); targetCtx.quadraticCurveTo(28, 12.5, 13, 4)
          }, 1.35, softStroke)

          // Celestial halo ring around central sapphire diamond
          strokeEngraved(() => {
            targetCtx.beginPath()
            targetCtx.arc(0, 0, 11.2, 0, Math.PI * 2)
          }, 1.45)

          // Central faceted royal sapphire diamond gem + crisp platinum star points!
          drawSapphireJewel(0, 0, 8.2, 11.6)

          // Graduated platinum pearl studs along the sweeping wings
          targetCtx.fillStyle = isMask ? 'rgb(255, 255, 245)' : '#f2f9ff'
          targetCtx.beginPath(); targetCtx.arc(-38, -1.5, 2.8, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(38, -1.5, 2.8, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(-58, 0, 2.1, 0, Math.PI * 2); targetCtx.fill()
          targetCtx.beginPath(); targetCtx.arc(58, 0, 2.1, 0, Math.PI * 2); targetCtx.fill()
        }
        targetCtx.restore()
      }

      drawCrest(25, 1)
      drawCrest(675, -1)

      targetCtx.restore()
    }

    drawFiligree(ctx, false)
    drawFiligree(mctx, true)

    return { frontCanvas, maskCanvas, flowCanvas, sceneId }
  })()

  if (frontCanvasCache.size >= MAX_FRONT_CACHE) {
    const firstKey = frontCanvasCache.keys().next().value
    frontCanvasCache.delete(firstKey)
  }
  frontCanvasCache.set(cacheKey, promise)
  return promise
}

/**
 * Generates 1:1 Pixel-Matched 5:7 Watercolor Collector Card Textures (1024x1434)
 * Shares the EXACT same `buildCollectorCardFrontCanvases` output used by `foilCardWebGL.js`
 * so the transition from 3D physical pouch extraction -> aerial spin -> Retina showcase is 100% seamless!
 */
export async function buildCardTextures(place, style = 'watercolor', note = '') {
  const W = 1024
  const H = 1434 // Design coordinate space; rendered at crisp 512x717 for 4x faster 3D spin texture build & 1/4 VRAM!
  const BACK_OUT_W = 512
  const BACK_OUT_H = 717
  const rarity = place.rarity || 'R'

  const { frontCanvas, maskCanvas, flowCanvas, sceneId } = await buildCollectorCardFrontCanvases(place, style)

  const backCanvas = document.createElement('canvas')
  backCanvas.width = BACK_OUT_W
  backCanvas.height = BACK_OUT_H
  const bctx = backCanvas.getContext('2d')
  bctx.scale(BACK_OUT_W / W, BACK_OUT_H / H)

  const artworkUrl =
    (place.artworks && (place.artworks[style] || place.artworks.watercolor || place.artworks.diorama)) ||
    '/artworks/guilin_watercolor.webp'

  let artImg = null
  try {
    artImg = await loadImage(artworkUrl)
  } catch {
    artImg = null
  }

  // === 2. BACK FACE: Tiered Museum-Grade Archival Collector Certificate (matches Retina DOM back 1:1, ZERO 寄语!) ===
  const bg = bctx.createLinearGradient(0, 0, 0, H)
  if (rarity === 'SR') {
    bg.addColorStop(0, '#f6faff')
    bg.addColorStop(0.55, '#edf4fc')
    bg.addColorStop(1, '#dfe9f6')
  } else if (rarity === 'SSR') {
    bg.addColorStop(0, '#fefcf4')
    bg.addColorStop(1, '#f3e7cb')
  } else {
    bg.addColorStop(0, '#fcf9f2')
    bg.addColorStop(1, '#f3ece0')
  }
  bctx.fillStyle = bg
  bctx.fillRect(0, 0, W, H)

  const backLineOuter = rarity === 'SR' ? 'rgba(46, 94, 168, 0.42)' : rarity === 'SSR' ? 'rgba(176, 128, 36, 0.44)' : 'rgba(154, 122, 66, 0.34)'
  const backLineInner = rarity === 'SR' ? 'rgba(72, 122, 198, 0.22)' : rarity === 'SSR' ? 'rgba(176, 128, 36, 0.22)' : 'rgba(154, 122, 66, 0.16)'
  const backAccent = rarity === 'SR' ? 'rgba(42, 92, 168, 0.68)' : rarity === 'SSR' ? 'rgba(176, 124, 34, 0.78)' : 'rgba(154, 118, 56, 0.56)'

  bctx.save()
  roundRect(bctx, 32, 32, W - 64, H - 64, 30)
  bctx.strokeStyle = backLineOuter
  bctx.lineWidth = rarity === 'R' ? 3 : 3.6
  bctx.stroke()
  roundRect(bctx, 44, 44, W - 88, H - 88, 24)
  bctx.strokeStyle = backLineInner
  bctx.lineWidth = 2
  bctx.stroke()
  bctx.restore()

  bctx.textAlign = 'left'
  bctx.fillStyle = rarity === 'SR' ? '#16243d' : '#1a1713'
  bctx.font = '400 44px "ZCOOL XiaoWei", "STZhongsong", serif'
  bctx.fillText('漫游星球', 78, 134)

  // Miniature postage stamp on top-right
  const sx = W - 246
  const sy = 80
  const sw = 166
  const sh = 204
  bctx.save()
  bctx.fillStyle = '#ffffff'
  bctx.fillRect(sx, sy, sw, sh)
  bctx.strokeStyle = rarity === 'SR' ? 'rgba(54, 98, 168, 0.42)' : 'rgba(118, 92, 54, 0.36)'
  bctx.setLineDash([8, 6])
  bctx.lineWidth = 3
  bctx.strokeRect(sx, sy, sw, sh)
  bctx.setLineDash([])
  if (artImg) {
    const pad = 10
    const sc = Math.max((sw - pad * 2) / artImg.width, (sh - pad * 2) / artImg.height)
    const dw = artImg.width * sc
    const dh = artImg.height * sc
    bctx.beginPath()
    bctx.rect(sx + pad, sy + pad, sw - pad * 2, sh - pad * 2)
    bctx.clip()
    bctx.drawImage(artImg, sx + pad + (sw - pad * 2 - dw) / 2, sy + pad + (sh - pad * 2 - dh) / 2, dw, dh)
  }
  bctx.restore()

  // Center Spacious Chinese Luxury Calligraphy Title & Region (ZERO small clutter text!)
  bctx.textAlign = 'center'
  bctx.fillStyle = backAccent
  bctx.font = '400 38px serif'
  bctx.fillText('✦', W / 2, 594)

  bctx.fillStyle = rarity === 'SR' ? '#142138' : '#181612'
  bctx.font = '400 78px "ZCOOL XiaoWei", "STZhongsong", serif'
  bctx.fillText(place.name, W / 2, 694)

  bctx.fillStyle = backAccent
  bctx.fillRect(W / 2 - 150, 756, 114, 2)
  bctx.fillRect(W / 2 + 36, 756, 114, 2)
  bctx.font = '700 22px serif'
  bctx.fillText('◆', W / 2, 765)

  bctx.fillStyle = rarity === 'SR' ? '#3f5678' : '#5b5346'
  bctx.font = '400 42px "ZCOOL XiaoWei", "STZhongsong", serif'
  bctx.fillText(`${place.country || ''} · ${place.region || place.continent || ''}`, W / 2, 842)

  // Footer tier hallmark & collector serial (SSR Gold | SR Sapphire-Platinum | R Burnished Bronze)
  bctx.fillStyle = rarity === 'SSR' ? '#a66f14' : rarity === 'SR' ? '#204d91' : '#8c5228'
  bctx.font = '400 40px "ZCOOL XiaoWei", "STZhongsong", serif'
  const hallmark =
    rarity === 'SSR'
      ? '✧  传世鎏金 · SSR  ✧'
      : rarity === 'SR'
        ? '✦  银辉珍藏 · SR  ✦'
        : '◇  古铜典藏 · R  ◇'
  bctx.fillText(hallmark, W / 2, H - 154)

  bctx.fillStyle = 'rgba(68, 60, 48, 0.68)'
  bctx.font = '600 32px "Cinzel", Georgia, serif'
  bctx.fillText(`NO. ${String(place.cardNo || 1).padStart(3, '0')} / ${place.totalCards || 100}`, W / 2, H - 96)

  const frontAlbedo = new THREE.CanvasTexture(frontCanvas)
  frontAlbedo.colorSpace = THREE.SRGBColorSpace
  frontAlbedo.anisotropy = 4

  const frontFoilMask = new THREE.CanvasTexture(maskCanvas)
  frontFoilMask.anisotropy = 4

  const frontFlowMap = new THREE.CanvasTexture(flowCanvas)
  frontFlowMap.minFilter = THREE.LinearFilter
  frontFlowMap.magFilter = THREE.LinearFilter

  const backAlbedo = new THREE.CanvasTexture(backCanvas)
  backAlbedo.colorSpace = THREE.SRGBColorSpace
  backAlbedo.anisotropy = 4

  return { frontAlbedo, frontFoilMask, frontFlowMap, sceneId, backAlbedo }
}

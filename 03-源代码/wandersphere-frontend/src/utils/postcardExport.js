// Export high-resolution Polaroid-style double-sided travel postcard PNG

export async function exportPostcardPng({ place, styleLabel, artworkUrl, note }) {
  const width = 1200
  const height = 1520
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')

  // Warm paper cream background
  const bgGrad = ctx.createLinearGradient(0, 0, width, height)
  bgGrad.addColorStop(0, '#fcfbf7')
  bgGrad.addColorStop(1, '#f3f6f8')
  ctx.fillStyle = bgGrad
  ctx.fillRect(0, 0, width, height)

  // Subtle card border
  ctx.strokeStyle = '#dde5eb'
  ctx.lineWidth = 4
  ctx.strokeRect(24, 24, width - 48, height - 48)

  // Load artwork
  const img = await new Promise((resolve, reject) => {
    const el = new Image()
    el.crossOrigin = 'anonymous'
    el.onload = () => resolve(el)
    el.onerror = reject
    el.src = artworkUrl
  })

  // Draw rounded image frame
  const imgX = 68
  const imgY = 68
  const imgW = width - 136
  const imgH = 798
  ctx.save()
  roundRectPath(ctx, imgX, imgY, imgW, imgH, 28)
  ctx.clip()
  const scale = Math.max(imgW / img.width, imgH / img.height)
  const drawW = img.width * scale
  const drawH = img.height * scale
  ctx.drawImage(img, imgX + (imgW - drawW) / 2, imgY + (imgH - drawH) / 2, drawW, drawH)
  ctx.restore()

  // Style & rarity pill on image corner
  ctx.save()
  ctx.fillStyle = 'rgba(255, 255, 255, 0.86)'
  roundRectPath(ctx, imgX + 24, imgY + 24, 210, 44, 22)
  ctx.fill()
  ctx.fillStyle = '#2d7298'
  ctx.font = '600 22px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText(styleLabel || '立体微缩模型', imgX + 46, imgY + 53)
  ctx.restore()

  // Title & coordinates
  ctx.fillStyle = '#1a2430'
  ctx.font = '700 48px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText(place.name, 74, 945)

  ctx.fillStyle = '#5c6e80'
  ctx.font = '500 24px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText(`${place.enName}  ·  ${place.country}`, 74, 990)

  const coordText = `${Math.abs(place.lat).toFixed(2)}°${place.lat >= 0 ? 'N' : 'S'}  ${Math.abs(place.lng).toFixed(2)}°${place.lng >= 0 ? 'E' : 'W'}  |  海拔 ${place.elevation}m  |  ${place.liveTemp ?? '--'}°C ${place.weatherText || ''}`
  ctx.fillStyle = '#2d7298'
  ctx.font = '500 21px "SF Mono", "Consolas", monospace'
  ctx.fillText(coordText, 74, 1034)

  // Postmark stamp circle top-right of text block
  ctx.save()
  ctx.translate(width - 170, 965)
  ctx.rotate(-0.14)
  ctx.strokeStyle = 'rgba(45, 114, 152, 0.55)'
  ctx.lineWidth = 3
  ctx.beginPath()
  ctx.arc(0, 0, 68, 0, Math.PI * 2)
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(0, 0, 56, 0, Math.PI * 2)
  ctx.stroke()
  ctx.fillStyle = 'rgba(45, 114, 152, 0.8)'
  ctx.font = '700 18px "SF Mono", monospace'
  ctx.textAlign = 'center'
  ctx.fillText('WANDERSPHERE', 0, -8)
  ctx.font = '500 16px "SF Mono", monospace'
  ctx.fillText(new Date().toISOString().slice(0, 10), 0, 18)
  ctx.restore()

  // Divider dashed line
  ctx.save()
  ctx.setLineDash([8, 8])
  ctx.strokeStyle = '#cbd6df'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(74, 1074)
  ctx.lineTo(width - 74, 1074)
  ctx.stroke()
  ctx.restore()

  // Postcard handwritten-feel note area
  ctx.fillStyle = '#334252'
  ctx.font = '400 28px "PingFang SC", "Microsoft YaHei", sans-serif'
  const lines = wrapText(ctx, `“${note || place.defaultNote || place.tagline}”`, width - 156)
  lines.slice(0, 4).forEach((line, idx) => {
    ctx.fillText(line, 76, 1142 + idx * 50)
  })

  // Footer
  ctx.fillStyle = '#8b9cad'
  ctx.font = '500 20px "PingFang SC", "Microsoft YaHei", sans-serif'
  ctx.fillText('WanderSphere · 漫游星球 | 全球智能旅行与风物探索地图', 74, height - 68)

  const dataUrl = canvas.toDataURL('image/png')
  const link = document.createElement('a')
  link.download = `WanderSphere-${place.name}.png`
  link.href = dataUrl
  link.click()
}

function roundRectPath(ctx, x, y, w, h, r) {
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function wrapText(ctx, text, maxWidth) {
  const chars = Array.from(text)
  const lines = []
  let line = ''
  for (const ch of chars) {
    const test = line + ch
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line)
      line = ch
    } else {
      line = test
    }
  }
  if (line) lines.push(line)
  return lines
}

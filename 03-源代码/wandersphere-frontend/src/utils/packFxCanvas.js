/**
 * High-DPI 60fps 2D Overlay Particle, Shockwave, Singularity Vortex & Tumbling Foil Ribbon FX Engine
 * Synchronized frame-accurately with HoloPackStage3D ~10s opening choreography
 */
export function createPackFxEngine(canvas) {
  const ctx = canvas.getContext('2d')
  let w = 0
  let h = 0
  let dpr = 1
  let rafId = null
  const particles = []
  const shockwaves = []
  const lightBeams = []

  const RARITY_COLOR = {
    SSR: '#FBBF24',
    SR: '#7DD3FC',
    R: '#CBD5E1'
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2)
    w = window.innerWidth
    h = window.innerHeight
    canvas.width = Math.floor(w * dpr)
    canvas.height = Math.floor(h * dpr)
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
  }

  window.addEventListener('resize', resize)
  resize()

  /**
   * Phase 1: Inward converging luminous energy streams pulled into the opening foil pouch
   */
  function spawnInwardCharge(rarity = 'SR', count = 58) {
    const cx = w / 2
    const cy = h * 0.46
    const palettes = {
      SSR: ['#FBBF24', '#FEF08A', '#F59E0B', '#FFFBEB'],
      SR: ['#7DD3FC', '#A78BFA', '#38BDF8', '#F0F9FF'],
      R: ['#CBD5E1', '#E2E8F0', '#94A3B8']
    }
    const colors = palettes[rarity] || palettes.SR
    const total = rarity === 'SSR' ? Math.round(count * 1.35) : rarity === 'SR' ? count : Math.round(count * 0.45)

    for (let i = 0; i < total; i++) {
      const angle = Math.random() * Math.PI * 2
      const dist = 140 + Math.random() * Math.min(w, h) * 0.44
      particles.push({
        mode: 'inward',
        x: cx + Math.cos(angle) * dist,
        y: cy + Math.sin(angle) * dist,
        tx: cx,
        ty: cy,
        speed: 0.055 + Math.random() * 0.065,
        size: (rarity === 'SSR' ? 1.9 : 1.5) + Math.random() * 2.8,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.02 + Math.random() * 0.016
      })
    }
  }

  /**
   * Spiral Singularity Vortex: Inward orbiting star particles drawn into cosmic center
   */
  function spawnSingularityVortex(rarity = 'SSR', count = 110) {
    const cx = w / 2
    const cy = h * 0.46
    const palettes = {
      SSR: ['#FDE047', '#FBBF24', '#F59E0B', '#FFFBEB', '#F472B6'],
      SR: ['#38BDF8', '#7DD3FC', '#A78BFA', '#E0F2FE'],
      R: ['#E2E8F0', '#CBD5E1', '#94A3B8']
    }
    const colors = palettes[rarity] || palettes.SR
    const total = rarity === 'SSR' ? count : Math.round(count * 0.6)

    for (let i = 0; i < total; i++) {
      const armOffset = (i % 3) * ((Math.PI * 2) / 3)
      const dist = 180 + Math.random() * Math.min(w, h) * 0.42
      const angle = armOffset + Math.random() * 0.85
      particles.push({
        mode: 'vortex',
        cx,
        cy,
        r: dist,
        theta: angle,
        radialSpeed: 2.2 + Math.random() * 3.4,
        angularSpeed: 0.028 + Math.random() * 0.032,
        size: (rarity === 'SSR' ? 2.2 : 1.6) + Math.random() * 2.4,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.0075 + Math.random() * 0.009
      })
    }
  }

  /**
   * Radial Rotating Light Beams: High-tension energy shafts piercing through void
   */
  function spawnRadialBeams(rarity = 'SSR') {
    const beamCount = rarity === 'SSR' ? 12 : 8
    const beamCol = rarity === 'SSR' ? 'rgba(253, 224, 71, 0.16)' : 'rgba(125, 211, 252, 0.14)'
    for (let i = 0; i < beamCount; i++) {
      lightBeams.push({
        angle: (i / beamCount) * Math.PI * 2,
        angularVel: (i % 2 === 0 ? 1 : -1) * (0.003 + Math.random() * 0.004),
        width: 0.08 + Math.random() * 0.06,
        length: Math.max(w, h) * 0.85,
        alpha: 0.85,
        decay: 0.008,
        color: beamCol
      })
    }
  }

  /**
   * Phase 2: Expanding crisp shockwave rings + tumbling metallic foil ribbons / stardust burst
   */
  function spawnBurst(rarity = 'SR', originX = w / 2, originY = h * 0.48, scale = 1) {
    const palettes = {
      R: ['#E2E8F0', '#CBD5E1', '#94A3B8', '#F8FAFC'],
      SR: ['#A78BFA', '#38BDF8', '#7DD3FC', '#E0F2FE', '#C4B5FD'],
      SSR: ['#FBBF24', '#FEF08A', '#E6995C', '#F472B6', '#38BDF8', '#FDE68A']
    }
    const colors = palettes[rarity] || palettes.SR
    const count = Math.round((rarity === 'SSR' ? 148 : rarity === 'SR' ? 84 : 34) * scale)

    // Primary crisp expanding shockwave ring
    shockwaves.push({
      x: originX,
      y: originY,
      r: 18,
      maxR: (rarity === 'SSR' ? 520 : rarity === 'SR' ? 360 : 210) * scale,
      color: RARITY_COLOR[rarity] || '#7DD3FC',
      alpha: rarity === 'SSR' ? 0.95 : rarity === 'SR' ? 0.80 : 0.48,
      lineWidth: rarity === 'SSR' ? 5.5 : rarity === 'SR' ? 3.4 : 2
    })

    // Secondary delayed-feel prismatic outer shockwave for SSR & subtle secondary for SR
    if (rarity === 'SSR') {
      shockwaves.push({
        x: originX,
        y: originY,
        r: 4,
        maxR: 680 * scale,
        color: '#F472B6',
        alpha: 0.72,
        lineWidth: 3
      })
      shockwaves.push({
        x: originX,
        y: originY,
        r: 2,
        maxR: 580 * scale,
        color: '#FEF08A',
        alpha: 0.60,
        lineWidth: 2.2
      })
    } else if (rarity === 'SR') {
      shockwaves.push({
        x: originX,
        y: originY,
        r: 6,
        maxR: 440 * scale,
        color: '#A78BFA',
        alpha: 0.52,
        lineWidth: 2.2
      })
    }

    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = (2.2 + Math.random() * (rarity === 'SSR' ? 13.8 : rarity === 'SR' ? 8.6 : 5.0)) * scale
      particles.push({
        mode: 'burst',
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - (rarity === 'SSR' ? 2.6 : rarity === 'SR' ? 1.0 : 0.3),
        gravity: rarity === 'SSR' ? 0.12 : 0.07,
        drag: 0.966,
        size: (2.2 + Math.random() * (rarity === 'SSR' ? 5.2 : rarity === 'SR' ? 3.6 : 2.4)) * Math.max(0.75, scale),
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: (rarity === 'SSR' ? 0.008 : 0.012) + Math.random() * 0.011,
        isRibbon: rarity === 'SSR' && Math.random() > 0.44,
        isDiamond: rarity === 'SR' && Math.random() > 0.52,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.28
      })
    }
  }

  /**
   * Phase 3: Star Ignition Sparkle: Concentrated diamond starburst at star coordinates
   */
  function spawnStarSparkle(originX, originY, rarity = 'SSR') {
    const count = rarity === 'SSR' ? 32 : rarity === 'SR' ? 22 : 14
    const palettes = {
      SSR: ['#FEF08A', '#FDE047', '#F59E0B', '#FFFFFF'],
      SR: ['#7DD3FC', '#E0F2FE', '#A78BFA', '#FFFFFF'],
      R: ['#F1F5F9', '#CBD5E1', '#E2E8F0']
    }
    const colors = palettes[rarity] || palettes.SSR

    // Miniature quick shockwave ring around the star
    shockwaves.push({
      x: originX,
      y: originY,
      r: 4,
      maxR: rarity === 'SSR' ? 88 : 62,
      color: RARITY_COLOR[rarity] || '#FBBF24',
      alpha: 0.88,
      lineWidth: 2
    })

    for (let i = 0; i < count; i++) {
      const angle = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.35
      const speed = 1.8 + Math.random() * 4.8
      particles.push({
        mode: 'burst',
        x: originX,
        y: originY,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 0.03,
        drag: 0.95,
        size: 1.8 + Math.random() * 2.6,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.022 + Math.random() * 0.02,
        isDiamond: true,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.3
      })
    }
  }

  /**
   * Phase 4: Confetti Blizzard: 180+ gentle tumbling gold ribbons cascading across viewport
   */
  function spawnConfettiBlizzard(rarity = 'SSR', count = 180) {
    const palettes = {
      SSR: ['#FBBF24', '#FEF08A', '#F59E0B', '#F472B6', '#38BDF8', '#FFFFFF', '#FDE68A'],
      SR: ['#7DD3FC', '#A78BFA', '#38BDF8', '#E0F2FE', '#FFFFFF'],
      R: ['#CBD5E1', '#E2E8F0', '#94A3B8']
    }
    const colors = palettes[rarity] || palettes.SSR
    const total = rarity === 'SSR' ? count : Math.round(count * 0.55)

    for (let i = 0; i < total; i++) {
      particles.push({
        mode: 'flutter',
        x: Math.random() * w,
        y: -30 - Math.random() * (h * 0.45),
        vx: (Math.random() - 0.5) * 1.8,
        vy: 1.2 + Math.random() * 2.2,
        swayPhase: Math.random() * Math.PI * 2,
        swaySpeed: 0.028 + Math.random() * 0.036,
        size: 2.8 + Math.random() * 4.8,
        color: colors[Math.floor(Math.random() * colors.length)],
        life: 1,
        decay: 0.0035 + Math.random() * 0.004,
        isRibbon: Math.random() > 0.32,
        rot: Math.random() * Math.PI * 2,
        vRot: (Math.random() - 0.5) * 0.16
      })
    }
  }

  function clear() {
    particles.length = 0
    shockwaves.length = 0
    lightBeams.length = 0
    ctx.clearRect(0, 0, w, h)
  }

  function tick() {
    ctx.clearRect(0, 0, w, h)

    // 1. Render rotating light beams
    const cx = w / 2
    const cy = h * 0.46
    for (let i = lightBeams.length - 1; i >= 0; i--) {
      const b = lightBeams[i]
      b.angle += b.angularVel
      b.alpha -= b.decay
      if (b.alpha <= 0.01) {
        lightBeams.splice(i, 1)
        continue
      }
      ctx.save()
      ctx.globalAlpha = Math.max(0, b.alpha)
      ctx.fillStyle = b.color
      ctx.beginPath()
      ctx.moveTo(cx, cy)
      ctx.arc(cx, cy, b.length, b.angle - b.width / 2, b.angle + b.width / 2)
      ctx.closePath()
      ctx.fill()
      ctx.restore()
    }

    // 2. Render expanding crisp shockwaves
    for (let i = shockwaves.length - 1; i >= 0; i--) {
      const sw = shockwaves[i]
      sw.r += (sw.maxR - sw.r) * 0.11
      sw.alpha *= 0.93
      if (sw.alpha < 0.02) {
        shockwaves.splice(i, 1)
        continue
      }
      ctx.save()
      ctx.beginPath()
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2)
      ctx.strokeStyle = sw.color
      ctx.globalAlpha = sw.alpha
      ctx.lineWidth = sw.lineWidth
      ctx.stroke()
      ctx.restore()
    }

    // 3. Render all particle modes (inward, vortex, burst, flutter)
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i]

      if (p.mode === 'inward') {
        p.x += (p.tx - p.x) * p.speed
        p.y += (p.ty - p.y) * p.speed
        p.life -= p.decay
      } else if (p.mode === 'vortex') {
        p.r -= p.radialSpeed
        p.radialSpeed *= 1.015
        p.theta += p.angularSpeed
        p.x = p.cx + Math.cos(p.theta) * p.r
        p.y = p.cy + Math.sin(p.theta) * p.r
        p.life -= p.decay
        if (p.r <= 12) p.life = 0
      } else if (p.mode === 'flutter') {
        p.swayPhase += p.swaySpeed
        p.x += Math.sin(p.swayPhase) * 1.4 + p.vx
        p.y += p.vy
        p.rot += p.vRot
        p.life -= p.decay
      } else {
        p.vx *= p.drag
        p.vy = p.vy * p.drag + p.gravity
        p.x += p.vx
        p.y += p.vy
        p.rot += p.vRot
        p.life -= p.decay
      }

      if (p.life <= 0.01) {
        particles.splice(i, 1)
        continue
      }

      ctx.save()
      ctx.globalAlpha = Math.max(0, p.life)
      ctx.fillStyle = p.color
      if (p.isRibbon) {
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.fillRect(-p.size * 1.5, -p.size * 0.44, p.size * 3.0, p.size * 0.88)
      } else if (p.isDiamond) {
        ctx.translate(p.x, p.y)
        ctx.rotate(p.rot)
        ctx.beginPath()
        ctx.moveTo(0, -p.size * 1.35)
        ctx.lineTo(p.size * 0.72, 0)
        ctx.lineTo(0, p.size * 1.35)
        ctx.lineTo(-p.size * 0.72, 0)
        ctx.closePath()
        ctx.fill()
      } else {
        ctx.beginPath()
        ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.restore()
    }

    rafId = requestAnimationFrame(tick)
  }

  rafId = requestAnimationFrame(tick)

  function destroy() {
    if (rafId) cancelAnimationFrame(rafId)
    window.removeEventListener('resize', resize)
    particles.length = 0
    shockwaves.length = 0
    lightBeams.length = 0
  }

  return {
    spawnInwardCharge,
    spawnSingularityVortex,
    spawnRadialBeams,
    spawnBurst,
    spawnStarSparkle,
    spawnConfettiBlizzard,
    clear,
    destroy
  }
}

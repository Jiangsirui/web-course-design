// Gentle Web Audio API ambient soundscape & physical foil pack / card foley synthesizer

class AmbientSoundManager {
  constructor() {
    this.ctx = null
    this.masterGain = null
    this.analyser = null
    this.freqData = null
    this.noiseSource = null
    this.rainSource = null
    this.padOscs = []
    this.lfo = null
    this.mainFilter = null
    this.rainGain = null
    this.isPlaying = false
    this.sfxEnabled = true
    this.volume = 0.72
    this.currentType = 'ocean'
    this.currentProfile = {
      biome: 'ocean',
      windSpeed: 10,
      weatherText: '微风晴朗',
      isNight: true,
      placeName: '漫游星球'
    }
    this._lastCrinkleAt = 0
    this._lastTickAt = 0
  }

  toggleSfx() {
    this.sfxEnabled = !this.sfxEnabled
    return this.sfxEnabled
  }

  _playTone(freq, startOffset, duration, type = 'sine', peakGain = 0.12, endFreq = null) {
    if (!this.sfxEnabled) return
    const ctx = this.ensureCtx()
    if (!ctx) return
    const now = ctx.currentTime + startOffset
    const osc = ctx.createOscillator()
    const gain = ctx.createGain()
    osc.type = type
    osc.frequency.setValueAtTime(freq, now)
    if (endFreq) {
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + duration)
    }
    gain.gain.setValueAtTime(0.0001, now)
    gain.gain.linearRampToValueAtTime(peakGain, now + 0.02)
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)
    osc.connect(gain)
    gain.connect(ctx.destination)
    osc.start(now)
    osc.stop(now + duration + 0.03)
  }

  ensureCtx() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext
      if (!AudioCtx) return null
      this.ctx = new AudioCtx()
      this.masterGain = this.ctx.createGain()
      this.masterGain.gain.value = 0
      this.analyser = this.ctx.createAnalyser()
      this.analyser.fftSize = 64
      this.analyser.smoothingTimeConstant = 0.82
      this.freqData = new Uint8Array(this.analyser.frequencyBinCount)
      this.masterGain.connect(this.analyser)
      this.analyser.connect(this.ctx.destination)
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {})
    }
    return this.ctx
  }

  setVolume(val) {
    this.volume = Math.max(0.05, Math.min(1, Number(val) || 0.72))
    if (this.ctx && this.masterGain && this.isPlaying) {
      this.masterGain.gain.setTargetAtTime(0.24 * this.volume, this.ctx.currentTime, 0.15)
    }
  }

  getVisualizerBars(count = 12) {
    if (!this.isPlaying || !this.analyser || !this.freqData) {
      return new Array(count).fill(0.14)
    }
    this.analyser.getByteFrequencyData(this.freqData)
    const out = []
    const step = Math.max(1, Math.floor((this.freqData.length * 0.65) / count))
    for (let i = 0; i < count; i++) {
      const v = this.freqData[Math.min(this.freqData.length - 1, i * step + 1)] / 255
      out.push(Math.max(0.14, Math.min(1, v * 1.45)))
    }
    return out
  }

  startAmbient(type = 'ocean', profile = null) {
    const ctx = this.ensureCtx()
    if (!ctx) return
    this.stopNodesOnly()
    this.currentType = type
    if (profile) {
      this.currentProfile = { ...this.currentProfile, ...profile }
    }

    const wind = Number(this.currentProfile.windSpeed || 10)
    const weatherText = String(this.currentProfile.weatherText || '')
    const isRainy = /雨|阵雨|雷|雪|雾/.test(weatherText) || type === 'river' || this.currentProfile.biome === 'forest'
    const isOcean = type === 'ocean' || this.currentProfile.biome === 'coast' || this.currentProfile.biome === 'island'
    const isNight = Boolean(this.currentProfile.isNight)

    // Layer 1: Brownian Ocean Swell / High-Altitude Wind Bed
    const bufferSize = ctx.sampleRate * 4
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate)
    const data = buffer.getChannelData(0)
    let lastOut = 0
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1
      data[i] = (lastOut + 0.028 * white) / 1.028
      lastOut = data[i]
      data[i] *= 3.0
    }
    const noise = ctx.createBufferSource()
    noise.buffer = buffer
    noise.loop = true

    const filter = ctx.createBiquadFilter()
    filter.type = isOcean ? 'lowpass' : 'bandpass'
    filter.frequency.value = isOcean
      ? 290 + Math.min(240, wind * 9)
      : 380 + Math.min(540, wind * 18)
    filter.Q.value = isOcean ? 0.65 : 1.45

    const lfo = ctx.createOscillator()
    const lfoGain = ctx.createGain()
    lfo.frequency.value = isOcean ? 0.12 : 0.18 + Math.min(0.28, wind * 0.008)
    lfoGain.gain.value = isOcean ? 185 : 140 + Math.min(180, wind * 6)
    lfo.connect(lfoGain)
    lfoGain.connect(filter.frequency)

    const bedGain = ctx.createGain()
    bedGain.gain.value = isOcean ? 0.85 : 0.72
    noise.connect(filter)
    filter.connect(bedGain)
    bedGain.connect(this.masterGain)

    // Layer 2: Delicate Filtered Rain / Foliage Breeze Patter
    const rainBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate)
    const rData = rainBuf.getChannelData(0)
    for (let i = 0; i < rData.length; i++) {
      const droplet = Math.random() > 0.96 ? (Math.random() * 2 - 1) * 0.9 : (Math.random() * 2 - 1) * 0.25
      rData[i] = droplet
    }
    const rainSrc = ctx.createBufferSource()
    rainSrc.buffer = rainBuf
    rainSrc.loop = true
    const rainFilter = ctx.createBiquadFilter()
    rainFilter.type = 'bandpass'
    rainFilter.frequency.value = isRainy ? 2600 : 1750
    rainFilter.Q.value = 0.85
    const rainGain = ctx.createGain()
    rainGain.gain.value = isRainy ? 0.22 : 0.04
    rainSrc.connect(rainFilter)
    rainFilter.connect(rainGain)
    rainGain.connect(this.masterGain)

    // Layer 3: Ultra-Whisper Spatial Glass Harmonic Pad (Endel-style contemplative atmosphere)
    const freqs = isNight ? [130.81, 196.0, 293.66] : [146.83, 220.0, 329.63]
    const padOscs = freqs.map((f, idx) => {
      const osc = ctx.createOscillator()
      const g = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.value = f
      g.gain.value = idx === 0 ? 0.032 : 0.016
      osc.connect(g)
      g.connect(this.masterGain)
      osc.start()
      return osc
    })

    noise.start()
    rainSrc.start()
    lfo.start()

    this.noiseSource = noise
    this.rainSource = rainSrc
    this.padOscs = padOscs
    this.lfo = lfo
    this.mainFilter = filter
    this.rainGain = rainGain
    this.isPlaying = true

    const now = ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setTargetAtTime(0.24 * this.volume, now, 0.55)
  }

  stopNodesOnly() {
    try {
      this.noiseSource?.stop()
      this.rainSource?.stop()
      this.lfo?.stop()
      this.padOscs.forEach((o) => {
        try { o.stop() } catch { /* ignore */ }
      })
    } catch {
      // ignore
    }
    this.noiseSource = null
    this.rainSource = null
    this.padOscs = []
    this.lfo = null
    this.mainFilter = null
    this.rainGain = null
  }

  stopAmbient() {
    if (!this.ctx || !this.masterGain) {
      this.isPlaying = false
      return
    }
    const now = this.ctx.currentTime
    this.masterGain.gain.cancelScheduledValues(now)
    this.masterGain.gain.setTargetAtTime(0, now, 0.28)
    this.isPlaying = false
    setTimeout(() => {
      if (!this.isPlaying) this.stopNodesOnly()
    }, 650)
  }

  toggle(type = 'ocean', profile = null) {
    if (this.isPlaying) {
      this.stopAmbient()
      return false
    }
    this.startAmbient(type, profile)
    return true
  }

  updateSoundscape(profile = {}) {
    this.currentProfile = { ...this.currentProfile, ...profile }
    const nextType = profile.audioType || this.currentType
    if (this.isPlaying) {
      this.startAmbient(nextType, this.currentProfile)
    } else {
      this.currentType = nextType
    }
  }

  setBiome(type, profile = null) {
    if (profile) {
      this.updateSoundscape({ ...profile, audioType: type })
      return
    }
    if (this.isPlaying && type !== this.currentType) {
      this.startAmbient(type)
    } else {
      this.currentType = type
    }
  }

  // Ultra-subtle Apple Watch Digital Crown micro-tick when scrubbing the Solar Dial
  playCrownTick() {
    if (!this.sfxEnabled) return
    const nowMs = performance.now()
    if (nowMs - this._lastTickAt < 34) return
    this._lastTickAt = nowMs
    this._playTone(1680, 0, 0.018, 'sine', 0.025, 920)
  }

  // Deep crystalline resonance sweep for Antipode Core-Tunnel dive
  playAntipodeDive() {
    if (!this.sfxEnabled) return
    this._playTone(110, 0, 1.3, 'sine', 0.14, 55)
    this._playTone(329.63, 0.08, 1.15, 'triangle', 0.06, 659.25)
    this._playTone(493.88, 0.24, 1.1, 'sine', 0.05, 987.77)
  }

  // Translucent liquid-glass chime when picking up or burying a Geo Time Capsule
  playCapsuleBloom() {
    if (!this.sfxEnabled) return
    ;[587.33, 880.0, 1174.66].forEach((f, idx) => {
      this._playTone(f, idx * 0.065, 0.62, 'sine', 0.065)
    })
  }

  // Tactile Mylar foil micro-crinkle while dragging tear seam
  playFoilCrinkle(speed = 0.5) {
    if (!this.sfxEnabled) return
    const nowMs = performance.now()
    if (nowMs - this._lastCrinkleAt < 42) return
    this._lastCrinkleAt = nowMs

    try {
      const ctx = this.ensureCtx()
      if (!ctx) return
      const dur = 0.055
      const bufLen = Math.floor(ctx.sampleRate * dur)
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < bufLen; i++) {
        const env = Math.sin((i / bufLen) * Math.PI)
        // Sharp crispy foil crackle spikes
        const spike = Math.random() > 0.72 ? (Math.random() * 2 - 1) : (Math.random() * 0.35 - 0.175)
        data[i] = spike * env
      }

      const src = ctx.createBufferSource()
      src.buffer = buf

      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.value = 3400 + Math.random() * 2200
      bp.Q.value = 1.6

      const gain = ctx.createGain()
      gain.gain.value = Math.min(0.18, 0.07 + speed * 0.1)

      src.connect(bp)
      bp.connect(gain)
      gain.connect(ctx.destination)
      src.start()
    } catch {
      // ignore
    }
  }

  // Crisp realistic Mylar pouch rip (punchy 1400->4200Hz bandpass + subtle rarity spark)
  playPackOpenTear(rarity = 'SR') {
    if (!this.sfxEnabled) return
    try {
      const ctx = this.ensureCtx()
      if (!ctx) return
      const now = ctx.currentTime
      const dur = 0.28
      const bufLen = Math.floor(ctx.sampleRate * dur)
      const buf = ctx.createBuffer(1, bufLen, ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < bufLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufLen, 1.35)
      }

      const src = ctx.createBufferSource()
      src.buffer = buf

      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(1400, now)
      bp.frequency.exponentialRampToValueAtTime(4200, now + dur)
      bp.Q.value = 1.6

      const gain = ctx.createGain()
      gain.gain.setValueAtTime(0.22, now)
      gain.gain.exponentialRampToValueAtTime(0.001, now + dur)

      src.connect(bp)
      bp.connect(gain)
      gain.connect(ctx.destination)
      src.start(now)

      if (rarity === 'SSR') {
        this._playTone(118, 0.04, 0.36, 'sine', 0.1, 62)
      }
    } catch {
      // ignore
    }
  }

  // Anticipatory dual rising resonance charge sweep while card emerges from pouch
  playCharge(rarity = 'SR') {
    if (!this.sfxEnabled) return
    if (rarity === 'SSR') {
      this._playTone(190, 0, 0.72, 'triangle', 0.1, 560)
      this._playTone(380, 0.07, 0.65, 'sine', 0.08, 920)
    } else if (rarity === 'SR') {
      this._playTone(210, 0, 0.52, 'triangle', 0.085, 520)
      this._playTone(420, 0.06, 0.46, 'sine', 0.065, 840)
    } else {
      this._playTone(240, 0, 0.28, 'sine', 0.055, 420)
    }
  }

  // Epic multi-second rising Shepard anticipation build-up for AAA gacha opening (~4.5s build)
  playEpicAnticipation(rarity = 'SSR', duration = 4.2) {
    if (!this.sfxEnabled) return
    try {
      const ctx = this.ensureCtx()
      if (!ctx) return
      const now = ctx.currentTime

      // 1. Sub-bass planetary rumble swelling with anticipation
      const subOsc = ctx.createOscillator()
      const subGain = ctx.createGain()
      subOsc.type = 'sine'
      subOsc.frequency.setValueAtTime(rarity === 'SSR' ? 42 : rarity === 'SR' ? 54 : 65, now)
      subOsc.frequency.exponentialRampToValueAtTime(rarity === 'SSR' ? 88 : rarity === 'SR' ? 95 : 110, now + duration)
      subGain.gain.setValueAtTime(0.001, now)
      subGain.gain.linearRampToValueAtTime(rarity === 'SSR' ? 0.32 : 0.18, now + duration * 0.82)
      subGain.gain.exponentialRampToValueAtTime(0.001, now + duration)
      subOsc.connect(subGain)
      subGain.connect(ctx.destination)
      subOsc.start(now)
      subOsc.stop(now + duration)

      // 2. Rising resonant harmonic sweep
      const baseFreq = rarity === 'SSR' ? 146.83 : rarity === 'SR' ? 196.0 : 220.0
      const freqs = rarity === 'SSR' ? [baseFreq, baseFreq * 1.5, baseFreq * 2, baseFreq * 3] : [baseFreq, baseFreq * 2]
      freqs.forEach((f, idx) => {
        const osc = ctx.createOscillator()
        const g = ctx.createGain()
        osc.type = idx % 2 === 0 ? 'triangle' : 'sine'
        osc.frequency.setValueAtTime(f, now)
        osc.frequency.exponentialRampToValueAtTime(f * (rarity === 'SSR' ? 3.4 : 2.5), now + duration)

        g.gain.setValueAtTime(0.0001, now)
        g.gain.linearRampToValueAtTime((0.08 / freqs.length) * (idx + 1), now + duration * 0.88)
        g.gain.exponentialRampToValueAtTime(0.0001, now + duration)

        osc.connect(g)
        g.connect(ctx.destination)
        osc.start(now)
        osc.stop(now + duration)
      })

      // 3. Staged pre-climax shockwave pulses at key milestones
      if (rarity === 'SSR') {
        setTimeout(() => this._playTone(75, 0, 0.42, 'sine', 0.22, 45), 1800)
        setTimeout(() => this._playTone(85, 0, 0.48, 'sine', 0.26, 48), 2900)
        setTimeout(() => this._playTone(98, 0, 0.55, 'triangle', 0.30, 52), 3900)
      } else if (rarity === 'SR') {
        setTimeout(() => this._playTone(88, 0, 0.35, 'sine', 0.18, 50), 1600)
        setTimeout(() => this._playTone(105, 0, 0.40, 'triangle', 0.22, 55), 2600)
      }
    } catch {
      // ignore
    }
  }

  // Crystal glass star ping for sequential star ignitions (e.g. 1st to 5th star)
  playStarPing(index, total, rarity = 'SSR') {
    if (!this.sfxEnabled) return
    try {
      // C6 pentatonic ascending progression
      const ssrNotes = [1046.5, 1318.51, 1567.98, 2093.0, 2637.02] // C6, E6, G6, C7, E7
      const srNotes = [880.0, 1108.73, 1318.51, 1760.0]           // A5, C#6, E6, A6
      const rNotes = [659.25, 783.99, 987.77]                      // E5, G5, B5

      const noteList = rarity === 'SSR' ? ssrNotes : rarity === 'SR' ? srNotes : rNotes
      const freq = noteList[Math.min(index, noteList.length - 1)] || 1046.5

      this._playTone(freq, 0, 0.48, 'triangle', 0.12)
      this._playTone(freq * 2, 0.02, 0.32, 'sine', 0.07)
    } catch {
      // ignore
    }
  }

  // Massive supernova explosion boom
  playSupernovaImpact(rarity = 'SSR') {
    if (!this.sfxEnabled) return
    try {
      const ctx = this.ensureCtx()
      if (!ctx) return
      const now = ctx.currentTime

      // Sub-impact wave (38Hz -> 18Hz)
      const sub = ctx.createOscillator()
      const subG = ctx.createGain()
      sub.type = 'sine'
      sub.frequency.setValueAtTime(rarity === 'SSR' ? 48 : rarity === 'SR' ? 62 : 75, now)
      sub.frequency.exponentialRampToValueAtTime(16, now + (rarity === 'SSR' ? 1.4 : 0.8))
      subG.gain.setValueAtTime(rarity === 'SSR' ? 0.45 : 0.28, now)
      subG.gain.exponentialRampToValueAtTime(0.001, now + (rarity === 'SSR' ? 1.4 : 0.8))
      sub.connect(subG)
      subG.connect(ctx.destination)
      sub.start(now)
      sub.stop(now + (rarity === 'SSR' ? 1.4 : 0.8))

      // Metallic crash noise punch
      const dur = rarity === 'SSR' ? 0.65 : 0.45
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / data.length, 2.2)
      }
      const noise = ctx.createBufferSource()
      noise.buffer = buf
      const lp = ctx.createBiquadFilter()
      lp.type = 'lowpass'
      lp.frequency.setValueAtTime(rarity === 'SSR' ? 2400 : 1800, now)
      lp.frequency.exponentialRampToValueAtTime(220, now + dur)
      const nGain = ctx.createGain()
      nGain.gain.setValueAtTime(rarity === 'SSR' ? 0.35 : 0.22, now)
      nGain.gain.exponentialRampToValueAtTime(0.001, now + dur)
      noise.connect(lp)
      lp.connect(nGain)
      nGain.connect(ctx.destination)
      noise.start(now)
    } catch {
      // ignore
    }
  }

  // Punchy, unmistakably distinct 3-tier reveal burst signatures (Claude Archive Lydian/Crystal/Chime craft!)
  playCardRevealTone(rarity = 'SR') {
    if (!this.sfxEnabled) return
    try {
      if (rarity === 'SSR') {
        // Warm sub boom + radiant 7-note C-Lydian golden arpeggio!
        this._playTone(110, 0, 0.68, 'sine', 0.22, 55)
        const notes = [523.25, 659.25, 783.99, 987.77, 1174.66, 1318.51, 1567.98]
        notes.forEach((n, idx) => {
          this._playTone(n, idx * 0.065, 0.98, idx % 2 === 0 ? 'triangle' : 'sine', 0.115)
        })
      } else if (rarity === 'SR') {
        // Crisp sub-mid punch + luminous 5-note A-major sapphire crystal arpeggio!
        this._playTone(146.83, 0, 0.46, 'sine', 0.145, 73)
        ;[440, 554.37, 659.25, 880, 1108.73].forEach((n, idx) => {
          this._playTone(n, idx * 0.06, 0.68, 'triangle', 0.092)
        })
      } else {
        // Clean, crisp 3-note museum chime (understated & warm)
        ;[392, 493.88, 587.33].forEach((n, idx) => {
          this._playTone(n, idx * 0.055, 0.46, 'sine', 0.085)
        })
      }
    } catch {
      // ignore
    }
  }

  // Soft velvet mid-air spin swoosh for SSR 360° presentation
  playSSRSpinWhoosh() {
    if (!this.sfxEnabled) return
    try {
      const ctx = this.ensureCtx()
      if (!ctx) return
      const now = ctx.currentTime
      const dur = 0.4
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
      const d = buf.getChannelData(0)
      for (let i = 0; i < d.length; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.sin((i / d.length) * Math.PI)
      }
      const src = ctx.createBufferSource()
      src.buffer = buf
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(520, now)
      bp.frequency.exponentialRampToValueAtTime(1900, now + dur * 0.55)
      bp.frequency.exponentialRampToValueAtTime(640, now + dur)
      bp.Q.value = 1.8
      const gain = ctx.createGain()
      gain.gain.value = 0.07
      src.connect(bp)
      bp.connect(gain)
      gain.connect(ctx.destination)
      src.start(now)
    } catch {
      // ignore
    }
  }

  // Crisp tactile card-stock deck slide foley when swiping through a 5-card booster stack!
  playCardSlide(rarity = 'R') {
    if (!this.sfxEnabled) return
    try {
      const ctx = this.ensureCtx()
      if (!ctx) return
      const now = ctx.currentTime
      const dur = 0.14
      const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate)
      const data = buf.getChannelData(0)
      for (let i = 0; i < data.length; i++) {
        const t = i / data.length
        data[i] = (Math.random() * 2 - 1) * Math.sin(t * Math.PI) * Math.pow(1 - t, 0.6)
      }
      const src = ctx.createBufferSource()
      src.buffer = buf
      const bp = ctx.createBiquadFilter()
      bp.type = 'bandpass'
      bp.frequency.setValueAtTime(1100, now)
      bp.frequency.exponentialRampToValueAtTime(2900, now + dur)
      bp.Q.value = 1.4
      const gain = ctx.createGain()
      gain.gain.value = 0.13
      src.connect(bp)
      bp.connect(gain)
      gain.connect(ctx.destination)
      src.start(now)

      if (rarity === 'SSR') {
        this.playCardRevealTone('SSR')
      } else if (rarity === 'SR') {
        this.playCardRevealTone('SR')
      } else {
        this._playTone(587.33, 0.03, 0.22, 'sine', 0.055)
      }
    } catch {
      // ignore
    }
  }

  // Rarity-aware physical card flip whoosh + harmonic sparkle chime
  playCardFlip(rarity = 'R') {
    if (!this.sfxEnabled) return
    try {
      this._playTone(260, 0, 0.11, 'triangle', 0.065, 520)
      if (rarity === 'SSR') {
        this._playTone(1046.5, 0.05, 0.65, 'sine', 0.11)
        this._playTone(1318.5, 0.11, 0.7, 'triangle', 0.09)
        this._playTone(1567.98, 0.17, 0.8, 'sine', 0.08)
      } else if (rarity === 'SR') {
        this._playTone(783.99, 0.05, 0.45, 'sine', 0.09)
        this._playTone(987.77, 0.1, 0.5, 'triangle', 0.07)
      } else {
        this._playTone(587.33, 0.04, 0.3, 'sine', 0.07)
      }
    } catch {
      // ignore
    }
  }

  playSparkleChime() {
    this.playCardRevealTone('SR')
  }
}

export const ambientAudio = new AmbientSoundManager()

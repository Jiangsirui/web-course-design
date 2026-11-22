// Damped harmonic oscillator spring physics for weighty, physical card & foil pack motion

export class SpringValue {
  constructor(initial = 0, { stiffness = 170, damping = 18, mass = 1.1 } = {}) {
    this.value = initial
    this.target = initial
    this.velocity = 0
    this.stiffness = stiffness
    this.damping = damping
    this.mass = mass
  }

  setTarget(t) {
    this.target = t
  }

  snap(v) {
    this.value = v
    this.target = v
    this.velocity = 0
  }

  impulse(v) {
    this.velocity += v
  }

  step(dt) {
    const safeDt = Math.min(Math.max(dt, 0.001), 0.032)
    const force = -this.stiffness * (this.value - this.target)
    const damper = -this.damping * this.velocity
    const accel = (force + damper) / this.mass
    this.velocity += accel * safeDt
    this.value += this.velocity * safeDt
    return this.value
  }

  isSettled(eps = 0.004) {
    return Math.abs(this.value - this.target) < eps && Math.abs(this.velocity) < eps
  }
}

export class SpringGroup {
  constructor(spec) {
    this.springs = {}
    for (const [key, cfg] of Object.entries(spec)) {
      this.springs[key] = new SpringValue(cfg.initial ?? 0, cfg)
    }
    this._raf = null
    this._lastTime = 0
    this._onUpdate = null
  }

  onUpdate(cb) {
    this._onUpdate = cb
  }

  setTargets(targets) {
    for (const [k, v] of Object.entries(targets)) {
      if (this.springs[k]) this.springs[k].setTarget(v)
    }
    this.wake()
  }

  snapAll(values) {
    for (const [k, v] of Object.entries(values)) {
      if (this.springs[k]) this.springs[k].snap(v)
    }
    this._emit()
  }

  impulse(impulses) {
    for (const [k, v] of Object.entries(impulses)) {
      if (this.springs[k]) this.springs[k].impulse(v)
    }
    this.wake()
  }

  wake() {
    if (this._raf) return
    this._lastTime = performance.now()
    const tick = (now) => {
      const dt = (now - this._lastTime) / 1000
      this._lastTime = now
      let allSettled = true
      for (const s of Object.values(this.springs)) {
        s.step(dt)
        if (!s.isSettled()) allSettled = false
      }
      this._emit()
      if (allSettled) {
        this._raf = null
      } else {
        this._raf = requestAnimationFrame(tick)
      }
    }
    this._raf = requestAnimationFrame(tick)
  }

  _emit() {
    if (!this._onUpdate) return
    const snapshot = {}
    for (const [k, s] of Object.entries(this.springs)) {
      snapshot[k] = s.value
    }
    this._onUpdate(snapshot)
  }

  destroy() {
    if (this._raf) {
      cancelAnimationFrame(this._raf)
      this._raf = null
    }
  }
}

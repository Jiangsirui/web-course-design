import * as THREE from 'three'

const DEG = Math.PI / 180
const RAD = 180 / Math.PI

export function normalizeUtcHour(h) {
  const m = Number(h) % 24
  return m < 0 ? m + 24 : m
}

export function getCurrentUtcHour(date = new Date()) {
  return date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600
}

export function formatUtcHour(utcHour) {
  const h = normalizeUtcHour(utcHour)
  const hh = Math.floor(h)
  const mm = Math.floor((h - hh) * 60)
  return `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`
}

export function getDayOfYear(date = new Date()) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 0)
  const cur = Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate())
  return Math.floor((cur - start) / 86400000)
}

/**
 * Compute exact real-world subsolar latitude (solar declination) & longitude for a given UTC hour.
 */
export function getSubsolarPoint(utcHour = getCurrentUtcHour(), date = new Date()) {
  const doy = getDayOfYear(date)
  const lat = -23.44 * Math.cos(((360 / 365) * (doy + 10)) * DEG)
  let lng = (12 - normalizeUtcHour(utcHour)) * 15
  while (lng > 180) lng -= 360
  while (lng < -180) lng += 360
  return { lat, lng }
}

/**
 * Converts geographic lat/lng to unit direction matching Three.js SphereGeometry UV mapping in GlobeCanvas.
 */
export function latLngToUnitVector(lat, lng) {
  const phi = (90 - lat) * DEG
  const theta = (lng + 180) * DEG
  return new THREE.Vector3(
    -Math.sin(phi) * Math.cos(theta),
    Math.cos(phi),
    Math.sin(phi) * Math.sin(theta)
  ).normalize()
}

export function getSunDirectionVector(utcHour = getCurrentUtcHour(), date = new Date()) {
  const { lat, lng } = getSubsolarPoint(utcHour, date)
  return latLngToUnitVector(lat, lng)
}

/**
 * Real-time solar elevation angle & phase at any coordinate for any UTC hour.
 */
export function getSolarInfo(lat, lng, utcHour = getCurrentUtcHour(), date = new Date()) {
  const { lat: subLat, lng: subLng } = getSubsolarPoint(utcHour, date)
  const latR = lat * DEG
  const declR = subLat * DEG
  const haR = (lng - subLng) * DEG
  const sinE = Math.sin(latR) * Math.sin(declR) + Math.cos(latR) * Math.cos(declR) * Math.cos(haR)
  const elevation = Math.asin(Math.max(-1, Math.min(1, sinE))) * RAD

  // Finite difference +10min to distinguish Sunset vs Sunrise cleanly
  const { lng: nextSubLng } = getSubsolarPoint(normalizeUtcHour(utcHour + 0.16), date)
  const nextSinE = Math.sin(latR) * Math.sin(declR) + Math.cos(latR) * Math.cos(declR) * Math.cos((lng - nextSubLng) * DEG)
  const nextElev = Math.asin(Math.max(-1, Math.min(1, nextSinE))) * RAD
  const isSetting = nextElev < elevation

  let phase = 'DAY'
  let phaseLabel = '白昼'
  if (elevation >= -3.5 && elevation <= 13.5) {
    phase = isSetting ? 'GOLDEN_SUNSET' : 'GOLDEN_DAWN'
    phaseLabel = isSetting ? '黄金日落' : '破晓晨光'
  } else if (elevation > 13.5) {
    phase = 'DAY'
    phaseLabel = '日照白昼'
  } else if (elevation >= -12) {
    phase = 'TWILIGHT'
    phaseLabel = isSetting ? '蓝调暮色' : '微明拂晓'
  } else {
    phase = 'NIGHT'
    phaseLabel = '静谧星夜'
  }

  const localHour = normalizeUtcHour(utcHour + lng / 15)
  return {
    elevation: Number(elevation.toFixed(1)),
    isSetting,
    phase,
    phaseLabel,
    localHour,
    localTime: formatUtcHour(localHour)
  }
}

export function getAntipodeCoord(lat, lng) {
  const antiLat = Number((-lat).toFixed(4))
  const antiLng = Number((lng >= 0 ? lng - 180 : lng + 180).toFixed(4))
  return { lat: antiLat, lng: antiLng }
}

/**
 * Find landmarks experiencing genuine Golden Hour sunset (or sunrise) right now!
 */
export function findGoldenHourPlaces(landmarks, utcHour = getCurrentUtcHour(), kind = 'SUNSET') {
  const scored = landmarks.map((lm) => {
    const info = getSolarInfo(lm.lat, lm.lng, utcHour)
    let score = 0
    if (kind === 'SUNSET') {
      const afternoon = info.localHour >= 14.2 && info.localHour <= 20.5
      if (info.phase === 'GOLDEN_SUNSET' && afternoon) score = 135 - Math.abs(info.elevation - 4.2) * 6
      else if (info.phase === 'GOLDEN_SUNSET') score = 88 - Math.abs(info.elevation - 4.2) * 5
      else if (info.isSetting && afternoon && info.elevation > -10 && info.elevation < 24) score = 76 - Math.abs(info.elevation - 4) * 2
      else score = -Math.abs(info.elevation - 4)
    } else {
      const morning = info.localHour >= 4.0 && info.localHour <= 10.5
      if (info.phase === 'GOLDEN_DAWN' && morning) score = 135 - Math.abs(info.elevation - 4.2) * 6
      else if (info.phase === 'GOLDEN_DAWN') score = 88 - Math.abs(info.elevation - 4.2) * 5
      else if (!info.isSetting && morning && info.elevation > -10 && info.elevation < 24) score = 76 - Math.abs(info.elevation - 4) * 2
      else score = -Math.abs(info.elevation - 4)
    }
    if (lm.biome === 'coast' || lm.biome === 'island' || lm.biome === 'mountain') score += 8
    return { landmark: lm, solar: info, score }
  })
  scored.sort((a, b) => b.score - a.score)
  return scored
}

/**
 * Check whether a Geo Time Capsule is currently unlocked under the active Solar Dial UTC hour!
 * Users can literally scrub the Solar Dial to Sunset or Night to unlock solar-gated capsules in real time!
 */
export function evaluateCapsuleUnlock(capsule, utcHour = getCurrentUtcHour()) {
  const rule = (capsule?.unlockRule || 'ANYTIME').toUpperCase()
  const solar = getSolarInfo(capsule.lat, capsule.lng, utcHour)

  if (rule === 'ANYTIME') {
    return { unlocked: true, rule, solar, hint: '随时可启' }
  }

  if (rule === 'SUNSET') {
    const unlocked = solar.phase === 'GOLDEN_SUNSET' || (solar.isSetting && solar.elevation >= -8 && solar.elevation <= 16)
    // Approximate UTC hour when local solar time is ~17:45
    const targetUtc = normalizeUtcHour(17.75 - capsule.lng / 15)
    return {
      unlocked,
      rule,
      solar,
      targetUtc,
      hint: unlocked
        ? '日落时刻已至 · 封缄已解锁'
        : `仅在当地日落时开启 · 拨动太阳表冠至约 ${formatUtcHour(targetUtc)} UTC`
    }
  }

  if (rule === 'NIGHT') {
    const unlocked = solar.phase === 'NIGHT' || solar.elevation < -6
    const targetUtc = normalizeUtcHour(23.0 - capsule.lng / 15)
    return {
      unlocked,
      rule,
      solar,
      targetUtc,
      hint: unlocked
        ? '星夜已降临 · 封缄已解锁'
        : `仅在当地深夜开启 · 拨动太阳表冠至约 ${formatUtcHour(targetUtc)} UTC`
    }
  }

  return { unlocked: true, rule: 'ANYTIME', solar, hint: '随时可启' }
}

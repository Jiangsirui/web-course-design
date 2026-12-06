import { BIOME_FALLBACKS, LANDMARKS, classifyOceanOrRegion } from '../data/landmarks'
import { api } from '../api/client'

const CACHE_KEY = 'wandersphere_geo_cache_v1'
const memoryCache = new Map()

try {
  const saved = localStorage.getItem(CACHE_KEY)
  if (saved) {
    const parsed = JSON.parse(saved)
    for (const [k, v] of Object.entries(parsed)) {
      memoryCache.set(k, v)
    }
  }
} catch {
  // Ignore localStorage parse error
}

function persistCache() {
  try {
    const obj = {}
    // Keep up to 80 recent entries
    const entries = Array.from(memoryCache.entries()).slice(-80)
    for (const [k, v] of entries) {
      obj[k] = v
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(obj))
  } catch {
    // Ignore quota errors
  }
}

export function gridKey(lat, lng) {
  const gLat = (Math.round(lat * 20) / 20).toFixed(2)
  const gLng = (Math.round(lng * 20) / 20).toFixed(2)
  return `${gLat},${gLng}`
}

export function haversineKm(lat1, lng1, lat2, lng2) {
  const toRad = (d) => (d * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLng = toRad(lng2 - lng1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)))
}

/**
 * Nearest Neighbor + 2-Opt route optimizer on sphere
 */
export function optimizeRouteStops(stops) {
  if (!stops || stops.length <= 2) {
    return annotateSegments(stops || [])
  }
  const remaining = [...stops]
  const ordered = [remaining.shift()]
  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1]
    let bestIdx = 0
    let bestDist = Infinity
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineKm(last.lat, last.lng, remaining[i].lat, remaining[i].lng)
      if (d < bestDist) {
        bestDist = d
        bestIdx = i
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0])
  }

  // Lightweight 2-opt pass
  let improved = true
  let guard = 0
  while (improved && guard < 24) {
    improved = false
    guard++
    for (let i = 1; i < ordered.length - 2; i++) {
      for (let j = i + 1; j < ordered.length - 1; j++) {
        const dBefore =
          haversineKm(ordered[i - 1].lat, ordered[i - 1].lng, ordered[i].lat, ordered[i].lng) +
          haversineKm(ordered[j].lat, ordered[j].lng, ordered[j + 1].lat, ordered[j + 1].lng)
        const dAfter =
          haversineKm(ordered[i - 1].lat, ordered[i - 1].lng, ordered[j].lat, ordered[j].lng) +
          haversineKm(ordered[i].lat, ordered[i].lng, ordered[j + 1].lat, ordered[j + 1].lng)
        if (dAfter + 1e-3 < dBefore) {
          const reversed = ordered.slice(i, j + 1).reverse()
          ordered.splice(i, j - i + 1, ...reversed)
          improved = true
        }
      }
    }
  }

  return annotateSegments(ordered)
}

function annotateSegments(stops) {
  let totalKm = 0
  const result = stops.map((s, idx) => {
    let segmentKm = 0
    if (idx > 0) {
      segmentKm = Math.round(haversineKm(stops[idx - 1].lat, stops[idx - 1].lng, s.lat, s.lng))
      totalKm += segmentKm
    }
    return {
      ...s,
      segmentKm
    }
  })
  return {
    stops: result,
    totalKm
  }
}

function mapWmoWeather(code) {
  if (code === 0) return { text: '晴朗柔光', icon: 'sun' }
  if (code <= 2) return { text: '晴间多云', icon: 'partly' }
  if (code === 3) return { text: '柔和薄阴', icon: 'cloud' }
  if (code === 45 || code === 48) return { text: '轻雾弥漫', icon: 'mist' }
  if (code >= 51 && code <= 67) return { text: '微风细雨', icon: 'rain' }
  if (code >= 71 && code <= 77) return { text: '静谧飘雪', icon: 'snow' }
  if (code >= 80 && code <= 82) return { text: '阵雨清风', icon: 'rain' }
  if (code >= 95) return { text: '海风雷阵雨', icon: 'rain' }
  return { text: '微风舒适', icon: 'partly' }
}

function estimateClimateByLat(lat) {
  const absLat = Math.abs(lat)
  const months = ['1月', '2月', '3月', '4月', '5月', '6月', '7月', '8月', '9月', '10月', '11月', '12月']
  const isSouth = lat < 0
  const baseMean = Math.max(-14, 28 - absLat * 0.56)
  const amp = Math.min(14, Math.max(3, absLat * 0.25))
  const temp = months.map((_, i) => {
    const phase = ((i + (isSouth ? 6 : 0)) / 12) * Math.PI * 2 - Math.PI * 0.58
    return Math.round(baseMean + amp * Math.sin(phase))
  })
  const rain = months.map((_, i) => {
    const baseRain = absLat < 20 ? 150 : absLat < 45 ? 78 : 48
    return Math.round(baseRain + 32 * Math.sin((i / 12) * Math.PI * 2))
  })
  return { months, temp, rain }
}

function inferBiome({ lat, elevation, name, country }) {
  const text = `${name || ''} ${country || ''}`.toLowerCase()
  if (Math.abs(lat) >= 62 || /arctic|antarct|glacier|冰岛|格陵兰|极地|阿拉斯加/.test(text)) {
    return 'polar'
  }
  if (/desert|sahara|gobi|dune|沙|戈壁|敦煌|迪拜|阿塔卡马/.test(text)) {
    return 'desert'
  }
  if (/island|bay|beach|port|coast|harbor|岛|湾|港|海滩|礁|冲绳|马尔代夫|巴厘/.test(text)) {
    return 'coast'
  }
  if ((elevation != null && elevation > 650) || /mountain|valley|forest|peak|alps|山|林|谷|高原/.test(text)) {
    return 'forest'
  }
  if (Math.abs(lat) >= 15 && Math.abs(lat) <= 32 && elevation > 200 && elevation < 900) {
    return 'desert'
  }
  return 'forest'
}

async function fetchWithTimeout(url, options = {}, timeoutMs = 3500) {
  const controller = new AbortController()
  const timer = setTimeout(() => controller.abort(), timeoutMs)
  try {
    const resp = await fetch(url, { ...options, signal: controller.signal })
    if (!resp.ok) throw new Error(`HTTP ${resp.status}`)
    return await resp.json()
  } finally {
    clearTimeout(timer)
  }
}

export function findNearestLandmark(lat, lng, maxKm = 65) {
  let closest = null
  let minD = Infinity
  for (const lm of LANDMARKS) {
    const d = haversineKm(lat, lng, lm.lat, lm.lng)
    if (d < minD) {
      minD = d
      closest = lm
    }
  }
  return minD <= maxKm ? closest : null
}

/**
 * Resolve any coordinate on Earth:
 * - If matches/near a flagship landmark -> hydrate with live Open-Meteo weather
 * - Else query Nominatim + Open-Meteo concurrently with 3.5s timeout + graceful fallback
 */
export async function resolveCoordinate(lat, lng, explicitLandmark = null) {
  const landmark = explicitLandmark || findNearestLandmark(lat, lng, 55)
  const targetLat = landmark ? landmark.lat : Number(lat.toFixed(4))
  const targetLng = landmark ? landmark.lng : Number(lng.toFixed(4))
  const key = landmark ? `lm:${landmark.id}` : `grid:${gridKey(targetLat, targetLng)}`

  // 1. Prefer Spring Boot 3 backend (/api/explore/resolve -> 5km Redis grid cache + real placeId for SSE/Postcards!)
  try {
    const serverPlace = await api.resolveCoordinate({
      lat: targetLat,
      lng: targetLng,
      landmarkCode: landmark?.id || null
    })
    if (serverPlace && serverPlace.placeId) {
      const merged = {
        ...(landmark || {}),
        ...serverPlace,
        id: serverPlace.landmarkCode || landmark?.id || serverPlace.id,
        placeId: serverPlace.placeId,
        liveTemp: serverPlace.liveTemp ?? serverPlace.weather?.temp ?? 18,
        weatherText: serverPlace.weatherText ?? serverPlace.weather?.text ?? '晴间微云',
        windSpeed: serverPlace.windSpeed ?? serverPlace.weather?.windSpeed ?? 9,
        localTime: serverPlace.localTime ?? serverPlace.weather?.localTime ?? '--:--',
        _fetchedAt: Date.now()
      }
      memoryCache.set(key, merged)
      persistCache()
      return merged
    }
  } catch {
    // Graceful fallback to direct client-side geo resolution if backend is temporarily offline
  }

  const cached = memoryCache.get(key)
  const now = Date.now()
  if (cached && now - cached._fetchedAt < 25 * 60 * 1000) {
    return cached
  }

  // Run weather (+ nominatim if not flagship)
  const meteoUrl = `https://api.open-meteo.com/v1/forecast?latitude=${targetLat}&longitude=${targetLng}&current=temperature_2m,weather_code,wind_speed_10m&timezone=auto`
  const nomUrl = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${targetLat}&lon=${targetLng}&accept-language=zh-CN,en&zoom=10`

  const [meteoRes, nomRes] = await Promise.allSettled([
    fetchWithTimeout(meteoUrl, {}, 3500),
    landmark ? Promise.resolve(null) : fetchWithTimeout(nomUrl, {}, 3500)
  ])

  let liveTemp = null
  let weatherText = '微风晴朗'
  let weatherIcon = 'partly'
  let windSpeed = null
  let elevation = landmark ? landmark.elevation : null
  let localTime = '--:--'

  if (meteoRes.status === 'fulfilled' && meteoRes.value) {
    const data = meteoRes.value
    if (typeof data.elevation === 'number') {
      elevation = Math.round(data.elevation)
    }
    if (data.current) {
      if (typeof data.current.temperature_2m === 'number') {
        liveTemp = Math.round(data.current.temperature_2m)
      }
      if (typeof data.current.wind_speed_10m === 'number') {
        windSpeed = Math.round(data.current.wind_speed_10m)
      }
      const mapped = mapWmoWeather(data.current.weather_code ?? 1)
      weatherText = mapped.text
      weatherIcon = mapped.icon
    }
    if (data.timezone) {
      try {
        localTime = new Intl.DateTimeFormat('zh-CN', {
          timeZone: data.timezone,
          hour: '2-digit',
          minute: '2-digit',
          hour12: false
        }).format(new Date())
      } catch {
        localTime = '--:--'
      }
    }
  }

  if (localTime === '--:--') {
    // Approximate solar local time from longitude
    const utcMinutes = new Date().getUTCHours() * 60 + new Date().getUTCMinutes()
    const offsetMin = Math.round((targetLng / 15) * 60)
    const total = ((utcMinutes + offsetMin) % 1440 + 1440) % 1440
    const hh = String(Math.floor(total / 60)).padStart(2, '0')
    const mm = String(total % 60).padStart(2, '0')
    localTime = `${hh}:${mm}`
  }

  if (landmark) {
    const fallbackTemp = landmark.climate.temp[new Date().getMonth()] ?? 18
    const result = {
      ...landmark,
      isFlagship: true,
      liveTemp: liveTemp ?? fallbackTemp,
      weatherText,
      weatherIcon,
      windSpeed: windSpeed ?? 9,
      elevation: elevation ?? landmark.elevation,
      localTime,
      _fetchedAt: now
    }
    memoryCache.set(key, result)
    persistCache()
    return result
  }

  // Arbitrary coordinate resolution
  let placeName = ''
  let countryLabel = ''
  let isOceanOrEmpty = false

  if (nomRes.status === 'fulfilled' && nomRes.value && !nomRes.value.error) {
    const addr = nomRes.value.address || {}
    placeName =
      addr.city ||
      addr.town ||
      addr.county ||
      addr.village ||
      addr.state ||
      addr.region ||
      (nomRes.value.name || '')
    countryLabel = [addr.country, addr.state].filter(Boolean).slice(0, 2).join(' · ')
    if (!placeName && nomRes.value.display_name) {
      placeName = nomRes.value.display_name.split(',')[0].trim()
    }
  }

  let biome = 'forest'
  let continent = '全球探索'

  if (!placeName) {
    isOceanOrEmpty = true
    const oceanInfo = classifyOceanOrRegion(targetLat, targetLng)
    placeName = oceanInfo.name
    countryLabel = oceanInfo.country
    continent = oceanInfo.continent
    biome = oceanInfo.biome
  } else {
    biome = inferBiome({ lat: targetLat, elevation: elevation ?? 120, name: placeName, country: countryLabel })
  }

  const fb = BIOME_FALLBACKS[biome] || BIOME_FALLBACKS.forest
  const climate = estimateClimateByLat(targetLat)
  const estTemp = climate.temp[new Date().getMonth()] ?? 16
  const dynamicId = `coord_${targetLat.toFixed(2)}_${targetLng.toFixed(2)}`

  const resolved = {
    id: dynamicId,
    name: placeName,
    enName: `${Math.abs(targetLat).toFixed(2)}°${targetLat >= 0 ? 'N' : 'S'}, ${Math.abs(targetLng).toFixed(2)}°${targetLng >= 0 ? 'E' : 'W'}`,
    country: countryLabel || '未知秘境区域',
    continent,
    lat: targetLat,
    lng: targetLng,
    elevation: isOceanOrEmpty && biome === 'ocean' ? 0 : elevation ?? 180,
    rarity: isOceanOrEmpty ? 'SR' : 'R',
    isFlagship: false,
    biome,
    audioType: fb.audioType,
    bestMonths: Math.abs(targetLat) > 45 ? '6月—9月' : '4月—6月 · 9月—10月',
    tags: fb.tags,
    tagline: fb.biomeTitle,
    defaultNote: `漫游抵达 ${placeName}（${targetLat.toFixed(2)}°, ${targetLng.toFixed(2)}°），${fb.label}。`,
    climate,
    lore: {
      geology: fb.geology,
      architecture: fb.architecture,
      travelNote: fb.travelNote
    },
    artworks: {
      diorama: fb.artwork,
      watercolor: fb.artwork,
      film: fb.artwork
    },
    liveTemp: liveTemp ?? estTemp,
    weatherText,
    weatherIcon,
    windSpeed: windSpeed ?? 12,
    localTime,
    _fetchedAt: now
  }

  memoryCache.set(key, resolved)
  persistCache()
  return resolved
}

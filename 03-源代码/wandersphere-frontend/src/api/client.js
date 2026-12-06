/**
 * WanderSphere 统一后端 REST & SSE 客户端封装
 * - 自动携带 JWT Bearer Token
 * - 统一解包 { code, message, data }
 * - 支持 SSE (EventSource & Fetch ReadableStream) 实时流式风物解读与追问
 */
const TOKEN_KEY = 'wandersphere_jwt_token_v1'

export function getStoredToken() {
  try {
    return localStorage.getItem(TOKEN_KEY) || ''
  } catch {
    return ''
  }
}

export function setStoredToken(token) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token)
    else localStorage.removeItem(TOKEN_KEY)
  } catch {
    // ignore storage quota errors
  }
}

export async function apiRequest(path, options = {}) {
  const token = getStoredToken()
  const headers = {
    'Content-Type': 'application/json',
    ...(options.headers || {})
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`
  }

  const resp = await fetch(path, {
    ...options,
    headers
  })

  let payload = null
  try {
    payload = await resp.json()
  } catch {
    payload = null
  }

  if (!resp.ok || (payload && payload.code !== 0)) {
    const err = new Error(payload?.message || `请求失败 (${resp.status})`)
    err.code = payload?.code ?? resp.status
    err.status = resp.status
    throw err
  }
  return payload?.data
}

/**
 * 通用 SSE 流式读取器（支持 GET 与带 Authorization Header 的 POST SSE）
 */
export async function readSseStream(url, { method = 'GET', body = null, signal, onChunk, onDone, onError } = {}) {
  const token = getStoredToken()
  const headers = {
    Accept: 'text/event-stream'
  }
  if (body) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`

  try {
    const resp = await fetch(url, {
      method,
      headers,
      body: body ? JSON.stringify(body) : undefined,
      signal
    })

    if (!resp.ok) {
      let msg = `流式请求失败 (${resp.status})`
      try {
        const j = await resp.json()
        if (j?.message) msg = j.message
      } catch {
        // ignore
      }
      throw new Error(msg)
    }

    const reader = resp.body.getReader()
    const decoder = new TextDecoder('utf-8')
    let buffer = ''
    let eventName = 'message'

    while (true) {
      const { value, done } = await reader.read()
      if (done) break
      buffer += decoder.decode(value, { stream: true })
      const lines = buffer.split(/\r?\n/)
      buffer = lines.pop() || ''

      for (const rawLine of lines) {
        const line = rawLine.trim()
        if (!line) {
          eventName = 'message'
          continue
        }
        if (line.startsWith('event:')) {
          eventName = line.slice(6).trim()
          continue
        }
        if (line.startsWith('data:')) {
          const rawData = line.slice(5).trim()
          if (!rawData) continue
          let parsed = rawData
          try {
            parsed = JSON.parse(rawData)
          } catch {
            // plain text chunk
          }
          if (eventName === 'done') {
            onDone?.(parsed)
          } else {
            onChunk?.(parsed)
          }
        }
      }
    }
  } catch (err) {
    if (err?.name !== 'AbortError') {
      onError?.(err)
    }
  }
}

export const api = {
  // Auth
  register: (body) => apiRequest('/api/auth/register', { method: 'POST', body: JSON.stringify(body) }),
  login: (body) => apiRequest('/api/auth/login', { method: 'POST', body: JSON.stringify(body) }),
  me: () => apiRequest('/api/auth/me'),

  // Explore
  resolveCoordinate: (body) => apiRequest('/api/explore/resolve', { method: 'POST', body: JSON.stringify(body) }),
  listLandmarks: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString()
    return apiRequest(`/api/explore/landmarks${qs ? '?' + qs : ''}`)
  },
  randomLandmark: (excludeId) => apiRequest(`/api/explore/random${excludeId ? `?excludeId=${excludeId}` : ''}`),
  resolveAntipode: (lat, lng, originCode = '') => {
    const qs = new URLSearchParams({ lat: String(lat), lng: String(lng), ...(originCode ? { originCode } : {}) }).toString()
    return apiRequest(`/api/explore/antipode?${qs}`)
  },
  moodTeleport: (q = '', utcHour = null) => {
    const qs = new URLSearchParams({ q, ...(utcHour != null ? { utcHour: String(utcHour) } : {}) }).toString()
    return apiRequest(`/api/explore/mood?${qs}`)
  },
  escapeRadar: ({ originLat = 31.2304, originLng = 121.4737, originName = '上海', utcHour = null } = {}) => {
    const qs = new URLSearchParams({
      originLat: String(originLat),
      originLng: String(originLng),
      originName,
      ...(utcHour != null ? { utcHour: String(utcHour) } : {})
    }).toString()
    return apiRequest(`/api/explore/escape-radar?${qs}`)
  },

  // Geo Time Capsules
  listCapsules: () => apiRequest('/api/capsules'),
  buryCapsule: (body) => apiRequest('/api/capsules', { method: 'POST', body: JSON.stringify(body) }),
  resonateCapsule: (id) => apiRequest(`/api/capsules/${id}/resonate`, { method: 'POST' }),

  // Footprints
  listFootprints: () => apiRequest('/api/footprints'),
  upsertFootprint: (body) => apiRequest('/api/footprints', { method: 'POST', body: JSON.stringify(body) }),
  syncFootprints: (items) => apiRequest('/api/footprints/sync', { method: 'POST', body: JSON.stringify({ items }) }),
  deleteFootprint: (placeId) => apiRequest(`/api/footprints/${encodeURIComponent(placeId)}`, { method: 'DELETE' }),
  footprintStats: () => apiRequest('/api/footprints/stats'),

  // Routes
  listMyRoutes: () => apiRequest('/api/routes'),
  listOfficialRoutes: () => apiRequest('/api/routes/official'),
  createRoute: (body) => apiRequest('/api/routes', { method: 'POST', body: JSON.stringify(body) }),
  updateRoute: (id, body) => apiRequest(`/api/routes/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteRoute: (id) => apiRequest(`/api/routes/${id}`, { method: 'DELETE' }),
  optimizeRoute: (stops) => apiRequest('/api/routes/optimize', { method: 'POST', body: JSON.stringify({ stops }) }),

  // Postcards & Gallery
  createPostcard: (body) => apiRequest('/api/postcards', { method: 'POST', body: JSON.stringify(body) }),
  listMyPostcards: () => apiRequest('/api/postcards/mine'),
  listGallery: (params = {}) => {
    const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '')).toString()
    return apiRequest(`/api/postcards/gallery${qs ? '?' + qs : ''}`)
  },
  likePostcard: (id) => apiRequest(`/api/postcards/${id}/like`, { method: 'POST' }),

  // Admin
  listPendingPostcards: () => apiRequest('/api/admin/postcards/pending'),
  auditPostcard: (id, body) => apiRequest(`/api/admin/postcards/${id}/audit`, { method: 'PATCH', body: JSON.stringify(body) }),
  saveOfficialRoute: (body) => apiRequest('/api/admin/routes/official', { method: 'POST', body: JSON.stringify(body) }),
  adminOverview: () => apiRequest('/api/admin/stats/overview')
}

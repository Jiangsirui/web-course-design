import { computed, reactive, ref } from 'vue'
import { api, getStoredToken, setStoredToken } from '../api/client'

/**
 * 全局响应式业务状态中心（Auth / Footprints / Routes / Toast）
 * - 未登录游客数据落盘 localStorage，零门槛即开即用
 * - 登录后自动调用 /api/footprints/sync 合并云端并同步个人航线
 */
const GUEST_STORAGE_KEY = 'wandersphere_user_state_v1'

export const authState = reactive({
  token: getStoredToken(),
  user: null,
  ready: false
})

export const isLoggedIn = computed(() => Boolean(authState.token && authState.user))
export const isAdmin = computed(() => authState.user?.role === 'ADMIN')

// Lightweight global editorial toast notification
export const toastState = ref({ visible: false, text: '', type: 'info' })
let toastTimer = null
export function showToast(text, type = 'info', duration = 2600) {
  toastState.value = { visible: true, text, type }
  if (toastTimer) clearTimeout(toastTimer)
  toastTimer = setTimeout(() => {
    toastState.value = { visible: false, text: '', type: 'info' }
  }, duration)
}

export function loadGuestSnapshot() {
  try {
    const raw = localStorage.getItem(GUEST_STORAGE_KEY)
    if (!raw) return null
    return JSON.parse(raw)
  } catch {
    return null
  }
}

export function saveGuestSnapshot(payload) {
  try {
    localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(payload))
  } catch {
    // ignore quota errors
  }
}

export async function restoreSession() {
  if (!authState.token) {
    authState.ready = true
    return null
  }
  try {
    const user = await api.me()
    authState.user = user
    authState.ready = true
    return user
  } catch {
    setStoredToken('')
    authState.token = ''
    authState.user = null
    authState.ready = true
    return null
  }
}

export async function performLogin(username, password, guestFootprints = []) {
  const data = await api.login({ username, password })
  authState.token = data.token
  authState.user = data.user
  setStoredToken(data.token)
  if (Array.isArray(guestFootprints) && guestFootprints.length > 0) {
    try {
      await api.syncFootprints(guestFootprints)
    } catch {
      // non-fatal
    }
  }
  return data.user
}

export async function performRegister(username, password, nickname, guestFootprints = []) {
  const data = await api.register({ username, password, nickname })
  authState.token = data.token
  authState.user = data.user
  setStoredToken(data.token)
  if (Array.isArray(guestFootprints) && guestFootprints.length > 0) {
    try {
      await api.syncFootprints(guestFootprints)
    } catch {
      // non-fatal
    }
  }
  return data.user
}

export function performLogout() {
  setStoredToken('')
  authState.token = ''
  authState.user = null
}

export function updateRemainingQuota(nextQuota) {
  if (authState.user && typeof nextQuota === 'number') {
    authState.user.remainingAiQuota = nextQuota
  }
}

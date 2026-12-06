import { axiosClient } from './axiosClient'
import { tokenHandoff } from './tokenHandoff'
import { tokenStore } from './tokenStore'
import { toApiError } from './ApiError'

const LOCK = 'rmms-refresh'
const EARLY_MS = 10_000
let running = null

function claims(token) {
  try {
    return JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
  } catch {
    return {}
  }
}

const sameUser = (a, b) => !!a && !!b && !!claims(a).sub && claims(a).sub === claims(b).sub
const isExpired = (token) => !!claims(token).exp && claims(token).exp * 1000 - EARLY_MS < Date.now()

// Mỗi refresh token chỉ dùng được một lần; dùng lại thì backend thu hồi cả phiên.
// Vì vậy các tab xếp hàng, tab vào sau dùng luôn token mà tab trước vừa lấy.
const exclusive = (fn) => (navigator.locks ? navigator.locks.request(LOCK, fn) : fn())

async function refresh(failed) {
  if (tokenStore.get() !== failed) return !!tokenStore.get()
  const newer = [await tokenHandoff.get(), tokenStore.stored()]
    .filter((p) => p?.access && sameUser(p.access, failed) && claims(p.access).iat > claims(failed).iat)
    .sort((a, b) => claims(b.access).iat - claims(a.access).iat)[0]
  if (tokenStore.get() !== failed) return !!tokenStore.get()
  if (newer) {
    tokenStore.setLocal(newer.access, newer.refresh)
    if (!isExpired(newer.access)) return true
  }
  const current = tokenStore.get()
  const refreshToken = tokenStore.getRefresh()
  if (!refreshToken) return false
  try {
    const { data } = await axiosClient.post('/auth/refresh', { refreshToken })
    if (tokenStore.get() !== current) return !!tokenStore.get() // vừa đăng xuất hoặc đăng nhập lại
    await tokenHandoff.put({ access: data.accessToken, refresh: data.refreshToken })
    if (tokenStore.get() !== current) {
      await tokenHandoff.clear()
      return !!tokenStore.get()
    }
    const now = tokenStore.stored().access
    if (now && !sameUser(now, current)) tokenStore.setLocal(data.accessToken, data.refreshToken)
    else tokenStore.set(data.accessToken, data.refreshToken)
    return true
  } catch (raw) {
    const err = toApiError(raw)
    if (err.status === 400 || err.status === 401 || err.status === 403) return false
    throw err // mất mạng, máy chủ lỗi: chưa kết luận là hết phiên
  }
}

/** Lấy access token mới thay cho token vừa bị từ chối. Trả false khi phiên đã hết. */
export function refreshSession(failed) {
  running ??= exclusive(() => refresh(failed)).finally(() => (running = null))
  return running
}

/** Access token còn hạn, dùng khi mở kết nối SignalR. */
export async function freshToken() {
  const token = tokenStore.get()
  if (token && isExpired(token)) await refreshSession(token).catch(() => false)
  return tokenStore.get() || ''
}

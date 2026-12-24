import { axiosClient } from './axiosClient'
import { tokenStore } from './tokenStore'
import { toApiError } from './ApiError'
import { refreshSession } from './refreshSession'

// Chưa có backend: mọi request đi vào mock server chạy trong trình duyệt (src/mocks/server).
// Có backend: đặt VITE_USE_MOCK=false trong .env.local, không phải sửa service hay màn hình nào.
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

let mock = null
export function loadMock() {
  if (!mock) {
    mock = import('@/mocks/server').then((m) => {
      m.startMockServer()
      return m
    })
  }
  return mock
}

let onUnauthorized = () => {}
export const setUnauthorizedHandler = (fn) => (onUnauthorized = fn)

// Hết hạn access token (30 phút): lấy token mới rồi gửi lại đúng một lần
const NO_REFRESH = ['/auth/login', '/auth/refresh']

async function send(config) {
  const token = tokenStore.get()
  try {
    return await axiosClient.request(config)
  } catch (raw) {
    if (raw?.response?.status !== 401 || !token || NO_REFRESH.includes(config.url)) throw raw
    if (!(await refreshSession(token))) throw raw
    return await axiosClient.request(config)
  }
}

async function request(config) {
  try {
    if (USE_MOCK) {
      const server = await loadMock()
      return await server.mockRequest({ ...config, token: tokenStore.get() })
    }
    const res = await send(config)
    return res.status === 204 ? null : res.data
  } catch (raw) {
    const err = toApiError(raw)
    // 401 của chính /auth/logout: đang đăng xuất rồi, gọi lại sẽ thành vòng lặp
    if (err.status === 401 && err.code !== 'INVALID_CREDENTIALS' && config.url !== '/auth/logout') onUnauthorized(err)
    throw err
  }
}

export const api = {
  get: (url, params) => request({ method: 'GET', url, params }),
  post: (url, data, options) => request({ method: 'POST', url, data, ...options }),
  put: (url, data) => request({ method: 'PUT', url, data }),
  patch: (url, data, options) => request({ method: 'PATCH', url, data, ...options }),
  delete: (url, options) => request({ method: 'DELETE', url, ...options }),
  // file tải về (Blob)
  download: (url, params) => request({ method: 'GET', url, params, responseType: 'blob' }),
}

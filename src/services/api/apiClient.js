import { axiosClient } from './axiosClient'
import { tokenStore } from './tokenStore'
import { toApiError } from './ApiError'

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

async function request(config) {
  try {
    if (USE_MOCK) {
      const server = await loadMock()
      return await server.mockRequest({ ...config, token: tokenStore.get() })
    }
    const res = await axiosClient.request(config)
    return res.status === 204 ? null : res.data
  } catch (raw) {
    const err = toApiError(raw)
    if (err.status === 401 && err.code !== 'INVALID_CREDENTIALS') onUnauthorized(err)
    throw err
  }
}

export const api = {
  get: (url, params) => request({ method: 'GET', url, params }),
  post: (url, data) => request({ method: 'POST', url, data }),
  put: (url, data) => request({ method: 'PUT', url, data }),
  patch: (url, data) => request({ method: 'PATCH', url, data }),
  delete: (url) => request({ method: 'DELETE', url }),
  // file tải về (Blob)
  download: (url, params) => request({ method: 'GET', url, params, responseType: 'blob' }),
}

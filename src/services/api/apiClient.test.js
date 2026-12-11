import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Kiểm luồng phiên đăng nhập khi chạy với backend thật (VITE_USE_MOCK=false):
// access token hết hạn → backend trả 401 → FE lấy token mới đúng một lần rồi gửi lại.
const http = { request: vi.fn() }
const refreshSession = vi.fn()
let token = 'token-cu'

vi.mock('./axiosClient', () => ({ axiosClient: http }))
vi.mock('./refreshSession', () => ({ refreshSession: (...a) => refreshSession(...a) }))
vi.mock('./tokenStore', () => ({ tokenStore: { get: () => token } }))

const unauthorized = { response: { status: 401, data: { type: 'UNAUTHORIZED', detail: 'Hết phiên' } } }
const ok = (data) => ({ status: 200, data })

async function loadApi() {
  vi.resetModules()
  vi.stubEnv('VITE_USE_MOCK', 'false')
  return import('./apiClient')
}

beforeEach(() => {
  http.request.mockReset()
  refreshSession.mockReset()
  token = 'token-cu'
})

afterEach(() => vi.unstubAllEnvs())

describe('apiClient với backend thật', () => {
  it('trả về phần data của response', async () => {
    const { api } = await loadApi()
    http.request.mockResolvedValueOnce(ok({ floors: ['F2', 'F3'] }))
    await expect(api.get('/floors')).resolves.toEqual({ floors: ['F2', 'F3'] })
  })

  it('204 No Content trả về null', async () => {
    const { api } = await loadApi()
    http.request.mockResolvedValueOnce({ status: 204, data: '' })
    await expect(api.delete('/plans/current')).resolves.toBeNull()
  })

  it('401 → lấy token mới một lần → gửi lại request và thành công', async () => {
    const { api } = await loadApi()
    http.request.mockRejectedValueOnce(unauthorized).mockResolvedValueOnce(ok({ id: 'YC-1' }))
    refreshSession.mockResolvedValueOnce(true)
    await expect(api.post('/requests', { quantity: '3' })).resolves.toEqual({ id: 'YC-1' })
    expect(refreshSession).toHaveBeenCalledTimes(1)
    expect(refreshSession).toHaveBeenCalledWith('token-cu') // đổi đúng token vừa bị từ chối
    expect(http.request).toHaveBeenCalledTimes(2)
    expect(http.request.mock.calls[1][0]).toMatchObject({ method: 'POST', url: '/requests', data: { quantity: '3' } })
  })

  it('chưa đăng nhập (không có token) mà gặp 401: không thử lấy token mới', async () => {
    const { api } = await loadApi()
    token = null
    http.request.mockRejectedValueOnce(unauthorized)
    await expect(api.get('/robots')).rejects.toMatchObject({ status: 401 })
    expect(refreshSession).not.toHaveBeenCalled()
  })

  it('401 của chính /auth/logout: không gọi "hết phiên" lần nữa (tránh vòng lặp đăng xuất)', async () => {
    const { api, setUnauthorizedHandler } = await loadApi()
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    http.request.mockRejectedValueOnce(unauthorized)
    refreshSession.mockResolvedValueOnce(false)
    await expect(api.post('/auth/logout', {})).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('không lấy được token mới → báo hết phiên (về màn đăng nhập)', async () => {
    const { api, setUnauthorizedHandler } = await loadApi()
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    http.request.mockRejectedValueOnce(unauthorized)
    refreshSession.mockResolvedValueOnce(false)
    await expect(api.get('/robots')).rejects.toMatchObject({ status: 401 })
    expect(onUnauthorized).toHaveBeenCalledTimes(1)
  })

  it('sai mật khẩu ở màn đăng nhập: không thử lấy token mới, không đá ra ngoài', async () => {
    const { api, setUnauthorizedHandler } = await loadApi()
    const onUnauthorized = vi.fn()
    setUnauthorizedHandler(onUnauthorized)
    http.request.mockRejectedValueOnce({ response: { status: 401, data: { type: 'INVALID_CREDENTIALS', detail: 'Sai tên đăng nhập hoặc mật khẩu' } } })
    await expect(api.post('/auth/login', {})).rejects.toMatchObject({ code: 'INVALID_CREDENTIALS' })
    expect(refreshSession).not.toHaveBeenCalled()
    expect(onUnauthorized).not.toHaveBeenCalled()
  })

  it('lỗi khác 401 (ví dụ 409) thì trả lỗi luôn, không thử lại', async () => {
    const { api } = await loadApi()
    http.request.mockRejectedValueOnce({ response: { status: 409, data: { type: 'PLAN_EMPTY', detail: 'Kế hoạch chưa có chuyến nào' } } })
    await expect(api.post('/plans/current/release')).rejects.toMatchObject({ code: 'PLAN_EMPTY' })
    expect(http.request).toHaveBeenCalledTimes(1)
  })
})

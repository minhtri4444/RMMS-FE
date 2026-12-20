// API giả cho test màn hình: thay cho services/api/apiClient, không gọi mạng.
//   fakeApi.on('GET', '/plans/current', fixture)              trả dữ liệu cố định
//   fakeApi.on('POST', '/plans', () => plan)                    hoặc tính theo (params | body)
//   fakeApi.on('POST', '/plans/current/release', fail('PLAN_STALE', 'Kế hoạch đã cũ'))
// Request chưa khai báo → lỗi "chưa giả", để test lộ ra màn hình đang gọi API nào ngoài dự kiến.
// fakeApi.calls ghi lại mọi request theo thứ tự: { method, url, body }.
const routes = new Map()

export const fakeApi = {
  calls: [],
  on(method, url, response) {
    routes.set(`${method} ${url}`, response)
    return fakeApi
  },
  reset() {
    routes.clear()
    fakeApi.calls = []
  },
  called(method, url) {
    return fakeApi.calls.filter((c) => c.method === method && c.url === url)
  },
}

// Lỗi giống ApiError của apiClient thật (message = câu hiển thị, code = mã backend, extra = thân lỗi đầy đủ)
export function fail(code, message, status = 409, extra = null) {
  return () => {
    const err = new Error(message)
    Object.assign(err, { code, status, extra })
    throw err
  }
}

async function request(method, url, body) {
  fakeApi.calls.push({ method, url, body })
  const key = `${method} ${url}`
  if (!routes.has(key)) throw new Error(`Chưa giả API ${key}`)
  const response = routes.get(key)
  const data = typeof response === 'function' ? await response(body) : response
  // giống apiClient: mỗi lần trả một bản sao, màn hình sửa dữ liệu cũng không làm hỏng fixture
  return data === undefined ? null : structuredClone(data)
}

const withQuery = (url, params) => {
  if (!params) return url
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null)).toString()
  return q ? `${url}?${q}` : url
}

export const apiClientMock = {
  USE_MOCK: false,
  loadMock: () => Promise.reject(new Error('Test không dùng mock server')),
  setUnauthorizedHandler: () => {},
  api: {
    get: (url, params) => request('GET', withQuery(url, params)),
    post: (url, data) => request('POST', url, data),
    put: (url, data) => request('PUT', url, data),
    patch: (url, data) => request('PATCH', url, data),
    delete: (url) => request('DELETE', url),
    download: (url) => request('GET', url),
  },
}

import { ApiError } from './errors'

// Bảng route của mock server. Mỗi route: [method, '/path/:param', handler(ctx), { public, roles }]
const routes = []

export function route(method, path, handler, options = {}) {
  const keys = []
  const pattern = new RegExp(
    '^' + path.replace(/:[a-zA-Z]+/g, (m) => (keys.push(m.slice(1)), '([^/]+)')) + '/?$',
  )
  routes.push({ method, pattern, keys, handler, options })
}

export function match(method, url) {
  const path = url.split('?')[0]
  for (const r of routes) {
    if (r.method !== method) continue
    const m = paramsOf(r, path)
    if (m) return { route: r, params: m }
  }
  throw new ApiError(404, 'ROUTE_NOT_FOUND', `Mock chưa có ${method} ${path}`)
}

function paramsOf(r, path) {
  const m = r.pattern.exec(path)
  if (!m) return null
  return Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]))
}

import { S } from './simulation'
import { ApiError } from './errors'

// Token giả: mock.<username mã hoá>. Backend thật sẽ trả JWT.
export const ROLE_API = { op: 'OPERATOR', sup: 'SUPERVISOR', admin: 'ADMIN' }
export const ROLE_SIM = { OPERATOR: 'op', SUPERVISOR: 'sup', ADMIN: 'admin' }

export const tokenFor = (u) => 'mock.' + encodeURIComponent(u.u)

export function userFromToken(token) {
  if (!token || !token.startsWith('mock.')) return null
  const name = decodeURIComponent(token.slice(5)).toLowerCase()
  return S.users.find((u) => u.u.toLowerCase() === name) || null
}

const OPEN_WHEN_MUST_CHANGE = ['/auth/change-password', '/auth/me', '/auth/logout']

// Gắn người gọi vào phiên mô phỏng trước mỗi request (engine dùng S.user để ghi nhật ký và lọc theo tầng)
export function authenticate(routeDef, path, token) {
  if (routeDef.options.public) return null
  const u = userFromToken(token)
  if (!u) throw new ApiError(401, 'UNAUTHENTICATED', 'Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.')
  if (!u.active) throw new ApiError(403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khoá. Liên hệ Administrator.')
  if (u.mustChange && !OPEN_WHEN_MUST_CHANGE.includes(path))
    throw new ApiError(403, 'PASSWORD_CHANGE_REQUIRED', 'Cần đổi mật khẩu trước khi dùng hệ thống.')
  const roles = routeDef.options.roles
  if (roles && !roles.includes(ROLE_API[u.role]))
    throw new ApiError(403, 'FORBIDDEN', `${ROLE_API[u.role]} không có quyền thực hiện thao tác này (BR-30).`)
  S.user = u
  S.role = u.role
  if (u.role === 'op' && u.floor && S.floor !== u.floor) S.floor = u.floor // Operator chỉ làm việc trên tầng của mình
  return u
}

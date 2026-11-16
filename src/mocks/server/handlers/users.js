import * as sim from '../simulation'
import { route } from '../router'
import { bad, notFound, conflict } from '../errors'
import { ROLE_API, ROLE_SIM } from '../session'
import { userDto, resetRequestDto } from '../dto'
import { invalidate } from '../realtime'

const { S } = sim
const ADMIN = { roles: ['ADMIN'] }
const get = (id) => {
  const u = S.users.find((x) => x.u === id)
  if (!u) throw notFound('Tài khoản không còn tồn tại')
  return u
}
const validFloor = (code) => S.floors.some((f) => f.code === code)

route('GET', '/users', ({ user, query }) => {
  const role = query.role ? ROLE_SIM[query.role] : null
  return {
    items: S.users.filter((u) => !role || u.role === role).map((u) => userDto(u, user)),
    counts: Object.keys(ROLE_API).map((k) => {
      const list = S.users.filter((u) => u.role === k)
      return { role: ROLE_API[k], active: list.filter((u) => u.active).length, total: list.length, locked: list.filter((u) => !u.active).length }
    }),
    total: S.users.length,
    permissions: Object.keys(ROLE_API).map((k) => ({ role: ROLE_API[k], items: sim.PERM[k] })),
  }
}, ADMIN)

route('POST', '/users', ({ body }) => {
  const name = String(body.fullName || '').trim()
  const username = String(body.username || '').trim()
  const role = ROLE_SIM[body.role]
  if (!name) throw bad('VALIDATION', 'Nhập họ tên')
  if (!role || role === 'admin') throw bad('ADMIN_FIXED', 'Hệ thống chỉ có một tài khoản Administrator cố định')
  if (!/^[a-z0-9._-]{3,32}$/i.test(username)) throw bad('VALIDATION', 'Tên đăng nhập gồm 3 đến 32 ký tự: chữ, số, dấu chấm, gạch dưới hoặc gạch ngang')
  if (S.users.some((x) => x.u.toLowerCase() === username.toLowerCase())) throw conflict('USERNAME_TAKEN', 'Tên đăng nhập đã tồn tại')
  if (role === 'op' && !validFloor(body.floor)) throw bad('VALIDATION', 'Chọn tầng phụ trách cho Operator')
  const tempPassword = sim.tempPw()
  const u = { u: username, pw: tempPassword, mustChange: true, pwWhy: 'new', name, role, ...(role === 'op' ? { floor: body.floor } : {}), active: true, last: 'Chưa đăng nhập' }
  S.users.push(u)
  sim.log('Thêm người dùng', `${username} · ${sim.ROLE[role]}${role === 'op' ? ' · ' + body.floor : ''} · cấp mật khẩu tạm`)
  invalidate('users')
  return { user: userDto(u), tempPassword }
}, ADMIN)

route('PUT', '/users/:id', ({ params, body, user }) => {
  const u = get(params.id)
  const name = String(body.fullName || '').trim()
  const role = ROLE_SIM[body.role]
  if (!name) throw bad('VALIDATION', 'Nhập họ tên')
  if (!role) throw bad('VALIDATION', 'Vai trò không hợp lệ')
  if (role === 'admin' && u.role !== 'admin') throw bad('ADMIN_FIXED', 'Hệ thống chỉ có một tài khoản Administrator cố định')
  if (role !== u.role) {
    if (user.u === u.u) throw bad('SELF_ROLE', 'Không tự đổi vai trò của tài khoản đang đăng nhập')
    if (sim.isLastAdmin(u)) throw bad('ADMIN_FIXED', 'Không đổi vai trò của tài khoản Administrator cố định')
  }
  if (role === 'op' && !validFloor(body.floor)) throw bad('VALIDATION', 'Chọn tầng phụ trách cho Operator')
  const changes = []
  if (name !== u.name) changes.push(`tên "${u.name}" → "${name}"`)
  if (role !== u.role) changes.push(`vai trò ${sim.ROLE[u.role]} → ${sim.ROLE[role]}`)
  if (role === 'op' && body.floor !== u.floor) changes.push(`tầng ${u.floor || '—'} → ${body.floor}`)
  if (changes.length) {
    u.name = name
    u.role = role
    if (role === 'op') u.floor = body.floor
    else delete u.floor
    sim.log('Sửa người dùng', `${u.u} · ${changes.join(', ')}`)
    invalidate('users')
  }
  return { user: userDto(u, user), changed: changes.length > 0 }
}, ADMIN)

route('PATCH', '/users/:id/status', ({ params, body, user }) => {
  const u = get(params.id)
  if (user.u === u.u) throw bad('SELF_LOCK', 'Không thể khoá tài khoản đang đăng nhập')
  if (u.active && sim.isLastAdmin(u)) throw bad('ADMIN_FIXED', 'Không khoá được tài khoản Administrator cố định')
  u.active = !!body.active
  sim.log(u.active ? 'Mở khoá' : 'Khoá tài khoản', u.u)
  invalidate('users')
  return { user: userDto(u, user) }
}, ADMIN)

route('DELETE', '/users/:id', ({ params, user }) => {
  const u = get(params.id)
  if (user.u === u.u || sim.isLastAdmin(u)) throw bad('ADMIN_FIXED', 'Không thể xoá tài khoản này')
  S.users = S.users.filter((x) => x !== u)
  S.pwReqs = S.pwReqs.filter((r) => r.u !== u.u)
  sim.log('Xoá người dùng', `${u.u} · ${sim.ROLE[u.role]}`)
  invalidate('users')
  return { ok: true }
}, ADMIN)

route('POST', '/users/:id/reset-password', ({ params, user }) => {
  const u = get(params.id)
  if (user.u === u.u) throw bad('USE_CHANGE_PASSWORD', 'Dùng “Đổi mật khẩu” cho tài khoản của bạn')
  const tempPassword = sim.tempPw()
  u.pw = tempPassword
  u.mustChange = true
  u.pwWhy = 'reset'
  const open = S.pwReqs.filter((r) => r.u === u.u && r.status === 'open')
  open.forEach((r) => {
    r.status = 'done'
    r.by = user.name
    r.doneT = S.simT
  })
  sim.log('Đặt lại mật khẩu', `${u.u} · cấp mật khẩu tạm${open.length ? ' · theo yêu cầu ' + open.map((r) => r.id).join(', ') : ''}`)
  invalidate('users')
  return { user: userDto(u, user), tempPassword }
}, ADMIN)

route('GET', '/password-reset-requests', () => ({ items: sim.openReqs().map(resetRequestDto) }), ADMIN)

route('POST', '/password-reset-requests/:id/reject', ({ params, user }) => {
  const r = S.pwReqs.find((x) => x.id === params.id && x.status === 'open')
  if (!r) throw notFound('Yêu cầu không còn mở')
  r.status = 'rejected'
  r.by = user.name
  r.doneT = S.simT
  sim.log('Từ chối yêu cầu đặt lại mật khẩu', r.u)
  invalidate('users')
  return { ok: true }
}, ADMIN)

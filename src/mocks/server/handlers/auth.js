import * as sim from '../simulation'
import { route } from '../router'
import { ApiError, bad } from '../errors'
import { ROLE_API, tokenFor } from '../session'
import { userDto } from '../dto'
import { invalidate } from '../realtime'

const { S } = sim
const find = (name) => S.users.find((u) => u.u.toLowerCase() === String(name || '').trim().toLowerCase())

const session = (u) => ({
  accessToken: tokenFor(u),
  refreshToken: 'refresh.' + tokenFor(u),
  mustChangePassword: !!u.mustChange,
  user: userDto(u, u),
})

// Sau khi đã qua bước mật khẩu: ghi nhận đăng nhập như signIn() của prototype
function enter(u) {
  S.user = u
  S.role = u.role
  if (u.role === 'op' && u.floor) {
    S.floor = u.floor
    if (S.plan && S.plan.floor && S.plan.floor !== u.floor) S.plan = null
  }
  if (u.role !== 'op' && S.freezeAuto) {
    S.freezeAuto = false
    S.freeze = false
  }
  u.last = sim.hhmm(S.simT) + ' hôm nay'
  sim.log('Đăng nhập', u.u)
}

route('POST', '/auth/login', ({ body }) => {
  const u = find(body.username)
  if (!u || u.pw !== body.password) throw new ApiError(401, 'INVALID_CREDENTIALS', 'Sai tên đăng nhập hoặc mật khẩu')
  if (!u.active) throw new ApiError(403, 'ACCOUNT_LOCKED', 'Tài khoản đã bị khoá. Liên hệ Administrator.')
  if (!u.mustChange) {
    // nhớ lại mật khẩu và đăng nhập được: yêu cầu đặt lại đang mở tự huỷ
    S.pwReqs.filter((r) => r.u === u.u && r.status === 'open').forEach((r) => {
      r.status = 'cancelled'
      r.doneT = S.simT
      sim.log('Huỷ yêu cầu đặt lại mật khẩu', `${u.u} · người dùng đã tự đăng nhập`, 'Hệ thống')
    })
    enter(u)
    invalidate('users')
  }
  return { ...session(u), firstLoginReason: u.mustChange ? (u.pwWhy === 'reset' ? 'RESET' : 'NEW') : null }
}, { public: true })

route('POST', '/auth/change-password', ({ body, user }) => {
  if (body.currentPassword !== user.pw) throw bad('WRONG_CURRENT_PASSWORD', 'Mật khẩu hiện tại không đúng')
  const err = sim.pwCheck(user, body.newPassword, body.newPassword)
  if (err) throw bad(body.newPassword === user.pw ? 'PASSWORD_SAME_AS_OLD' : 'WEAK_PASSWORD', err)
  const first = !!user.mustChange
  const why = user.pwWhy
  user.pw = body.newPassword
  user.mustChange = false
  delete user.pwWhy
  if (first) {
    sim.log('Đổi mật khẩu', `${user.u} · ${why === 'reset' ? 'sau khi Administrator đặt lại' : 'lần đăng nhập đầu'}`, user.name)
    enter(user)
  } else sim.log('Đổi mật khẩu', user.u)
  invalidate('users')
  return session(user)
})

route('POST', '/auth/forgot-password', ({ body }) => {
  const u = find(body.username)
  // luôn trả cùng một kết quả để không lộ tài khoản nào tồn tại
  if (u && u.active && !u.fixed && !S.pwReqs.some((r) => r.u === u.u && r.status === 'open')) {
    S.pwReqs.push({ id: sim.nextPwReqId(), u: u.u, t: S.simT, note: String(body.note || '').trim().slice(0, 120), status: 'open' })
    sim.log('Yêu cầu đặt lại mật khẩu', u.u, 'Chưa đăng nhập')
    invalidate('users')
  }
  return { accepted: true }
}, { public: true })

route('POST', '/auth/logout', () => {
  S.user = null
  S.role = null
  return { ok: true }
})

route('GET', '/auth/me', ({ user }) => ({
  user: userDto(user, user),
  mustChangePassword: !!user.mustChange,
  role: ROLE_API[user.role],
  passwordRules: sim.PW_RULES,
  pendingResetRequests: user.role === 'admin' ? sim.openReqs().length : 0,
}))

route('GET', '/auth/password-rules', () => ({ rules: sim.PW_RULES }), { public: true })

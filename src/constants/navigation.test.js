import { describe, expect, it } from 'vitest'
import { HOME, NAV, SCREENS, homePath } from './navigation'
import { ROLES } from './roles'

// Phân quyền màn hình (BR-30). Phải khớp quyền [Authorize] của backend (AuthPolicies).
const { OPERATOR: OP, SUPERVISOR: SUP, ADMIN } = ROLES
const canOpen = (role, key) => SCREENS[key].roles.includes(role)

describe('Menu và phân quyền màn hình', () => {
  it('mỗi màn hình có ít nhất một vai trò, và chỉ dùng vai trò có thật', () => {
    for (const [key, screen] of Object.entries(SCREENS)) {
      expect(screen.roles.length, `màn "${key}" không ai mở được`).toBeGreaterThan(0)
      for (const role of screen.roles) expect(Object.values(ROLES)).toContain(role)
    }
  })

  it.each(Object.values(ROLES))('menu của %s chỉ có màn hình vai trò đó được mở', (role) => {
    for (const [, keys] of NAV[role]) {
      for (const key of keys) {
        expect(SCREENS[key], `màn "${key}" không tồn tại`).toBeDefined()
        expect(canOpen(role, key), `${role} thấy "${key}" trên menu nhưng không được mở`).toBe(true)
      }
    }
  })

  it.each(Object.values(ROLES))('màn mở đầu sau đăng nhập của %s là màn được phép mở', (role) => {
    expect(canOpen(role, HOME[role])).toBe(true)
    expect(homePath(role)).toBe(SCREENS[HOME[role]].path)
  })

  it('vai trò lạ thì đưa về trang đăng nhập', () => {
    expect(homePath('KHACH')).toBe('/login')
  })

  it('mỗi màn hình có đường dẫn riêng, không trùng nhau', () => {
    const paths = Object.values(SCREENS).map((s) => s.path)
    expect(new Set(paths).size).toBe(paths.length)
  })

  it.each([
    // [vai trò, màn hình, được mở?]  · chính sách backend tương ứng ghi bên phải
    [OP, 'taskNew', true], //            POST /requests: OperatorOnly
    [ADMIN, 'taskNew', false],
    [OP, 'dispatch', true], //           /plans (lập, phát lệnh): OperatorOnly
    [SUP, 'dispatch', false], //         Supervisor chỉ giám sát, không điều phối
    [SUP, 'dashboard', true], //         /dashboard: SupervisorOnly
    [OP, 'dashboard', false],
    [ADMIN, 'dashboard', false],
    [SUP, 'opsReport', true], //         /reports: SupervisorOnly
    [ADMIN, 'opsReport', false],
    [OP, 'robotPerf', false],
    [SUP, 'logs', true], //              /logs: SupervisorOrAdmin
    [ADMIN, 'logs', true],
    [OP, 'logs', false],
    [ADMIN, 'users', true], //           /users: AdminOnly
    [OP, 'users', false],
    [SUP, 'users', false],
    [ADMIN, 'floors', true], //          sửa tầng & bản đồ: AdminOnly
    [OP, 'floors', false],
  ])('%s mở "%s" → %s', (role, key, allowed) => {
    expect(canOpen(role, key)).toBe(allowed)
  })
})

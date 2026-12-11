import { beforeEach, describe, expect, it, vi } from 'vitest'

// "Người gác cửa" của mọi màn hình: chưa đăng nhập → về /login; sai vai trò → về màn mở đầu của mình.
let auth
vi.mock('react-redux', () => ({ useSelector: (select) => select({ auth }) }))
vi.mock('react-router-dom', () => ({
  Navigate: (props) => ({ redirect: props }),
  useLocation: () => ({ pathname: '/dispatch' }),
}))

const { ProtectedRoute } = await import('./ProtectedRoute')
const { ROLES } = await import('../constants/roles')

// Gọi thẳng component như một hàm rồi xem nó trả về gì (không cần dựng trình duyệt)
const guard = (roles) => ProtectedRoute({ roles, children: 'NOI_DUNG_MAN' })
const redirectOf = (el) => el.type({ ...el.props }).redirect

beforeEach(() => {
  auth = { status: 'authed', user: { role: ROLES.OPERATOR } }
})

describe('ProtectedRoute', () => {
  it('chưa đăng nhập → chuyển về /login, nhớ trang đang muốn vào', () => {
    auth = { status: 'idle', user: null }
    expect(redirectOf(guard([ROLES.OPERATOR]))).toMatchObject({ to: '/login', state: { from: { pathname: '/dispatch' } } })
  })

  it('đúng vai trò → hiện màn hình', () => {
    expect(guard([ROLES.OPERATOR])).toBe('NOI_DUNG_MAN')
  })

  it('sai vai trò → về màn mở đầu của vai trò đó, không hiện màn hình', () => {
    auth = { status: 'authed', user: { role: ROLES.SUPERVISOR } }
    expect(redirectOf(guard([ROLES.OPERATOR]))).toMatchObject({ to: '/dashboard', replace: true })
  })

  it('màn không giới hạn vai trò (khung chung) → ai đăng nhập rồi cũng vào được', () => {
    auth = { status: 'authed', user: { role: ROLES.ADMIN } }
    expect(guard(undefined)).toBe('NOI_DUNG_MAN')
  })
})

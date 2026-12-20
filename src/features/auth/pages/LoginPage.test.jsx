// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, fail } from '../../../test/fakeApi'
import { renderScreen, USERS } from '../../../test/renderScreen'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
vi.mock('../../../utils/notify', () => ({ notify: vi.fn(), setNotifyNavigator: vi.fn() }))

const { LoginPage } = await import('./LoginPage')
const { default: authSaga } = await import('../authSaga')
const { tokenStore } = await import('../../../services/api/tokenStore')

// Mật khẩu trong file này là giá trị giả cho test, không phải mật khẩu thật của hệ thống.
const tokens = { accessToken: 'access-gia', refreshToken: 'refresh-gia' }
const rules = { rules: ['Ít nhất 8 ký tự', 'Có cả chữ và số'] }

const fill = async (username, password) => {
  if (username) await userEvent.type(screen.getByPlaceholderText('Nhập tên đăng nhập'), username)
  if (password) await userEvent.type(screen.getByPlaceholderText('••••••••'), password)
  await userEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))
}
const open = () => renderScreen(<LoginPage />, { user: null, path: '/login', sagas: [authSaga] })

beforeEach(() => {
  fakeApi.reset()
  tokenStore.set(null)
  fakeApi.on('GET', '/auth/password-rules', rules)
})

describe('LoginPage', () => {
  it('bỏ trống: báo phải nhập, không gọi máy chủ', async () => {
    open()
    await fill('', '')
    expect((await screen.findByRole('alert')).textContent).toBe('Nhập tên đăng nhập và mật khẩu')
    expect(fakeApi.called('POST', '/auth/login')).toHaveLength(0)
  })

  it('sai mật khẩu: hiện đúng câu backend trả về, không lưu token', async () => {
    fakeApi.on('POST', '/auth/login', fail('INVALID_CREDENTIALS', 'Sai tên đăng nhập hoặc mật khẩu', 401))
    open()
    await fill('Operator1', 'sai-mat-khau')
    expect((await screen.findByRole('alert')).textContent).toBe('Sai tên đăng nhập hoặc mật khẩu')
    expect(tokenStore.get()).toBeNull()
  })

  it('tài khoản bị khoá: hiện lý do khoá', async () => {
    fakeApi.on('POST', '/auth/login', fail('ACCOUNT_LOCKED', 'Tài khoản đang bị khoá. Liên hệ Admin.', 403))
    open()
    await fill('Operator3', 'MatKhau-Test-1')
    expect((await screen.findByRole('alert')).textContent).toMatch('bị khoá')
  })

  it('đúng: bỏ khoảng trắng thừa ở tên, lưu token, vào hệ thống', async () => {
    fakeApi.on('POST', '/auth/login', { ...tokens, mustChangePassword: false, user: USERS.operatorF2 })
    const { store } = open()
    await fill('  Operator1 ', 'MatKhau-Test-1')
    await waitFor(() => expect(store.getState().auth.status).toBe('authed'))
    expect(fakeApi.called('POST', '/auth/login')[0].body).toEqual({ username: 'Operator1', password: 'MatKhau-Test-1' })
    expect(store.getState().auth.user.role).toBe('OPERATOR')
    expect(tokenStore.get()).toBe('access-gia')
  })

  it('tài khoản mới (mật khẩu tạm): chuyển sang bước đổi mật khẩu, chưa vào hệ thống', async () => {
    fakeApi.on('POST', '/auth/login', { ...tokens, mustChangePassword: true, firstLoginReason: 'NEW', user: USERS.operatorF2 })
    const { store } = open()
    await fill('Operator9', 'TamThoi-123')
    await waitFor(() => expect(store.getState().auth.status).toBe('firstPassword'))
    expect(store.getState().auth.firstLoginReason).toBe('NEW')
    expect(store.getState().auth.passwordRules).toEqual(rules.rules)
  })

  it('đang gửi: nút đổi thành "Đang đăng nhập…" và bị khoá, tránh bấm hai lần', async () => {
    let answer
    fakeApi.on('POST', '/auth/login', () => new Promise((r) => (answer = r)))
    open()
    await fill('Operator1', 'MatKhau-Test-1')
    expect(screen.getByRole('button', { name: 'Đang đăng nhập…' }).disabled).toBe(true)
    answer({ ...tokens, mustChangePassword: false, user: USERS.operatorF2 })
  })
})

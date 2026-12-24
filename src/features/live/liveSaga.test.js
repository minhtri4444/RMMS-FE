import { runSaga, stdChannel } from 'redux-saga'
import { beforeEach, expect, test, vi } from 'vitest'
import { ROLES } from '../../constants/roles'
import { notify } from '../../utils/notify'
import { authActions } from '../auth/authSlice'
import liveSaga from './liveSaga'

let send
vi.mock('../../services/realtime/realtimeClient', () => ({ connectRealtime: async (onMessage) => ((send = onMessage), () => {}) }))
vi.mock('./liveService', () => ({ liveService: { robots: async () => ({}) } }))
vi.mock('../../utils/notify', () => ({ notify: vi.fn() }))

const PLAN = { message: 'Có kế hoạch mới', kind: 'draft', screen: 'SC-11' }
const INCIDENT = { message: 'MED-01 mất kết nối', kind: 'crit', screen: 'SC-16' }
const PLAIN = { message: 'Đã kết nối lại máy chủ', kind: '' }

// Đăng nhập với một vai trò, nhận ba thông báo, trả về những câu đã hiện
async function shownTo(role) {
  const channel = stdChannel()
  const saga = runSaga({ channel, dispatch: () => {}, getState: () => ({ auth: { user: { role } } }) }, liveSaga)
  channel.put(authActions.loginSucceeded({ user: { role } }))
  await vi.waitFor(() => expect(send).toBeTruthy())
  await new Promise((resolve) => setTimeout(resolve))
  for (const toast of [PLAN, INCIDENT, PLAIN]) send('toast', toast)
  saga.cancel()
  return notify.mock.calls
}

beforeEach(() => {
  send = null
  notify.mockClear()
})

test.each([
  [ROLES.OPERATOR, [['Có kế hoạch mới', 'draft', '/dispatch'], ['MED-01 mất kết nối', 'crit', '/incidents'], ['Đã kết nối lại máy chủ', '', null]]],
  [ROLES.SUPERVISOR, [['MED-01 mất kết nối', 'crit', '/incidents'], ['Đã kết nối lại máy chủ', '', null]]],
  [ROLES.ADMIN, [['Đã kết nối lại máy chủ', '', null]]],
])('%s chỉ thấy thông báo của màn hình mình mở được', async (role, shown) => {
  expect(await shownTo(role)).toEqual(shown)
})

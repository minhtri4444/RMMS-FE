// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import F2 from '../../../test/fixtures/map-F2.json'
import robotTypes from '../../../test/fixtures/robot-types.json'
import floors from '../../../test/fixtures/floors.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)

const { RobotModal } = await import('./AdminModals')

const locations = F2.locations.map((l) => ({ ...l, floor: 'F2' }))
const at = (id, type, home) => ({ id, type, home, floor: 'F2' })
const show = (robots, robot) =>
  renderScreen(<RobotModal robot={robot} robots={robots} taken={new Set(robots.map((r) => r.id))} floors={floors.items} types={robotTypes.items} locations={locations} onClose={vi.fn()} />)

beforeEach(() => fakeApi.reset())

it('trạm đã đủ robot so với số cổng: nói rõ trạm là nhà của robot nào trước khi lưu', async () => {
  show([at('MED-01', 'MED_CART', 'F2-CS-PH'), at('MED-02', 'MED_CART', 'F2-CS-PH')])
  expect(screen.getByRole('status').textContent).toMatch(/2 cổng và đã là nhà của MED-01, MED-02/)
})

it('trạm còn cổng thì không cảnh báo; đổi sang loại xe có trạm đã đủ thì cảnh báo', async () => {
  show([at('MED-01', 'MED_CART', 'F2-CS-PH'), at('SUP-01', 'SUPPLY_CART', 'F2-CS-ST')])
  expect(screen.queryByRole('status')).toBeNull()
  await userEvent.selectOptions(screen.getByLabelText('Loại'), 'SUPPLY_CART')
  expect(screen.getByRole('status').textContent).toMatch(/1 cổng và đã là nhà của SUP-01/)
})

it('sửa robot đang ở trạm: không tính chính nó', () => {
  const me = at('SUP-01', 'SUPPLY_CART', 'F2-CS-ST')
  show([me], me)
  expect(screen.queryByRole('status')).toBeNull()
})

it('đăng ký mới: nhắc mã phải trùng tên trong robot; sửa thì không nhắc vì mã không đổi được', () => {
  const { unmount } = show([])
  expect(screen.getByText(/Mã phải trùng từng ký tự với tên cài trong robot/)).toBeTruthy()
  unmount()
  const me = at('SUP-01', 'SUPPLY_CART', 'F2-CS-ST')
  show([me], me)
  expect(screen.queryByText(/Mã phải trùng/)).toBeNull()
})

// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fail, fakeApi } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import robotTypes from '../../../test/fixtures/robot-types.json'
import floors from '../../../test/fixtures/floors.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { RobotsPage } = await import('./RobotsPage')

const ADMIN = { id: 'u-admin', username: 'Admin12345', fullName: 'Nguyễn Quốc Bảo', role: 'ADMIN', floor: null }
const robot = (id, over) => ({ id, type: 'MED_CART', typeName: 'Xe thuốc', floor: 'F2', homeName: 'Sạc · Phòng thuốc', battery: 90, displayState: 'idle', stateLabel: 'Sẵn sàng', isConnected: true, ...over })
const RETIRED = { id: 'MED-04', type: 'MED_CART', floor: 'F4', retiredAt: '22:10', by: 'Nguyễn Quốc Bảo' }
let retired

beforeEach(() => {
  fakeApi.reset()
  notify.mockClear()
  retired = []
  fakeApi
    .on('GET', '/robots', () => ({ robots: [], humans: [], retired, fresh: [] }))
    .on('GET', '/robots/MED-01', { today: { done: 3 }, blockers: [] })
    .on('GET', '/robot-types', robotTypes)
    .on('GET', '/floors', floors)
})
const show = (robots) => renderScreen(<RobotsPage />, { user: ADMIN, path: '/admin/robots', robots })
const rowOf = async (id) => (await screen.findByText(id)).closest('tr')

// Admin → Robot: không có xoá hẳn, chỉ ngừng dùng và dùng lại.
describe('RobotsPage', () => {
  it('ngừng dùng: không có chữ Xoá, hỏi lại rồi mới gửi, báo cách dùng lại', async () => {
    fakeApi.on('DELETE', '/robots/MED-01', () => {
      retired = [{ ...RETIRED, id: 'MED-01' }]
      return null
    })
    show([robot('MED-01')])
    const row = await rowOf('MED-01')
    expect(screen.queryByRole('button', { name: /Xoá/ })).toBeNull()
    await userEvent.click(within(row).getByRole('button', { name: 'Ngừng dùng' }))
    expect(fakeApi.called('DELETE', '/robots/MED-01')).toHaveLength(0)
    await userEvent.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Ngừng dùng' }))
    await waitFor(() => expect(fakeApi.called('DELETE', '/robots/MED-01')).toHaveLength(1))
    expect(await screen.findByText('Robot đã ngừng dùng (1)')).toBeTruthy()
    expect(notify.mock.calls[0][0]).toMatch(/MED-01 đã ngừng dùng.*“Dùng lại”/)
  })

  it('dùng lại: gửi đúng robot, robot rời bảng đã ngừng dùng', async () => {
    retired = [RETIRED]
    fakeApi.on('POST', '/robots/MED-04/restore', () => {
      retired = []
      return { robot: robot('MED-04', { displayState: 'waiting' }) }
    })
    show([])
    await userEvent.click(within(await rowOf('MED-04')).getByRole('button', { name: 'Dùng lại' }))
    await waitFor(() => expect(screen.queryByText('Robot đã ngừng dùng (1)')).toBeNull())
    expect(notify).toHaveBeenCalledWith('MED-04 đã trở lại đội, đang chờ kết nối')
  })

  it('tầng của robot không còn: hiện lý do, robot vẫn nằm ở bảng đã ngừng dùng', async () => {
    retired = [RETIRED]
    fakeApi.on('POST', '/robots/MED-04/restore', fail('ROBOTS_FLOOR_DELETED', 'Tầng F4 đã bị xoá nên không dùng lại được MED-04'))
    show([])
    await userEvent.click(within(await rowOf('MED-04')).getByRole('button', { name: 'Dùng lại' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Tầng F4 đã bị xoá nên không dùng lại được MED-04', 'crit'))
    expect(screen.getByText('Robot đã ngừng dùng (1)')).toBeTruthy()
  })

  it('robot chờ kết nối: nhắc kiểm lại mã; robot đã sẵn sàng thì không nhắc', async () => {
    show([robot('MED-09', { displayState: 'waiting', stateLabel: 'Chờ kết nối' }), robot('MED-01')])
    expect(within(await rowOf('MED-09')).getByText(/mã MED-09 có trùng tên cài trong robot không/)).toBeTruthy()
    expect(within(await rowOf('MED-01')).queryByText(/Chưa nhận được tín hiệu/)).toBeNull()
  })
})

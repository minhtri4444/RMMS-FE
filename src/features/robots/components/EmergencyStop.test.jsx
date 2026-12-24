// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { EmergencyStop } = await import('./EmergencyStop')

const moving = { id: 'MED-01', displayState: 'moving', isConnected: true, operatorStopped: false, tripId: 'L-101', incident: null }
const stopped = { ...moving, displayState: 'fault', operatorStopped: true }
const sent = () => fakeApi.called('POST', '/robots/MED-01/commands').map((c) => c.body)
const openRow = vi.fn()
const row = (robot) => renderScreen(<div onClick={openRow}><EmergencyStop robot={robot} small /></div>)

beforeEach(() => {
  fakeApi.reset()
  notify.mockClear()
  openRow.mockClear()
  fakeApi.on('POST', '/robots/MED-01/commands', { commandId: 'c-1', status: 'PENDING' })
})

it('Dừng khẩn: bấm một lần là gửi ngay, không hỏi lại, không mở trang robot', async () => {
  row(moving)
  await userEvent.click(screen.getByRole('button', { name: 'Dừng khẩn MED-01' }))
  await waitFor(() => expect(sent()).toEqual([{ command: 'STOP' }]))
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(notify).toHaveBeenCalledWith('Đã gửi lệnh dừng khẩn tới MED-01')
  expect(openRow).not.toHaveBeenCalled()
})

it('Chạy tiếp: hỏi lại trước, bấm "Chưa" thì robot vẫn đứng yên', async () => {
  row(stopped)
  await userEvent.click(screen.getByRole('button', { name: 'Cho MED-01 chạy tiếp' }))
  let dialog = within(await screen.findByRole('dialog'))
  expect(dialog.getByText(/đi tiếp chuyến L-101/)).toBeTruthy()
  await userEvent.click(dialog.getByRole('button', { name: 'Chưa' }))
  expect(sent()).toEqual([])

  await userEvent.click(screen.getByRole('button', { name: 'Cho MED-01 chạy tiếp' }))
  dialog = within(await screen.findByRole('dialog'))
  await userEvent.click(dialog.getByRole('button', { name: 'Đã an toàn, chạy tiếp' }))
  await waitFor(() => expect(sent()).toEqual([{ command: 'RESUME' }]))
  expect(openRow).not.toHaveBeenCalled()
})

it('chỉ hiện khi dùng được: robot đứng ở trạm, mất kết nối hoặc hỏng thì không có nút', () => {
  const none = [
    { ...moving, displayState: 'idle', tripId: null },
    { ...moving, displayState: 'charging', tripId: null },
    { ...moving, isConnected: false, displayState: 'offline' },
    { ...moving, displayState: 'fault', incident: { id: 'SC-001', phase: 'decide' } },
  ]
  for (const robot of none) {
    const { unmount } = row(robot)
    expect(screen.queryByRole('button')).toBeNull()
    unmount()
  }
  row({ ...moving, displayState: 'fault', incident: { id: 'SC-001', phase: 'self' } }) // đang tự gỡ vật cản: có thể tự chạy lại bất cứ lúc nào
  expect(screen.getByRole('button', { name: 'Dừng khẩn MED-01' })).toBeTruthy()
})

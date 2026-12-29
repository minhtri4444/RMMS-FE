// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen, USERS } from '../../../test/renderScreen'
import { dayBack } from '../../../utils/days'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)

const { TaskHistoryPage } = await import('./TaskHistoryPage')

const task = (id, createdAt, doneAt) => ({
  id, createdAt, doneAt, typeName: 'Chuyển thuốc', itemText: 'Noradrenalin × 5 ống', departmentName: 'ICU', robotId: 'MED-01', statusTone: 'ok', statusLabel: 'Hoàn thành', status: 'COMPLETED', failCount: 0,
})
const list = (...items) => ({ tab: 'all', tabs: [{ key: 'all', label: 'Tất cả', count: items.length }], items })
const url = (from, to, q) => `/tasks?${new URLSearchParams({ view: 'history', tab: 'all', ...(q ? { q } : {}), from, to })}`
const [today, yesterday] = [dayBack(0), dayBack(1)]

beforeEach(() => fakeApi.reset())

it('Lịch sử nhiệm vụ: mở ra là hôm nay, tìm được đơn hôm qua bằng nút ngày hoặc bằng mã', async () => {
  fakeApi
    .on('GET', url(today, today), list())
    .on('GET', url(yesterday, yesterday), list(task('NV-1001', '28/12 14:03', '28/12 14:20')))
    .on('GET', url(dayBack(6), today, 'NV-1001'), list(task('NV-1001', '28/12 14:03', '28/12 14:20')))
    .on('GET', url(dayBack(6), today), list(task('NV-1001', '28/12 14:03', '28/12 14:20'), task('NV-1002', '08:00', '08:10')))
  renderScreen(<TaskHistoryPage />, { user: USERS.operatorF2, path: '/tasks/history' })
  await screen.findByText('Hôm nay chưa có nhiệm vụ nào kết thúc.')

  await userEvent.click(screen.getByRole('button', { name: 'Hôm qua' }))
  await screen.findByText('28/12 14:03 → 28/12 14:20')

  await userEvent.click(screen.getByRole('button', { name: '7 ngày' }))
  await screen.findByText('NV-1002')
  await userEvent.type(screen.getByLabelText('Tìm'), 'NV-1001')
  await waitFor(() => expect(screen.queryByText('NV-1002')).toBeNull())
  expect(screen.getByText('NV-1001')).toBeTruthy()
})

it('Lịch sử nhiệm vụ: chọn một ngày cụ thể; năm đang gõ dở thì chưa hỏi server', async () => {
  fakeApi.on('GET', url(today, today), list()).on('GET', url('2026-11-30', '2026-11-30'), list())
  renderScreen(<TaskHistoryPage />, { user: USERS.supervisor, path: '/tasks/history' })
  await screen.findByText('Hôm nay chưa có nhiệm vụ nào kết thúc.')
  const day = screen.getByLabelText('Chọn một ngày')
  fireEvent.change(day, { target: { value: '0020-11-30' } })
  fireEvent.change(day, { target: { value: '2026-11-30' } })
  await screen.findByText(/Không có nhiệm vụ nào khớp/)
  expect(fakeApi.calls.map((c) => c.url)).toEqual([url(today, today), url('2026-11-30', '2026-11-30')])
})

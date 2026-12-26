// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen, USERS } from '../../../test/renderScreen'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)

const { LogsPage } = await import('./LogsPage')

const page = (no, total, act = 'Phát lệnh') => ({
  items: [{ id: no, t: '08:00', who: 'Hệ thống', role: 'Hệ thống', act, obj: `dòng của trang ${no}` }],
  page: no,
  pageSize: 50,
  total,
  actors: ['Hệ thống'],
  actions: ['Phát lệnh', 'Sự cố'],
})
const url = (page, act = 'all') => `/logs?${new URLSearchParams({ who: 'all', act, q: '', page, pageSize: 50 })}`

beforeEach(() => fakeApi.reset())

it('Nhật ký: mỗi lần tải 50 dòng, sang trang được, đổi bộ lọc thì về trang 1', async () => {
  fakeApi.on('GET', url(1), page(1, 120)).on('GET', url(2), page(2, 120)).on('GET', url(1, 'Sự cố'), page(1, 1, 'Sự cố'))
  renderScreen(<LogsPage />, { user: USERS.supervisor, path: '/logs' })

  await screen.findByText('dòng của trang 1')
  expect(screen.getByText('Trang 1/3')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Trang trước' }).disabled).toBe(true)

  await userEvent.click(screen.getByRole('button', { name: 'Trang sau' }))
  await screen.findByText('dòng của trang 2')

  await userEvent.selectOptions(screen.getByLabelText('Hành động'), 'Sự cố')
  await waitFor(() => expect(screen.queryByRole('button', { name: 'Trang sau' })).toBeNull()) // chỉ còn một trang thì không hiện nút sang trang
  await screen.findByText('dòng của trang 1')
})

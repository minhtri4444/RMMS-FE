// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi } from '../../../test/fakeApi'
import { renderScreen, USERS } from '../../../test/renderScreen'
import openList from '../../../test/fixtures/incidents-open.json'
import detail from '../../../test/fixtures/incident-detail.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { IncidentsPage } = await import('./IncidentsPage')

const proposal = async () => (await screen.findByText('Đề xuất:')).parentElement.textContent

const resolved = { ...detail, status: 'RESOLVED', phase: { key: 'done', label: 'Đã xử lý', tone: 'ok' } }
const allList = { ...openList, filter: 'all', items: [...openList.items, { ...openList.items[0], id: 'SC-099', status: 'RESOLVED', phase: { key: 'done', label: 'Tự đóng', tone: 'ok' } }] }

// Màn Cảnh báo & sự cố. Mẫu: SC-100 — SUP-01 báo lỗi khi đang rảnh (tạo bằng kịch bản BI trên backend thật).
beforeEach(() => {
  fakeApi.reset()
  notify.mockClear()
  fakeApi
    .on('GET', '/incidents?filter=open', openList)
    .on('GET', '/incidents?filter=all', allList)
    .on('GET', '/incidents/SC-100', detail)
})

describe('IncidentsPage', () => {
  it('Operator: tự mở sự cố đang chờ, thấy đề xuất của hệ thống và các cách xử lý khác', async () => {
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    expect(await proposal()).toBe('Đề xuất: Gửi robot đi bảo trì')
    expect(screen.getByRole('button', { name: 'Chấp nhận đề xuất' })).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Gửi robot về sạc' })).toBeTruthy()
    expect(screen.getAllByText('Nghiêm trọng').length).toBeGreaterThan(0)
  })

  it('Chấp nhận đề xuất: gửi hành động ACCEPT cho đúng sự cố', async () => {
    fakeApi.on('POST', '/incidents/SC-100/actions', (body) => ({ ...resolved, echo: body }))
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    await userEvent.click(await screen.findByRole('button', { name: 'Chấp nhận đề xuất' }))
    await waitFor(() => expect(fakeApi.called('POST', '/incidents/SC-100/actions')).toHaveLength(1))
    expect(fakeApi.called('POST', '/incidents/SC-100/actions')[0].body).toEqual({ action: 'ACCEPT' })
  })

  it('chọn cách khác (về sạc): gửi đúng mã hành động CHARGE', async () => {
    fakeApi.on('POST', '/incidents/SC-100/actions', resolved)
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    await userEvent.click(await screen.findByRole('button', { name: 'Gửi robot về sạc' }))
    await waitFor(() => expect(fakeApi.called('POST', '/incidents/SC-100/actions')[0]?.body).toEqual({ action: 'CHARGE' }))
  })

  it('Supervisor chỉ xem: có số liệu tổng, không có nút xử lý', async () => {
    renderScreen(<IncidentsPage />, { path: '/incidents', user: USERS.supervisor })
    expect(await screen.findByText('Đang chờ Operator xử lý.')).toBeTruthy()
    expect(screen.getByText('Tổng hôm nay')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Chấp nhận đề xuất' })).toBeNull()
  })

  it('đổi bộ lọc sang Tất cả: tải lại danh sách theo bộ lọc mới', async () => {
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    await userEvent.click(await screen.findByRole('button', { name: /^Tất cả/ }))
    expect(await screen.findByText('SC-099')).toBeTruthy()
    expect(fakeApi.called('GET', '/incidents?filter=all')).toHaveLength(1)
  })

  it('mở thẳng một sự cố qua đường dẫn ?id=', async () => {
    renderScreen(<IncidentsPage />, { path: '/incidents?id=SC-100' })
    expect(await proposal()).toBe('Đề xuất: Gửi robot đi bảo trì')
    expect(fakeApi.called('GET', '/incidents/SC-100').length).toBeGreaterThan(0)
  })
})

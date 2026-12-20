// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, fail } from '../../../test/fakeApi'
import { renderScreen, USERS } from '../../../test/renderScreen'
import waiting from '../../../test/fixtures/tasks-queue-wait.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { QueuePage } = await import('./QueuePage')

// Hàng chờ: 3 đơn chờ điều phối lấy từ backend thật + 1 đơn giao lỗi (dựng từ đơn thật, đổi trạng thái).
const [first] = waiting.items
const failed = {
  ...waiting.items[1],
  id: 'NV-0990',
  status: 'DELIVERY_FAILED',
  statusLabel: 'Giao không thành công',
  statusTone: 'crit',
  failReason: 'Khoa vắng người nhận',
  failCount: 1,
  onboard: false,
  actions: [],
}
const all = { ...waiting, filter: 'all', items: [...waiting.items, failed] }
const rowOf = async (id) => (await screen.findByText(id)).closest('tr')

beforeEach(() => {
  fakeApi.reset()
  notify.mockClear()
  fakeApi.on('GET', '/tasks/queue?filter=all', all).on('GET', '/tasks/queue?filter=wait', waiting)
})

describe('QueuePage', () => {
  it('liệt kê nhiệm vụ: đơn chờ có Sửa/Huỷ, đơn giao lỗi có Giao lại kèm lý do lỗi', async () => {
    renderScreen(<QueuePage />, { path: '/tasks/queue' })
    const waitingRow = await rowOf(first.id)
    expect(within(waitingRow).getByRole('button', { name: 'Sửa' })).toBeTruthy()
    const failedRow = await rowOf('NV-0990')
    expect(within(failedRow).getByRole('button', { name: 'Giao lại' })).toBeTruthy()
    expect(within(failedRow).getByText('Khoa vắng người nhận')).toBeTruthy()
  })

  it('Huỷ đơn: hỏi lý do (mặc định "Operator tạo nhầm"), gửi lệnh huỷ đúng đơn', async () => {
    fakeApi.on('POST', `/tasks/${first.id}/cancel`, { task: { id: first.id } })
    renderScreen(<QueuePage />, { path: '/tasks/queue' })
    await userEvent.click(within(await rowOf(first.id)).getByRole('button', { name: 'Huỷ' }))
    const dialog = screen.getByRole('dialog', { name: `Huỷ ${first.id}?` })
    expect(within(dialog).getByDisplayValue('Operator tạo nhầm')).toBeTruthy()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Huỷ nhiệm vụ' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    expect(fakeApi.called('POST', `/tasks/${first.id}/cancel`)[0].body).toEqual({ reason: 'Operator tạo nhầm' })
    expect(notify).toHaveBeenCalledWith(`Đã huỷ ${first.id}`)
  })

  it('Huỷ bị từ chối (robot vừa nhận đơn): lỗi hiện ngay trong hộp thoại, không đóng', async () => {
    fakeApi.on('POST', `/tasks/${first.id}/cancel`, fail('TASK_ALREADY_DISPATCHED', 'Nhiệm vụ đã phát lệnh, không huỷ được'))
    renderScreen(<QueuePage />, { path: '/tasks/queue' })
    await userEvent.click(within(await rowOf(first.id)).getByRole('button', { name: 'Huỷ' }))
    await userEvent.click(screen.getByRole('button', { name: 'Huỷ nhiệm vụ' }))
    expect((await within(screen.getByRole('dialog')).findByRole('alert')).textContent).toMatch('không huỷ được')
    expect(notify).not.toHaveBeenCalled()
  })

  it('Sửa đơn: gửi số lượng dạng số và ưu tiên mới', async () => {
    fakeApi.on('PUT', `/tasks/${first.id}`, { changed: true, task: { id: first.id } })
    renderScreen(<QueuePage />, { path: '/tasks/queue' })
    await userEvent.click(within(await rowOf(first.id)).getByRole('button', { name: 'Sửa' }))
    const dialog = screen.getByRole('dialog', { name: `Sửa ${first.id}` })
    const qty = within(dialog).getByRole('spinbutton')
    await userEvent.clear(qty)
    await userEvent.type(qty, '6')
    await userEvent.selectOptions(within(dialog).getByRole('combobox'), 'HIGH')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Lưu' }))

    await waitFor(() => expect(fakeApi.called('PUT', `/tasks/${first.id}`)).toHaveLength(1))
    expect(fakeApi.called('PUT', `/tasks/${first.id}`)[0].body).toMatchObject({ quantity: 6, priority: 'HIGH' })
  })

  it('Giao lại đơn lỗi: gửi lệnh ngay, báo đơn đã về hàng chờ', async () => {
    fakeApi.on('POST', '/tasks/NV-0990/redeliver', { task: { id: 'NV-0990' } })
    renderScreen(<QueuePage />, { path: '/tasks/queue' })
    await userEvent.click(within(await rowOf('NV-0990')).getByRole('button', { name: 'Giao lại' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith('NV-0990 đã về hàng chờ để giao lại'))
  })

  it('đơn lỗi đã thất bại 2 lần: gắn nhãn cảnh báo, không tự giao lại', async () => {
    fakeApi.on('GET', '/tasks/queue?filter=all', { ...all, items: [{ ...failed, failCount: 2 }] })
    renderScreen(<QueuePage />, { path: '/tasks/queue' })
    expect(within(await rowOf('NV-0990')).getByText('2 lần lỗi')).toBeTruthy()
  })

  it('Supervisor chỉ xem: có số liệu tổng, không có nút thao tác', async () => {
    renderScreen(<QueuePage />, { path: '/tasks/queue', user: USERS.supervisor })
    await rowOf(first.id)
    expect(screen.getByText('Giao thất bại')).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Sửa' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Giao lại' })).toBeNull()
  })
})

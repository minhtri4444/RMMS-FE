// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import { fakeApi } from '../../test/fakeApi'
import { renderScreen, USERS } from '../../test/renderScreen'
import hospitalFiles from '../../test/fixtures/hospital-files.json'
import queue from '../../test/fixtures/tasks-queue-wait.json'
import plan from '../../test/fixtures/plan-current.json'

vi.mock('../../services/api/apiClient', async () => (await import('../../test/fakeApi')).apiClientMock)

const { OperatorFlowBar } = await import('./OperatorFlowBar')

const noFiles = { items: hospitalFiles.items.map((f) => ({ ...f, imported: true })) }
const emptyQueue = { ...queue, items: [], pendingCount: 0 }
const withFailed = { ...emptyQueue, filters: emptyQueue.filters.map((f) => (f.key === 'fail' ? { ...f, count: 2 } : f)) }
const robot = (over) => ({ id: 'MED-01', floor: 'F2', displayState: 'idle', tripId: null, incident: null, ...over })

// Thanh 4 bước của Operator: nút bên phải luôn chỉ đúng MỘT việc nên làm tiếp, theo thứ tự ưu tiên
// sự cố > kế hoạch chờ phát > đơn chờ điều phối > đơn giao lỗi > file mới > robot đang chạy.
const setup = ({ files = noFiles, q = emptyQueue, current = null, robots = [], path = '/live', user } = {}) => {
  fakeApi.on('GET', '/hospital-files', files).on('GET', '/tasks/queue?filter=wait', q).on('GET', '/plans/current', current)
  return renderScreen(<OperatorFlowBar />, { robots, path, user })
}
const cta = async (name) => (await screen.findByRole('link', { name: new RegExp(name) })).getAttribute('href')

beforeEach(() => fakeApi.reset())

describe('OperatorFlowBar', () => {
  it('không có việc gì: gợi ý Tạo nhiệm vụ', async () => {
    setup()
    await waitFor(() => expect(fakeApi.calls.length).toBe(3))
    expect(await cta('^Tạo nhiệm vụ$')).toBe('/tasks/new')
  })

  it('có file bệnh viện mới: gợi ý mở file, bước 1 ghi số file', async () => {
    setup({ files: hospitalFiles })
    expect(await cta('Mở 3 file mới')).toBe('/tasks/new')
    expect(screen.getByText('3 file mới')).toBeTruthy()
  })

  it('có đơn chờ điều phối: gợi ý Điều phối (N), thắng file mới', async () => {
    setup({ files: hospitalFiles, q: queue })
    expect(await cta('Điều phối \\(3\\)')).toBe('/dispatch')
    expect(screen.getByText('3 chờ')).toBeTruthy()
  })

  it('đã có kế hoạch nháp: gợi ý Phát lệnh, thắng đơn chờ', async () => {
    setup({ q: queue, current: plan })
    expect(await cta('Phát lệnh \\(3\\)')).toBe('/dispatch')
    expect(screen.getByText('Chờ phát (3)')).toBeTruthy()
  })

  it('có đơn giao lỗi: gợi ý xử lý đơn lỗi ở Hàng chờ', async () => {
    setup({ q: withFailed })
    expect(await cta('Xử lý 2 đơn giao lỗi')).toBe('/tasks/queue')
    expect(screen.getByText('2 giao lỗi')).toBeTruthy()
  })

  it('robot tầng mình có sự cố: nút đỏ mở thẳng sự cố đó, thắng mọi việc khác', async () => {
    setup({ q: queue, current: plan, robots: [robot({ incident: { id: 'SC-100' } })] })
    expect(await cta('1 sự cố')).toBe('/incidents?id=SC-100')
  })

  it('đang ở màn Sự cố thì không hiện nút sự cố nữa, dù link có kèm mã sự cố', async () => {
    setup({ q: queue, current: plan, robots: [robot({ incident: { id: 'SC-100' } })], path: '/incidents?id=SC-100' })
    await screen.findByText('Chờ phát (3)')
    expect(screen.queryByRole('link', { name: /sự cố/ })).toBeNull()
    expect(screen.getAllByRole('link')).toHaveLength(4)
  })

  it('sự cố của robot tầng khác không tính cho Operator tầng 2', async () => {
    setup({ robots: [robot({ id: 'MED-03', floor: 'F3', incident: { id: 'SC-200' } })] })
    await waitFor(() => expect(fakeApi.calls.length).toBe(3))
    expect(screen.queryByRole('link', { name: /sự cố/ })).toBeNull()
  })

  it('đang ở đúng màn được gợi ý thì không hiện nút thừa', async () => {
    setup({ q: queue, path: '/dispatch' })
    await screen.findByText('3 chờ')
    expect(screen.queryByRole('link', { name: /Điều phối \(3\)/ })).toBeNull()
  })

  it('không phải Operator: không hiện thanh, không gọi API', () => {
    setup({ user: USERS.supervisor })
    expect(screen.queryByRole('navigation')).toBeNull()
    expect(fakeApi.calls).toHaveLength(0)
  })
})

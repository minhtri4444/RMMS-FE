// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, fail } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import { resourceActions } from '../../../store/resources'
import plan from '../../../test/fixtures/plan-current.json'
import queue from '../../../test/fixtures/tasks-queue-wait.json'
import history from '../../../test/fixtures/plans-history.json'
import missionTypes from '../../../test/fixtures/mission-types.json'
import robotTypes from '../../../test/fixtures/robot-types.json'
import floors from '../../../test/fixtures/floors.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { DispatchPage } = await import('./DispatchPage')

const emptyQueue = { ...queue, items: [], pendingCount: 0 }
const released = { batch: { id: 'L-101', trips: plan.trips.length } }

// Màn Điều phối: lập kế hoạch AI → xem lại → phát lệnh. Kế hoạch mẫu lấy từ backend thật (3 chuyến).
beforeEach(() => {
  fakeApi.reset()
  notify.mockClear()
  fakeApi
    .on('GET', '/plans/current', null)
    .on('GET', '/tasks/queue?filter=wait', queue)
    .on('GET', '/plans', history)
    .on('GET', '/mission-types', missionTypes)
    .on('GET', '/robot-types', robotTypes)
    .on('GET', '/floors', floors)
})

describe('DispatchPage', () => {
  it('chưa có kế hoạch: nút Lập kế hoạch đếm số nhiệm vụ đang chờ', async () => {
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    const btn = await screen.findByRole('button', { name: 'Lập kế hoạch (3)' })
    expect(btn.disabled).toBe(false)
  })

  it('tầng đang bảo trì: khoá nút Lập kế hoạch, Lập lại, Phát lệnh và nói lý do; tầng khác bảo trì thì không', async () => {
    const mode = (code, value) => ({ items: floors.items.map((f) => (f.code === code ? { ...f, mode: value } : f)) })
    fakeApi.on('GET', '/floors', mode('F2', 'DRAINING'))
    const first = renderScreen(<DispatchPage />, { path: '/dispatch' })
    expect(await screen.findByText('Tầng đang bảo trì')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Lập kế hoạch (3)' }).disabled).toBe(true)
    first.unmount()

    fakeApi.on('GET', '/plans/current', plan).on('GET', '/floors', mode('F2', 'MAINTENANCE'))
    const second = renderScreen(<DispatchPage />, { path: '/dispatch' })
    expect(await screen.findByText('Tầng đang bảo trì')).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Phát lệnh (3)' }).disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Lập lại' }).disabled).toBe(true)
    second.unmount()

    fakeApi.on('GET', '/floors', mode('F3', 'MAINTENANCE'))
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    expect((await screen.findByRole('button', { name: 'Phát lệnh (3)' })).disabled).toBe(false)
    expect(screen.queryByText('Tầng đang bảo trì')).toBeNull()
  })

  it('hàng chờ trống: không cho lập kế hoạch, gợi ý sang Tạo nhiệm vụ', async () => {
    fakeApi.on('GET', '/tasks/queue?filter=wait', emptyQueue)
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    expect((await screen.findByRole('button', { name: 'Lập kế hoạch (0)' })).disabled).toBe(true)
    expect(screen.getByText('Không có nhiệm vụ chờ điều phối.')).toBeTruthy()
    expect(screen.getByRole('link', { name: /Tạo nhiệm vụ/ }).getAttribute('href')).toBe('/tasks/new')
  })

  it('bấm Lập kế hoạch: hiện kế hoạch AI với từng chuyến và nút Phát lệnh', async () => {
    fakeApi.on('POST', '/plans', plan)
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    await userEvent.click(await screen.findByRole('button', { name: 'Lập kế hoạch (3)' }))

    const box = await screen.findByRole('region', { name: 'Kế hoạch đề xuất' })
    for (const robot of ['MED-01', 'MED-02', 'SUP-01']) expect(within(box).getAllByText(robot).length).toBeGreaterThan(0)
    expect(within(box).getByRole('button', { name: 'Phát lệnh (3)' })).toBeTruthy()
    expect(fakeApi.called('POST', '/plans')).toHaveLength(1)
  })

  it('Phát lệnh: hỏi lại với danh sách robot, xác nhận thì gửi lệnh rồi sang Bản đồ trực tiếp', async () => {
    fakeApi.on('GET', '/plans/current', plan).on('POST', '/plans/current/release', released)
    const { location } = renderScreen(<DispatchPage />, { path: '/dispatch' })
    await userEvent.click(await screen.findByRole('button', { name: 'Phát lệnh (3)' }))

    const dialog = screen.getByRole('dialog', { name: 'Phát lệnh 3 chuyến?' })
    expect(within(dialog).getByText('SUP-01')).toBeTruthy()
    expect(dialog.textContent).toMatch('lấy ở Kho vật tư → Khoa Ngoại tổng hợp')
    await userEvent.click(within(dialog).getByRole('button', { name: 'Phát lệnh' }))

    await waitFor(() => expect(location.current.pathname).toBe('/live'))
    expect(fakeApi.called('POST', '/plans/current/release')).toHaveLength(1)
    expect(fakeApi.called('POST', '/plans/current/release')[0].headers).toEqual({ 'If-Match': '"L-104.1"' })
    expect(notify).toHaveBeenCalledWith('Đã phát lệnh L-101: 3 chuyến')
  })

  it('hệ thống soạn lại kế hoạch lúc đang hỏi lại: gửi phiên bản đã xem, bị từ chối thì hiện bản mới', async () => {
    let current = plan
    fakeApi
      .on('GET', '/plans/current', () => current)
      .on('POST', '/plans/current/release', fail('PLAN_CHANGED', 'Kế hoạch vừa thay đổi sau khi bạn mở'))
    const { store, location } = renderScreen(<DispatchPage />, { path: '/dispatch' })
    await userEvent.click(await screen.findByRole('button', { name: 'Phát lệnh (3)' }))

    current = { ...plan, version: 'L-105.1', trips: plan.trips.slice(0, 1) }
    store.dispatch(resourceActions.invalidated({ tags: ['plan'] }))
    expect(await screen.findByRole('button', { name: 'Phát lệnh (1)' })).toBeTruthy()
    const dialog = screen.getByRole('dialog', { name: 'Phát lệnh 3 chuyến?' }) // hộp xác nhận vẫn là bản đã xem
    await userEvent.click(within(dialog).getByRole('button', { name: 'Phát lệnh' }))

    await waitFor(() => expect(notify).toHaveBeenCalledWith('Kế hoạch vừa thay đổi sau khi bạn mở', 'crit'))
    expect(fakeApi.called('POST', '/plans/current/release')[0].headers).toEqual({ 'If-Match': '"L-104.1"' })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(location.current.pathname).toBe('/dispatch')
  })

  it('đổi ưu tiên trên bản đã cũ: báo lỗi và tải lại kế hoạch', async () => {
    const url = `/plans/current/tasks/${plan.trips[0].tasks[0].id}/priority`
    fakeApi.on('GET', '/plans/current', plan).on('PATCH', url, fail('PLAN_CHANGED', 'Kế hoạch vừa thay đổi sau khi bạn mở'))
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    await userEvent.selectOptions(await screen.findByLabelText(`Ưu tiên ${plan.trips[0].tasks[0].id}`), 'NORMAL')

    await waitFor(() => expect(notify).toHaveBeenCalledWith('Kế hoạch vừa thay đổi sau khi bạn mở', 'crit'))
    expect(fakeApi.called('PATCH', url)[0].headers).toEqual({ 'If-Match': '"L-104.1"' })
    await waitFor(() => expect(fakeApi.called('GET', '/plans/current').length).toBeGreaterThan(1))
  })

  it('Quay lại trong hộp xác nhận: không gửi lệnh nào', async () => {
    fakeApi.on('GET', '/plans/current', plan)
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    await userEvent.click(await screen.findByRole('button', { name: 'Phát lệnh (3)' }))
    await userEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(fakeApi.called('POST', '/plans/current/release')).toHaveLength(0)
  })

  it('kế hoạch đã cũ khi phát lệnh (robot vừa đổi trạng thái): báo lỗi, ở lại màn hình và tải lại kế hoạch', async () => {
    fakeApi
      .on('GET', '/plans/current', plan)
      .on('POST', '/plans/current/release', fail('PLAN_STALE', 'Kế hoạch đã cũ, hệ thống vừa lập lại'))
    const { location } = renderScreen(<DispatchPage />, { path: '/dispatch' })
    await userEvent.click(await screen.findByRole('button', { name: 'Phát lệnh (3)' }))
    await userEvent.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Phát lệnh' }))

    await waitFor(() => expect(notify).toHaveBeenCalledWith('Kế hoạch đã cũ, hệ thống vừa lập lại', 'crit'))
    expect(location.current.pathname).toBe('/dispatch')
    await waitFor(() => expect(fakeApi.called('GET', '/plans/current').length).toBeGreaterThan(1))
  })

  it('đơn Khẩn tới sau khi kế hoạch đã chỉnh tay: nhắc đơn nào còn sót, lập lại thì đơn đó vào kế hoạch', async () => {
    const late = { ...queue.items[0], id: 'NV-1007', departmentName: 'Khoa Nhi', priority: 'URGENT' }
    const redone = { ...plan, version: 'L-105.1', waiting: [{ ...late, itemText: '', eta: '17:55', due: null, targets: [] }] }
    fakeApi
      .on('GET', '/plans/current', { ...plan, adjust: 1, auto: true, why: 'Tự soạn vì có đơn mới vào hàng chờ' })
      .on('GET', '/tasks/queue?filter=wait', { ...queue, items: [...queue.items, late], pendingCount: 4 })
      .on('POST', '/plans', redone)
    renderScreen(<DispatchPage />, { path: '/dispatch' })

    const note = await screen.findByRole('status')
    expect(note.textContent).toMatch('1 đơn chưa vào kế hoạch này, có 1 đơn Khẩn: NV-1007 (Khoa Nhi)')
    expect(note.textContent).toMatch('phần chỉnh tay sẽ mất')
    expect(screen.queryByText('Tự soạn sẵn')).toBeNull() // không vừa báo thiếu đơn vừa mời phát lệnh
    await userEvent.click(within(note).getByRole('button', { name: 'Lập lại với đơn mới' }))
    await waitFor(() => expect(screen.queryByRole('status')).toBeNull())
    expect(fakeApi.called('POST', '/plans')).toHaveLength(1)
  })

  it('phát lệnh khi còn đơn Khẩn nằm ngoài kế hoạch: hộp xác nhận nói rõ trước khi gửi', async () => {
    const urgent = { ...queue.items[0], id: 'NV-1007', departmentName: 'Khoa Nhi', priority: 'URGENT' }
    fakeApi
      .on('GET', '/plans/current', { ...plan, adjust: 1 })
      .on('GET', '/tasks/queue?filter=wait', { ...queue, items: [...queue.items, urgent], pendingCount: 4 })
      .on('POST', '/plans/current/release', released)
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    await userEvent.click(await screen.findByRole('button', { name: 'Phát lệnh (3)' }))

    const dialog = screen.getByRole('dialog')
    expect(dialog.textContent).toMatch('1 đơn Khẩn không có trong kế hoạch này: NV-1007 (Khoa Nhi)')
    expect(within(dialog).queryByRole('button', { name: 'Phát lệnh' })).toBeNull()
    await userEvent.click(within(dialog).getByRole('button', { name: 'Vẫn phát lệnh' }))
    await waitFor(() => expect(fakeApi.called('POST', '/plans/current/release')).toHaveLength(1))
  })

  it('mọi đơn ở hàng chờ đều có trong kế hoạch: không nhắc gì', async () => {
    fakeApi.on('GET', '/plans/current', plan)
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    await screen.findByRole('button', { name: 'Phát lệnh (3)' })
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('so với xếp tuần tự: chấm bằng giờ xong, đi nhiều mét hơn không bị coi là thua', async () => {
    const card = (heading) => heading.closest('.card')
    fakeApi.on('GET', '/plans/current', { ...plan, distance: 248, baseDistance: 175, finish: '17:43', baseFinish: '17:45', duration: 291, baseDuration: 424 })
    const first = renderScreen(<DispatchPage />, { path: '/dispatch' })
    const better = card(await screen.findByRole('heading', { name: 'Kế hoạch AI so với xếp tuần tự' }))
    expect(within(better).getByText('Sớm hơn 2 phút 13 giây').closest('div').className).toBe('win')
    expect(better.textContent).toMatch('Cùng 3 đơn này')
    expect(better.textContent).toMatch('Quãng đường 248 m, xếp tuần tự 175 m')
    expect(better.textContent).not.toMatch('Tiết kiệm')
    first.unmount()

    fakeApi.on('GET', '/plans/current', { ...plan, finish: '17:45', baseFinish: '17:43', duration: 424, baseDuration: 384 })
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    const later = card(await screen.findByRole('heading', { name: 'Kế hoạch AI so với xếp tuần tự' }))
    expect(within(later).getByText('Muộn hơn 40 giây').closest('div').className).toBe('')
  })

  it('kế hoạch đã chỉnh tay không còn mang nhãn Tối ưu AI; hạn ngày mai được nói rõ', async () => {
    const [trip, ...others] = plan.trips
    const [task, ...rest] = trip.tasks
    const due = { ...task, deadline: '08:00', deadlineText: '08:00 sáng mai' }
    fakeApi.on('GET', '/plans/current', { ...plan, adjust: 1, trips: [{ ...trip, tasks: [due, ...rest] }, ...others] })
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    const card = (await screen.findByRole('heading', { name: 'Kế hoạch đã chỉnh tay so với xếp tuần tự' })).closest('.card')
    expect(within(card).getByText('AI đề xuất, người đã chỉnh')).toBeTruthy()
    expect(screen.queryByText('Tối ưu AI')).toBeNull()
    expect(screen.getByText(/hạn 08:00 sáng mai · dự kiến/)).toBeTruthy()
  })

  it('Bỏ kế hoạch: gửi lệnh huỷ nháp, nhiệm vụ vẫn ở hàng chờ', async () => {
    let current = plan
    fakeApi
      .on('GET', '/plans/current', () => current)
      .on('DELETE', '/plans/current', () => {
        current = null
        return null
      })
    renderScreen(<DispatchPage />, { path: '/dispatch' })
    await userEvent.click(await screen.findByRole('button', { name: 'Bỏ' }))
    expect(await screen.findByRole('button', { name: 'Lập kế hoạch (3)' })).toBeTruthy()
    expect(notify).toHaveBeenCalledWith('Đã bỏ kế hoạch. Nhiệm vụ vẫn ở hàng chờ.')
  })
})

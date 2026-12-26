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

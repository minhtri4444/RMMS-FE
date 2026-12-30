// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fail, fakeApi } from '../../../test/fakeApi'
import { renderScreen, USERS } from '../../../test/renderScreen'
import openList from '../../../test/fixtures/incidents-open.json'
import detail from '../../../test/fixtures/incident-detail.json'
import { formatDuration } from '../../../utils/format'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { IncidentsPage } = await import('./IncidentsPage')

const proposal = async () => (await screen.findByText('Đề xuất:')).parentElement.textContent

const resolved = { ...detail, status: 'RESOLVED', phase: { key: 'done', label: 'Đã xử lý', tone: 'ok' } }
const allList = { ...openList, filter: 'all', items: [...openList.items, { ...openList.items[0], id: 'SC-099', status: 'RESOLVED', phase: { key: 'done', label: 'Tự đóng', tone: 'ok' } }] }

// SC-100 đổi thành: MED-01 mất mạng giữa chuyến hai khoa, tin cuối cùng là chưa lấy hàng nên hệ thống phải hỏi
const lost = {
  ...detail,
  type: 'DISCONNECTED',
  typeName: 'Mất kết nối',
  robotLabel: 'MED-01',
  decision: {
    ...detail.decision,
    proposal: { action: 'WAIT_CONN', label: 'Chờ robot kết nối lại', target: null, note: null },
    options: [{ action: 'AS_FAULT', label: 'Coi như robot hỏng, xử lý theo B1/B2', disabled: false, disabledReason: null }],
    cargoCheck: {
      pickupName: 'Kho dược',
      canBeAtPickup: true,
      tasks: [
        { id: 'NV-1001', departmentName: 'Khoa ICU', slot: 1, itemName: 'Noradrenaline', quantity: 5, unit: 'ống' },
        { id: 'NV-1002', departmentName: 'Khoa Nội A', slot: 2, itemName: 'Paracetamol', quantity: 20, unit: 'viên' },
      ],
    },
  },
}
const withDecision = (decision) => ({ ...lost, decision: { ...lost.decision, ...decision } })
const sent = () => fakeApi.called('POST', '/incidents/SC-100/actions').map((c) => c.body)
const dialog = async () => within(await screen.findByRole('dialog'))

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

  const walking = {
    ...detail,
    phase: { key: 'human', label: 'Đang giao tay', tone: 'accent' },
    decision: null,
    human: {
      name: 'Trần Thị Mai',
      doing: 'đang tới chỗ robot, lấy hàng trong robot và giao các điểm còn lại bằng tay',
      elapsedSeconds: 34,
      confirm: { label: 'Đã lấy hết hàng và giao tay xong, robot đi bảo trì', after: 'MAINTENANCE', hint: null },
    },
  }

  it('đã cử người: ghi rõ là chưa xong, xác nhận ở bước cuối mới đóng sự cố', async () => {
    fakeApi.on('GET', '/incidents/SC-100', walking).on('POST', '/incidents/SC-100/actions', resolved)
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    const steps = within(await screen.findByRole('region', { name: 'Tiến độ giao tay' }))
    expect(steps.getByText('Chưa xong: đang chờ Trần Thị Mai')).toBeTruthy()
    expect(steps.getByText('Đã cử Trần Thị Mai')).toBeTruthy()
    expect(steps.getByText(formatDuration(34))).toBeTruthy()
    await userEvent.click(steps.getByRole('button', { name: /^Đã lấy hết hàng và giao tay xong/ }))
    await waitFor(() => expect(sent()).toEqual([{ action: 'HUMAN_DONE', after: 'MAINTENANCE' }]))
  })

  it('đã cử người, Supervisor xem: thấy tiến độ, không có nút xác nhận', async () => {
    fakeApi.on('GET', '/incidents/SC-100', walking)
    renderScreen(<IncidentsPage />, { path: '/incidents', user: USERS.supervisor })
    const steps = within(await screen.findByRole('region', { name: 'Tiến độ giao tay' }))
    expect(steps.getByText('Đang chờ Operator xác nhận.')).toBeTruthy()
    expect(steps.queryByRole('button')).toBeNull()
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

  it('robot mất mạng, coi như hỏng: phải trả lời hàng đang ở đâu rồi mới gửi', async () => {
    fakeApi.on('GET', '/incidents/SC-100', lost).on('POST', '/incidents/SC-100/actions', resolved)
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    await userEvent.click(await screen.findByRole('button', { name: /^Coi như robot hỏng/ }))
    const box = await dialog()
    expect(box.getByRole('button', { name: 'Coi như robot hỏng' }).disabled).toBe(true)
    expect(box.queryByRole('checkbox')).toBeNull()

    await userEvent.selectOptions(box.getByLabelText('Robot đã lấy hàng chưa?'), 'Rồi, robot đã lấy hàng')
    expect(box.getByText(/Còn 2 đơn trong robot/)).toBeTruthy()
    await userEvent.click(box.getByRole('checkbox', { name: /Khoa ICU/ }))
    expect(box.getByText(/Còn 1 đơn trong robot/)).toBeTruthy()
    expect(sent()).toEqual([])
    await userEvent.click(box.getByRole('button', { name: 'Coi như robot hỏng' }))
    await waitFor(() => expect(sent()).toEqual([{ action: 'AS_FAULT', cargo: 'ONBOARD', received: ['NV-1001'] }]))
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  })

  it('robot mất mạng chưa lấy hàng: gửi đúng câu trả lời, bỏ các dấu đã chọn trước đó', async () => {
    fakeApi.on('GET', '/incidents/SC-100', lost).on('POST', '/incidents/SC-100/actions', resolved)
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    await userEvent.click(await screen.findByRole('button', { name: /^Coi như robot hỏng/ }))
    const box = await dialog()
    const cargo = box.getByLabelText('Robot đã lấy hàng chưa?')
    await userEvent.selectOptions(cargo, 'Rồi, robot đã lấy hàng')
    await userEvent.click(box.getByRole('checkbox', { name: /Khoa ICU/ }))
    await userEvent.selectOptions(cargo, 'Chưa, hàng còn ở Kho dược')
    await userEvent.click(box.getByRole('button', { name: 'Coi như robot hỏng' }))
    await waitFor(() => expect(sent()).toEqual([{ action: 'AS_FAULT', cargo: 'PICKUP' }]))
  })

  it('hệ thống đề xuất coi như hỏng vì thiếu tin: Chấp nhận cũng phải trả lời, lỗi hiện ngay trong hộp thoại', async () => {
    const proposal = { action: 'AS_FAULT', label: 'Coi như robot hỏng, xử lý theo B1/B2', target: null, note: null }
    fakeApi
      .on('GET', '/incidents/SC-100', withDecision({ proposal, options: [], cargoCheck: { ...lost.decision.cargoCheck, canBeAtPickup: false } }))
      .on('POST', '/incidents/SC-100/actions', fail('ACTION_NOT_ALLOWED', 'Sự cố này đã được xử lý'))
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    await userEvent.click(await screen.findByRole('button', { name: 'Chấp nhận đề xuất' }))
    const box = await dialog()
    expect(box.queryByLabelText('Robot đã lấy hàng chưa?')).toBeNull()
    for (const tick of box.getAllByRole('checkbox')) await userEvent.click(tick)
    expect(box.getByText('Robot hết hàng: không cần cử người giao tay.')).toBeTruthy()
    await userEvent.click(box.getByRole('button', { name: 'Coi như robot hỏng' }))
    expect((await box.findByRole('alert')).textContent).toBe('Sự cố này đã được xử lý')
    expect(sent()).toEqual([{ action: 'AS_FAULT', cargo: 'ONBOARD', received: ['NV-1001', 'NV-1002'] }])
  })

  it('robot còn mạng: cảm biến đã cho biết hàng ở đâu nên không hỏi', async () => {
    fakeApi.on('GET', '/incidents/SC-100', withDecision({ cargoCheck: null })).on('POST', '/incidents/SC-100/actions', resolved)
    renderScreen(<IncidentsPage />, { path: '/incidents' })
    await userEvent.click(await screen.findByRole('button', { name: /^Coi như robot hỏng/ }))
    await waitFor(() => expect(sent()).toEqual([{ action: 'AS_FAULT' }]))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('mở thẳng một sự cố qua đường dẫn ?id=', async () => {
    renderScreen(<IncidentsPage />, { path: '/incidents?id=SC-100' })
    expect(await proposal()).toBe('Đề xuất: Gửi robot đi bảo trì')
    expect(fakeApi.called('GET', '/incidents/SC-100').length).toBeGreaterThan(0)
  })
})

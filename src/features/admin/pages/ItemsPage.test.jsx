// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, fail } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import itemsFixture from '../../../test/fixtures/items.json'
import missionTypes from '../../../test/fixtures/mission-types.json'
import robotTypes from '../../../test/fixtures/robot-types.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { ItemsPage } = await import('./ItemsPage')

const ADMIN = { id: 'u-admin', username: 'Admin12345', fullName: 'Nguyễn Quốc Bảo', role: 'ADMIN', floor: null }
const IBU = { ...itemsFixture.items[0], code: 'TH-IBU', name: 'Ibuprofen 400 mg' }
let on
let off

beforeEach(() => {
  fakeApi.reset()
  notify.mockClear()
  on = structuredClone(itemsFixture.items)
  off = []
  fakeApi
    .on('GET', '/items', () => ({ ...itemsFixture, items: on }))
    .on('GET', '/items?active=false', () => ({ ...itemsFixture, items: off }))
    .on('GET', '/mission-types', missionTypes)
    .on('GET', '/robot-types', robotTypes)
})
const show = () => renderScreen(<ItemsPage />, { user: ADMIN, path: '/admin/items' })
const rowOf = async (code) => (await screen.findByText(code)).closest('tr')

// Admin → Danh mục hàng (F-14): thêm, sửa, tắt, bật mặt hàng.
describe('ItemsPage', () => {
  it('thêm mặt hàng: gửi đúng mã viết hoa, loại nhiệm vụ, số lượng; bảng có dòng mới', async () => {
    fakeApi.on('POST', '/items', () => {
      on = [...on, IBU]
      return { item: IBU, active: true, changed: true }
    })
    show()
    await screen.findByText('TH-PARA')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm mặt hàng' }))
    const box = within(screen.getByRole('dialog'))
    await userEvent.type(box.getByLabelText('Mã mặt hàng'), 'th-ibu')
    await userEvent.selectOptions(box.getByLabelText('Loại nhiệm vụ'), 'MEDICINE_DELIVERY')
    await userEvent.type(box.getByLabelText('Tên mặt hàng'), 'Ibuprofen 400 mg')
    await userEvent.type(box.getByLabelText('Đơn vị tính'), 'hộp')
    await userEvent.type(box.getByLabelText('Khối lượng một đơn vị (kg)'), '0.1')
    await userEvent.type(box.getByLabelText('Số lượng tối đa mỗi ngăn'), '30')
    await userEvent.click(box.getByRole('button', { name: 'Thêm mặt hàng' }))

    expect(await rowOf('TH-IBU')).toBeTruthy()
    expect(fakeApi.called('POST', '/items')[0].body).toEqual({ code: 'TH-IBU', missionType: 'MEDICINE_DELIVERY', name: 'Ibuprofen 400 mg', unit: 'hộp', kg: 0.1, capPerSlot: 30, pack: '', limitedBy: '' })
    expect(notify).toHaveBeenCalledWith('Đã thêm “Ibuprofen 400 mg”, Operator đặt được ngay')
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('mã đã có: hộp giữ nguyên, hiện đúng câu backend trả về', async () => {
    fakeApi.on('POST', '/items', fail('ITEMS_DUPLICATE_CODE', 'Mã mặt hàng đã tồn tại'))
    show()
    await screen.findByText('TH-PARA')
    await userEvent.click(screen.getByRole('button', { name: 'Thêm mặt hàng' }))
    const box = within(screen.getByRole('dialog'))
    await userEvent.type(box.getByLabelText('Mã mặt hàng'), 'TH-PARA')
    await userEvent.click(box.getByRole('button', { name: 'Thêm mặt hàng' }))
    expect(await box.findByText('Mã mặt hàng đã tồn tại')).toBeTruthy()
  })

  it('tắt rồi bật lại: dòng vẫn còn trong bảng của Admin, ghi “Đang tắt”', async () => {
    fakeApi.on('PATCH', '/items/TH-PARA/status', ({ active }) => {
      const item = [...on, ...off].find((i) => i.code === 'TH-PARA')
      on = active ? [item, ...on] : on.filter((i) => i !== item)
      off = active ? [] : [item]
      return { item, active, changed: true }
    })
    show()
    await userEvent.click(within(await rowOf('TH-PARA')).getByRole('button', { name: 'Tắt' }))
    await waitFor(async () => expect(within(await rowOf('TH-PARA')).getByText('Đang tắt')).toBeTruthy())
    expect(notify).toHaveBeenCalledWith('Đã tắt “Paracetamol 500 mg”. Đơn đã tạo vẫn giao bình thường')
    await userEvent.click(within(await rowOf('TH-PARA')).getByRole('button', { name: 'Bật' }))
    await waitFor(async () => expect(within(await rowOf('TH-PARA')).queryByText('Đang tắt')).toBeNull())
    expect(fakeApi.called('PATCH', '/items/TH-PARA/status').map((c) => c.body)).toEqual([{ active: false }, { active: true }])
  })

  it('sửa: mã và loại nhiệm vụ không nhập lại được', async () => {
    fakeApi.on('PUT', '/items/TH-PARA', { item: on[0], active: true, changed: true })
    show()
    await userEvent.click(within(await rowOf('TH-PARA')).getByRole('button', { name: 'Sửa' }))
    const box = within(screen.getByRole('dialog'))
    expect(box.queryByLabelText('Mã mặt hàng')).toBeNull()
    await userEvent.click(box.getByRole('button', { name: 'Lưu' }))
    await waitFor(() => expect(notify).toHaveBeenCalledWith('Đã lưu mặt hàng'))
    expect(fakeApi.called('PUT', '/items/TH-PARA')[0].body).not.toHaveProperty('missionType')
  })
})

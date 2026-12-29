// @vitest-environment jsdom
import { beforeEach, expect, it, vi } from 'vitest'
import { fireEvent, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { fakeApi, fail } from '../../../test/fakeApi'
import { renderScreen } from '../../../test/renderScreen'
import items from '../../../test/fixtures/items.json'
import missionTypes from '../../../test/fixtures/mission-types.json'

vi.mock('../../../services/api/apiClient', async () => (await import('../../../test/fakeApi')).apiClientMock)
const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../../../utils/notify', () => ({ notify, setNotifyNavigator: vi.fn() }))

const { SingleRequestForm } = await import('./SingleRequestForm')

const departments = { items: [{ code: 'F2-ICU', name: 'Hồi sức tích cực', floor: 'F2', floorName: 'Tầng 2', kind: 'DEPT' }] }
const preview = { valid: true, itemName: 'NaCl', unit: 'chai', capPerSlot: 10, pickupName: 'Phòng thuốc', parts: [{ quantity: 10, weightKg: 5 }] }
const made = (code) => ({ requestCode: code, tasks: [{ id: 'NV-1' }] })
const sent = () => fakeApi.called('POST', '/requests')
const keyOf = (call) => call.headers['Idempotency-Key']
const create = () => screen.findByRole('button', { name: 'Tạo 1 nhiệm vụ' })

beforeEach(() => {
  fakeApi.reset()
  notify.mockClear()
  fakeApi.on('GET', '/items', items).on('GET', '/mission-types', missionTypes).on('GET', '/locations?kind=DEPT', departments).on('POST', '/requests/preview', preview)
})

it('mạng rớt rồi bấm lại cùng form: gửi cùng một mã; tạo xong thì lần sau là mã mới', async () => {
  fakeApi.on('POST', '/requests', fail('NETWORK_ERROR', 'Mất kết nối', 0))
  renderScreen(<SingleRequestForm />)
  await userEvent.click(await create())
  await waitFor(() => expect(notify).toHaveBeenCalledWith('Mất kết nối', 'crit'))

  fakeApi.on('POST', '/requests', made('YC-1'))
  await userEvent.click(await create())
  expect(await screen.findByText(/YC-1/)).toBeTruthy()
  await userEvent.click(await create())
  await waitFor(() => expect(sent()).toHaveLength(3))
  const keys = sent().map(keyOf)
  expect(keys[0]).toBeTruthy()
  expect(keys[1]).toBe(keys[0])
  expect(keys[2]).not.toBe(keys[0])
  expect(sent()[0].body).not.toHaveProperty('key')
})

it('đơn giống hệt vừa tạo: hỏi lại, bấm Vẫn tạo đơn mới mới gửi xác nhận', async () => {
  fakeApi.on('POST', '/requests', (body) => (body.confirmDuplicate ? made('YC-2') : fail('REQUEST_DUPLICATE', 'Đơn giống hệt vừa được tạo lúc 09:12 (YC-1).')()))
  renderScreen(<SingleRequestForm />)
  await userEvent.click(await create())
  expect((await screen.findByRole('alert')).textContent).toMatch('YC-1')
  expect((await create()).disabled).toBe(true)

  await userEvent.click(screen.getByRole('button', { name: 'Vẫn tạo đơn mới' }))
  expect(await screen.findByText(/YC-2/)).toBeTruthy()
  expect(screen.queryByRole('alert')).toBeNull()
  expect(sent()).toHaveLength(2)
})

it('gõ giờ đã qua trong hôm nay: nói rõ là ngày mai trước khi tạo', async () => {
  fakeApi.on('POST', '/requests/preview', (body) => ({ ...preview, deadline: body.deadline || null, deadlineText: body.deadline ? (body.deadline < '23:11' ? `${body.deadline} sáng mai` : body.deadline) : null }))
  renderScreen(<SingleRequestForm />)
  await create()
  const time = screen.getByLabelText(/Hạn giao/)
  fireEvent.change(time, { target: { value: '08:00' } })
  expect(await screen.findByText('Hiểu là 08:00 sáng mai')).toBeTruthy()
  fireEvent.change(time, { target: { value: '23:30' } })
  expect(screen.queryByText(/Hiểu là/)).toBeNull()
  await waitFor(() => expect(fakeApi.called('POST', '/requests/preview').at(-1).body.deadline).toBe('23:30'))
  expect(screen.queryByText(/Hiểu là/)).toBeNull()
})

it('gõ thừa số 0 thành đơn rất lớn: hỏi lại trước khi tạo, sửa số lượng thì thôi hỏi', async () => {
  const parts = (n) => Array.from({ length: n }, () => ({ quantity: 10, weightKg: 5 }))
  fakeApi.on('POST', '/requests/preview', (body) => ({ ...preview, parts: parts(Math.ceil(body.quantity / 10)) })).on('POST', '/requests', made('YC-9'))
  renderScreen(<SingleRequestForm />)
  await create()
  const quantity = screen.getByLabelText(/Số lượng/)
  fireEvent.change(quantity, { target: { value: '110' } })
  await userEvent.click(await screen.findByRole('button', { name: 'Tạo 11 nhiệm vụ' }))
  expect(screen.getByRole('alert').textContent).toMatch('tách thành 11 nhiệm vụ')
  expect(sent()).toHaveLength(0)

  fireEvent.change(quantity, { target: { value: '100' } })
  expect(screen.queryByRole('alert')).toBeNull()
  await userEvent.click(await screen.findByRole('button', { name: 'Tạo 10 nhiệm vụ' }))
  expect(await screen.findByText(/YC-9/)).toBeTruthy()

  fireEvent.change(quantity, { target: { value: '110' } })
  await userEvent.click(await screen.findByRole('button', { name: 'Tạo 11 nhiệm vụ' }))
  await userEvent.click(screen.getByRole('button', { name: 'Vẫn tạo 11 nhiệm vụ' }))
  await waitFor(() => expect(sent()).toHaveLength(2))
})

it('mẫu xét nghiệm chỉ chọn được phòng xét nghiệm, đổi lại loại khác thì có đủ các khoa', async () => {
  const lab = { code: 'F2-LAB', name: 'Phòng xét nghiệm', floor: 'F2', floorName: 'Tầng 2', kind: 'DEPT' }
  fakeApi.on('GET', '/locations?kind=DEPT', { items: [...departments.items, lab] })
  renderScreen(<SingleRequestForm />)
  await create()
  const names = () => [...screen.getByLabelText('Khoa nhận').options].map((o) => o.textContent)
  expect(names()).toEqual(['Hồi sức tích cực', 'Phòng xét nghiệm'])
  await userEvent.selectOptions(screen.getByLabelText('Loại nhiệm vụ'), 'SPECIMEN_TRANSPORT')
  expect(names()).toEqual(['Phòng xét nghiệm'])
  await waitFor(() => expect(fakeApi.called('POST', '/requests/preview').at(-1).body.department).toBe('F2-LAB'))
  await userEvent.selectOptions(screen.getByLabelText('Loại nhiệm vụ'), 'SUPPLY_DELIVERY')
  expect(names()).toHaveLength(2)
})

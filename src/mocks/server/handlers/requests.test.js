// @vitest-environment jsdom
import { expect, it } from 'vitest'

document.body.innerHTML = '<div id="toasts"></div>' // engine mô phỏng ghi thông báo vào đây ngay khi nạp
const { mockRequest } = await import('../index')
const { tokenFor } = await import('../session')
const { S } = await import('../simulation')

const by = (role) => tokenFor(S.users.find((u) => u.role === role && u.active && !u.mustChange && (role !== 'op' || u.floor === 'F2')))
const call = (method, url, data, { role = 'op', key } = {}) =>
  mockRequest({ method, url, data, token: by(role), headers: key ? { 'Idempotency-Key': key } : {} })
const form = { department: 'F2-ICU', itemCode: 'TH-NORA', quantity: 4, priority: 'NORMAL' }

it('mock: gửi lại cùng form trả đơn cũ, form khác giống hệt thì hỏi lại', async () => {
  const first = await call('POST', '/requests', form, { key: 'a' })
  const count = S.tasks.length
  expect((await call('POST', '/requests', form, { key: 'a' })).requestCode).toBe(first.requestCode)
  await expect(call('POST', '/requests', form, { key: 'b' })).rejects.toMatchObject({ status: 409, code: 'REQUEST_DUPLICATE' })
  expect(S.tasks.length).toBe(count)
  const second = await call('POST', '/requests', { ...form, confirmDuplicate: true }, { key: 'b' })
  expect(second.requestCode).not.toBe(first.requestCode)
})

it('mock: nhập lại file cũ thì hỏi, chọn chỉ tạo dòng mới hoặc tạo lại', async () => {
  const open = () => call('POST', '/imports/sample')
  const first = await open()
  expect(first.summary).toMatchObject({ imported: 0, newTasks: first.summary.tasks })
  await call('POST', `/imports/${first.id}/commit`)
  const count = S.tasks.length

  const again = await open()
  expect(again.summary).toMatchObject({ imported: again.summary.valid, newTasks: 0 })
  expect(again.rows.find((r) => r.valid).imported.fileName).toBe('yeu-cau-mau-khoa.xlsx')
  const refused = { status: 409, code: 'IMPORT_DUPLICATE' }
  await expect(call('POST', `/imports/${again.id}/commit`)).rejects.toMatchObject(refused)
  await expect(call('POST', `/imports/${again.id}/commit`, { includeImported: false })).rejects.toMatchObject(refused) // không còn dòng nào mới
  expect(S.tasks.length).toBe(count)

  const more = await call('POST', `/imports/${again.id}/commit`, { includeImported: true })
  expect(more).toMatchObject({ skipped: 0, tasks: first.summary.tasks })
  expect(S.tasks.length).toBe(count + more.tasks)
})

it('mock: tầng bảo trì thì không lập được kế hoạch', async () => {
  await call('POST', '/floors/F2/maintenance', { enabled: true }, { role: 'admin' })
  await expect(call('POST', '/plans')).rejects.toMatchObject({ status: 409, code: 'FLOOR_MAINTENANCE' })
  await call('POST', '/floors/F2/maintenance', { enabled: false }, { role: 'admin' })
  expect((await call('POST', '/plans')).trips.length).toBeGreaterThan(0)
})

it('mock: xe gom rác không đặt được trạm ở Phòng thuốc', async () => {
  const robot = { id: 'WASTE-77', type: 'WASTE_CART', floor: 'F2' }
  await expect(call('POST', '/robots', { ...robot, home: 'F2-CS-PH' }, { role: 'admin' })).rejects.toMatchObject({ code: 'ROBOTS_HOME_INVALID' })
  await expect(call('POST', '/robots', { ...robot, id: 'MED-77', type: 'MED_CART', home: 'F2-CS-WS' }, { role: 'admin' })).rejects.toMatchObject({ code: 'ROBOTS_HOME_INVALID' })
  expect((await call('POST', '/robots', { ...robot, home: 'F2-CS-WS' }, { role: 'admin' })).id ?? 'ok').toBeTruthy()
})

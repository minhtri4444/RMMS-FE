// @vitest-environment jsdom
import { expect, it } from 'vitest'

document.body.innerHTML = '<div id="toasts"></div>' // engine mô phỏng ghi thông báo vào đây ngay khi nạp
const { mockRequest } = await import('../index')
const { tokenFor } = await import('../session')
const { S, sim, tick } = await import('../simulation')

const operator = S.users.find((u) => u.role === 'op' && u.active && !u.mustChange && u.floor === 'F2')
const call = (method, url, data) => mockRequest({ method, url, data, token: tokenFor(operator), headers: {} })
const send = (id, command) => call('POST', `/robots/${id}/commands`, { command })
const shown = async (id) => (await call('GET', '/robots')).robots.find((r) => r.id === id)

async function dispatch() {
  await call('POST', '/requests', { department: 'F2-ICU', itemCode: 'TH-NORA', quantity: 5, priority: 'URGENT' })
  const plan = await call('POST', '/plans')
  await call('POST', '/plans/current/release', undefined)
  return S.robots.find((r) => r.id === plan.trips[0].robotId)
}

it('mock: dừng khẩn thì robot đứng yên và giữ chuyến, chạy tiếp thì đi nốt chuyến đó', async () => {
  const r = await dispatch()
  tick(1)
  const trip = r.tripId
  await send(r.id, 'STOP')
  expect(await shown(r.id)).toMatchObject({ operatorStopped: true, displayState: 'fault', stateLabel: 'Dừng khẩn', tripId: trip })

  const at = [r.x, r.y]
  for (let i = 0; i < 30; i++) tick(1)
  expect([r.x, r.y]).toEqual(at)

  await send(r.id, 'RESUME')
  expect(await shown(r.id)).toMatchObject({ operatorStopped: false, displayState: 'moving', tripId: trip })
  tick(1)
  expect([r.x, r.y]).not.toEqual(at)

  // Robot hỏng thật (không có xe thay nên sự cố còn mở) thì không cho chạy tiếp bằng nút này
  S.sim.noSpare = true
  await send(r.id, 'STOP')
  sim.simFault({ id: r.id })
  expect(await shown(r.id)).toMatchObject({ operatorStopped: false, stateLabel: 'Báo lỗi' })
  await expect(send(r.id, 'RESUME')).rejects.toMatchObject({ status: 409, code: 'ROBOTS_OPEN_INCIDENT' })
})

it('mock: sai lệnh, khác tầng hoặc mất kết nối thì từ chối giống backend', async () => {
  await expect(send('MED-01', 'MOVE')).rejects.toMatchObject({ status: 400, code: 'VALIDATION' })
  const other = S.robots.find((x) => x.floor !== 'F2')
  await expect(send(other.id, 'STOP')).rejects.toMatchObject({ status: 403, code: 'FLOOR_FORBIDDEN' })
  const off = S.robots.find((x) => x.floor === 'F2' && !x.tripId)
  off.connected = false
  await expect(send(off.id, 'STOP')).rejects.toMatchObject({ status: 409, code: 'ROBOTS_OFFLINE' })
})

it('mock: ngừng dùng rồi dùng lại: robot về đội, chờ kết nối, giữ ghi chú; mã đã ngừng không đăng ký mới được', async () => {
  const admin = S.users.find((u) => u.role === 'admin')
  const ask = (method, url, data) => mockRequest({ method, url, data, token: tokenFor(admin), headers: {} })
  const body = { id: 'MED-77', type: 'MED_CART', floor: 'F2', home: 'F2-CS-PH', note: 'Giữ lại' }
  await ask('POST', '/robots', body)
  await expect(ask('POST', '/robots/MED-77/restore')).rejects.toMatchObject({ status: 409, code: 'ROBOTS_NOT_RETIRED' })
  await ask('DELETE', '/robots/MED-77')
  expect(S.logs.at(-1)).toMatchObject({ act: 'Ngừng dùng robot' })
  await expect(ask('POST', '/robots', body)).rejects.toMatchObject({ status: 409, code: 'ROBOTS_CODE_RETIRED' })

  const { robot } = await ask('POST', '/robots/MED-77/restore')
  expect(robot).toMatchObject({ id: 'MED-77', floor: 'F2', displayState: 'waiting', note: 'Giữ lại' })
  expect((await ask('GET', '/robots')).retired.map((x) => x.id)).not.toContain('MED-77')
})

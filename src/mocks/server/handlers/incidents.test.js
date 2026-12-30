// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'

document.body.innerHTML = '<div id="toasts"></div>' // engine mô phỏng ghi thông báo vào đây ngay khi nạp
const { mockRequest } = await import('../index')
const { tokenFor } = await import('../session')
const { S } = await import('../simulation')

// Bản web chạy không cần backend phải hỏi và ghi hàng giống backend thật.
const operator = S.users.find((u) => u.role === 'op' && u.active && !u.mustChange)
const call = (method, url, data) => mockRequest({ method, url, data, token: tokenFor(operator) })
const lose = async () => {
  const { incidentId } = await call('POST', '/dev/scenarios', { code: 'B5' })
  return call('GET', `/incidents/${incidentId}`)
}
const act = (id, body) => call('POST', `/incidents/${id}/actions`, body)
const statusOf = (id) => S.tasks.find((t) => t.id === id).status

describe('mock: robot mất mạng, coi như hỏng', () => {
  it('chưa trả lời hàng ở đâu thì không nhận; đơn khoa đã nhận không phải giao tay lại', async () => {
    const incident = await lose()
    const { tasks } = incident.decision.cargoCheck
    expect(tasks.map((t) => t.id)).toEqual(incident.remaining.map((t) => t.id))
    await expect(act(incident.id, { action: 'AS_FAULT' })).rejects.toMatchObject({ status: 400, code: 'VALIDATION' })
    await expect(act(incident.id, { action: 'AS_FAULT', cargo: 'ONBOARD', received: ['NV-0'] })).rejects.toMatchObject({ status: 400 })
    expect(tasks.map((t) => statusOf(t.id))).not.toContain('completed')

    const [first, ...rest] = tasks.map((t) => t.id)
    const answered = (await act(incident.id, { action: 'AS_FAULT', cargo: 'ONBOARD', received: [first] })).incident
    expect(statusOf(first)).toBe('completed')
    expect(answered.remaining.map((t) => t.id)).toEqual(rest)
    expect(answered.decision.proposal.action).toBe(rest.length ? 'HUMAN' : 'MAINTENANCE')
    expect(answered.decision.cargoCheck).toBeNull()
  })

  it('khoa nào cũng nhận rồi thì không cử ai, chỉ còn đưa robot đi bảo trì', async () => {
    const incident = await lose()
    const received = incident.decision.cargoCheck.tasks.map((t) => t.id)
    const answered = (await act(incident.id, { action: 'AS_FAULT', cargo: 'ONBOARD', received })).incident
    expect(answered.remaining).toEqual([])
    expect(answered.decision.proposal.action).toBe('MAINTENANCE')
  })
})

describe('mock: robot bị chặn, tự xử lý không được', () => {
  it('đường đã thông thì robot chạy tiếp, giữ nguyên chuyến; mất mạng thì chưa cho bấm', async () => {
    const { incidentId } = await call('POST', '/dev/scenarios', { code: 'B3F' })
    const incident = S.incidents.find((i) => i.id === incidentId)
    const robot = S.robots.find((r) => r.id === incident.robotId)
    const { tripId } = robot
    await expect(act(incidentId, { action: 'RESUME' })).rejects.toMatchObject({ status: 409, code: 'ACTION_NOT_ALLOWED' }) // robot còn đang tự xử lý
    // Như lúc robot đã thử đủ 3 lần, hàng đang trên robot
    Object.assign(incident, { phase: 'decide', selfFailed: true, cargo: 'onboard', proposal: { action: 'HUMAN' } })
    Object.assign(robot, { state: 'fault', selfFix: null })
    const resume = async () => (await call('GET', `/incidents/${incidentId}`)).decision.options.find((o) => o.action === 'RESUME')

    robot.connected = false
    expect(await resume()).toMatchObject({ disabled: true })
    await expect(act(incidentId, { action: 'RESUME' })).rejects.toMatchObject({ status: 409, code: 'ROBOTS_OFFLINE' })
    robot.connected = true
    expect(await resume()).toMatchObject({ label: 'Đường đã thông, cho robot chạy tiếp', disabled: false })

    const done = (await act(incidentId, { action: 'RESUME' })).incident
    expect(done.resolution.text).toBe(`Operator xác nhận đã gỡ vật cản trên đường, ${robot.id} tiếp tục chuyến`)
    expect(robot).toMatchObject({ state: 'moving', tripId })
  })
})

it('mock: chỉ cử được người cùng tầng với robot hỏng', async () => {
  const { incidentId } = await call('POST', '/dev/scenarios', { code: 'B2' })
  const incident = await call('GET', `/incidents/${incidentId}`)
  const { floor } = S.robots.find((r) => r.id === incident.robotId)
  const names = incident.decision.operators.map((o) => o.name)
  expect(names).toEqual(S.users.filter((u) => u.role === 'op' && u.active && u.floor === floor).map((u) => u.name))
  expect(names.length).toBeGreaterThan(0)
})

describe('mock: sự cố của cả hệ thống', () => {
  it.each([
    ['E3', 'thuật toán dự phòng'],
    ['E1', 'robot rảnh đầu tiên'],
    ['E4', 'robot tự nối lại'], // để cuối: mọi robot mô phỏng mất kết nối
  ])('%s không bảo đưa robot đi bảo trì', async (code, expected) => {
    const { incidentId } = await call('POST', '/dev/scenarios', { code })
    const { why } = (await call('GET', `/incidents/${incidentId}`)).decision
    expect(why).toContain(expected)
    expect(why).not.toContain('bảo trì')
  })
})

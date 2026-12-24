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

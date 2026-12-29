// @vitest-environment jsdom
import { expect, it } from 'vitest'

document.body.innerHTML = '<div id="toasts"></div>' // engine mô phỏng ghi thông báo vào đây ngay khi nạp
const { mockRequest } = await import('../index')
const { tokenFor } = await import('../session')
const { S } = await import('../simulation')

const supervisor = S.users.find((u) => u.role === 'sup' && u.active && !u.mustChange)
const get = (url) => mockRequest({ method: 'GET', url, token: tokenFor(supervisor), headers: {} })
const rowOf = async (id) => (await get('/reports/robot-performance?floor=all')).robots.find((r) => r.id === id)

it('mock: đơn người giao tay không tính là robot làm xong, và kéo điểm robot xuống', async () => {
  const task = S.tasks.find((t) => t.status === 'completed' && t.robotId)
  const before = await rowOf(task.robotId)
  task.byHuman = 'Trần Thị Mai'
  const after = await rowOf(task.robotId)
  delete task.byHuman

  expect(after).toMatchObject({ done: before.done - 1, byHuman: before.byHuman + 1, failed: before.failed })
  expect(after.completion).toBeLessThan(before.completion)
  expect(after.score).toBeLessThan(before.score)
})

it('mock: báo cáo cộng thời gian chạy của từng ngày, không còn số "tiết kiệm mét"', async () => {
  const day = (n) => new Date(Date.UTC(2026, 9, n)).toISOString().slice(0, 10)
  const r = await get(`/reports/operations?from=${day(6)}&to=${day(12)}`)
  expect(r.days).toHaveLength(7)
  expect(r.totals.plans.duration).toBe(r.days.reduce((a, d) => a + d.plans.duration, 0))
  expect(r.totals.plans.saving).toBeCloseTo(1 - r.totals.plans.duration / r.totals.plans.baseDuration)
  expect(r.totals).not.toHaveProperty('save')
})

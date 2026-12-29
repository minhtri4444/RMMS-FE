// @vitest-environment jsdom
import { expect, it } from 'vitest'

document.body.innerHTML = '<div id="toasts"></div>' // engine mô phỏng ghi thông báo vào đây ngay khi nạp
const { mockRequest } = await import('../index')
const { tokenFor } = await import('../session')
const { S } = await import('../simulation')

const operator = S.users.find((u) => u.role === 'op' && u.active && !u.mustChange)
const call = (method, url, data, version) =>
  mockRequest({ method, url, data, token: tokenFor(operator), headers: version ? { 'If-Match': `"${version}"` } : {} })
const changed = { status: 409, code: 'PLAN_CHANGED' }

it('mock: lịch sử điều phối ghi rõ lô có đơn người giao tay', async () => {
  const resultOf = async (id) => (await call('GET', '/plans')).items.find((b) => b.id === id).result
  const task = S.tasks.find((t) => t.status === 'completed' && S.batches.some((b) => b.id === t.batchId))
  const before = await resultOf(task.batchId)
  expect(before).toContain('hoàn thành')
  task.byHuman = 'Trần Thị Mai'
  expect(await resultOf(task.batchId)).toBe(before.replace('hoàn thành', 'hoàn thành · 1 người giao tay'))
  delete task.byHuman
})

it('mock: đơn mới tự vào bản nháp chưa sửa; bản đã chỉnh tay thì giữ nguyên', async () => {
  const order = { department: 'F2-ICU', itemCode: 'TH-NORA', quantity: 5, priority: 'URGENT' }
  const known = (plan) => [...plan.trips.flatMap((t) => t.tasks), ...plan.waiting].map((t) => t.id)
  await call('POST', '/requests', order)
  await call('POST', '/plans')

  const added = (await call('POST', '/requests', order)).tasks[0].id
  const plan = await call('GET', '/plans/current')
  expect(known(plan)).toContain(added)
  expect(plan.why).toBe('Tự soạn vì có đơn mới vào hàng chờ')

  const task = plan.trips[0].tasks[0]
  const edited = await call('PATCH', `/plans/current/tasks/${task.id}/priority`, { priority: 'HIGH' }, plan.version)
  const later = (await call('POST', '/requests', order)).tasks[0].id
  const kept = await call('GET', '/plans/current')
  expect(kept.version).toBe(edited.version)
  expect(known(kept)).not.toContain(later)
})

it('mock: so với xếp tuần tự trên cùng số đơn, và lô đã phát giữ lại số đó', async () => {
  const plan = await call('POST', '/plans')
  expect(plan.duration).toBeGreaterThan(0)
  expect(plan.baseDuration).toBeGreaterThan(0)
  expect(plan.baseFinish).toMatch(/^\d\d:\d\d$/)
  const { batch } = await call('POST', '/plans/current/release', undefined, plan.version)
  expect(batch).toMatchObject({ duration: plan.duration, baseDuration: plan.baseDuration, distance: plan.distance, baseDistance: plan.baseDistance })
})

it('mock: kế hoạch soạn lại hoặc vừa sửa thì phiên bản cũ bị từ chối, không phát lệnh nào', async () => {
  await call('POST', '/requests', { department: 'F2-ICU', itemCode: 'TH-NORA', quantity: 5, priority: 'URGENT' })
  const seen = await call('POST', '/plans')
  const fresh = await call('POST', '/plans')
  expect(fresh.version).not.toBe(seen.version)

  const batches = S.batches.length
  await expect(call('POST', '/plans/current/release', undefined, seen.version)).rejects.toMatchObject(changed)
  await expect(call('DELETE', '/plans/current', undefined, seen.version)).rejects.toMatchObject(changed)
  expect(S.batches.length).toBe(batches)

  const task = fresh.trips[0].tasks[0]
  const edited = await call('PATCH', `/plans/current/tasks/${task.id}/priority`, { priority: 'HIGH' }, fresh.version)
  expect(edited.version).not.toBe(fresh.version)
  await expect(call('PATCH', `/plans/current/tasks/${task.id}`, { robotId: null }, fresh.version)).rejects.toMatchObject(changed)

  await call('POST', '/plans/current/release', undefined, edited.version)
  expect(S.batches.length).toBe(batches + 1)
})

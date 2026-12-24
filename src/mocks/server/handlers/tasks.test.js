// @vitest-environment jsdom
import { expect, it } from 'vitest'

document.body.innerHTML = '<div id="toasts"></div>' // engine mô phỏng ghi thông báo vào đây ngay khi nạp
const { mockRequest } = await import('../index')
const { tokenFor } = await import('../session')
const { S } = await import('../simulation')

const operator = S.users.find((u) => u.role === 'op' && u.active && !u.mustChange)
const call = (method, url, data) => mockRequest({ method, url, data, token: tokenFor(operator) })

it('mock: đơn Khẩn mới đứng trên đơn Cao đã chờ lâu, dù điểm thấp hơn', async () => {
  const create = async (priority) => {
    const { tasks } = await call('POST', '/requests', { department: 'F2-ICU', itemCode: 'TH-NORA', quantity: 5, priority })
    return tasks[0].id
  }
  const old = await create('HIGH')
  Object.assign(S.tasks.find((t) => t.id === old), { createdT: S.simT - 3 * 3600, deadline: '00:01' })
  const urgent = await create('URGENT')

  const { items } = await call('GET', '/tasks/queue?filter=wait')
  const waiting = items.filter((t) => [old, urgent].includes(t.id))
  expect(waiting.map((t) => t.id)).toEqual([urgent, old])
  expect(waiting[0].score.total).toBeLessThan(waiting[1].score.total)
})

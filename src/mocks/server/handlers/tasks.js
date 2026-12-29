import * as sim from '../simulation'
import { route } from '../router'
import { bad, notFound, conflict, forbidden } from '../errors'
import { historyTaskDto, taskDto, timelineDto } from '../dto'
import { invalidate } from '../realtime'
import { includeNew, replanIfNeeded } from '../draft'
import { hasToday } from '../days'

const { S } = sim
const get = (id) => {
  const t = sim.task(id)
  if (!t) throw notFound('Nhiệm vụ không còn')
  return t
}

route('GET', '/tasks/queue', ({ query }) =>
  sim.inFloor(() => {
    const pool = S.tasks.filter((t) => sim.isWait(t) || sim.isRun(t) || sim.isFailOpen(t))
    const groups = [
      ['all', 'Tất cả', pool],
      ['wait', 'Chờ điều phối', pool.filter(sim.isWait)],
      ['run', 'Đang thực hiện', pool.filter(sim.isRun)],
      ['fail', 'Giao không thành công', pool.filter(sim.isFailOpen)],
      ...sim.batchTypes().map((k) => [k, sim.MTYPE[k].name, pool.filter((t) => t.type === k)]),
    ]
    const cur = groups.find((g) => g[0] === query.filter) || groups[0]
    const order = (t) => (sim.isWait(t) ? 0 : sim.isFailOpen(t) ? 1 : 2)
    const urgent = (t) => (t.priority === 'URGENT' ? 1 : 0) // đơn Khẩn luôn đứng đầu hàng chờ (BR-09)
    const rows = [...cur[2]].sort(
      (a, b) =>
        order(a) - order(b) || (sim.isWait(a) ? urgent(b) - urgent(a) || sim.score(b) - sim.score(a) : (a.relT || 0) - (b.relT || 0)),
    )
    const T = sim.todayStats()
    return {
      filter: cur[0],
      filters: groups.map(([key, label, list]) => ({ key, label, count: list.length })),
      items: rows.map(taskDto),
      stats: {
        waiting: T.queue.length,
        oldestWaitSeconds: T.queue.length ? Math.max(...T.queue.map((t) => S.simT - t.createdT)) : 0,
        running: T.run.length,
        overdue: T.overdue.length,
        failedOpen: pool.filter(sim.isFailOpen).length,
      },
      pendingCount: S.tasks.filter(sim.isWait).length,
    }
  }),
)

// SC-19 (pgMHist) với view=history; không có view là danh sách của docs/02
route('GET', '/tasks', ({ query, user }) =>
  sim.inFloor(() => {
    const mine = (t) => !(user.role === 'op' && user.floor) || t.floor === user.floor
    const text = (query.q || '').trim().toLowerCase()
    const found = (t) => !text || [t.id, t.req, t.item, sim.tItem(t)].some((v) => v && String(v).toLowerCase().includes(text))
    if (query.view !== 'history') {
      const statuses = query.status ? String(query.status).split(',') : null
      const rows = S.tasks.filter((t) => mine(t) && found(t) && (!statuses || statuses.includes(sim.mst(t)[2]))).reverse()
      const page = Number(query.page) || 1
      const size = Number(query.pageSize) || 20
      return { items: rows.slice((page - 1) * size, page * size).map(taskDto), page, pageSize: size, total: rows.length }
    }
    const pool = S.tasks.filter(
      (t) => hasToday(query) && mine(t) && found(t) && (['completed', 'cancelled'].includes(t.status) || t.status === 'failed' || t.requeued || (t.fails && t.fails.length)),
    )
    const st = (t) => sim.mst(t)[2]
    const tabs = [
      ['all', 'Tất cả', pool],
      ['COMPLETED', 'Hoàn thành', pool.filter((t) => st(t) === 'COMPLETED')],
      ['COMPLETED_BY_HUMAN', 'Người giao tay', pool.filter((t) => st(t) === 'COMPLETED_BY_HUMAN')],
      ['DELIVERY_FAILED', 'Từng giao không thành công', pool.filter((t) => t.deliveryFail || (t.fails && t.fails.length))],
      ['RESCHEDULED', 'Chờ giao lại', pool.filter((t) => st(t) === 'RESCHEDULED')],
      ['CANCELLED', 'Đã huỷ', pool.filter((t) => t.status === 'cancelled')],
      ['sched', 'Theo lịch', pool.filter((t) => sim.MTYPE[t.type] && sim.MTYPE[t.type].mode !== 'BATCH')],
    ]
    const cur = tabs.find((x) => x[0] === query.tab) || tabs[0]
    const rows = [...cur[2]].sort((a, b) => (b.doneT || b.createdT) - (a.doneT || a.createdT))
    return { tab: cur[0], tabs: tabs.map(([key, label, list]) => ({ key, label, count: list.length })), items: rows.map(historyTaskDto) }
  }),
)

route('GET', '/tasks/:id/timeline', ({ params, user }) => {
  const t = get(params.id)
  if (user.role === 'op' && user.floor && t.floor !== user.floor) throw forbidden('FLOOR_FORBIDDEN', 'Dữ liệu này thuộc tầng khác với tầng bạn phụ trách')
  return timelineDto(t)
})

route('GET', '/tasks/:id', ({ params }) => taskDto(get(params.id)))

route('PUT', '/tasks/:id', ({ params, body }) => {
  const t = get(params.id)
  if (!sim.isWait(t)) throw conflict('TASK_NOT_PENDING', 'Nhiệm vụ đã phát lệnh, không sửa được (C4)')
  const it = sim.itemOf(t.item)
  const changes = []
  if (it) {
    const q = Number(body.quantity)
    if (!Number.isInteger(q) || q < 1 || q > it.cap)
      throw bad('VALIDATION', `Số lượng từ 1 đến ${it.cap} ${it.unit} (một ngăn). Cần nhiều hơn thì tạo thêm nhiệm vụ.`)
    if (q !== t.qty) {
      changes.push(`số lượng ${t.qty} → ${q}`)
      t.qty = q
      t.kg = +(q * it.kg).toFixed(3)
    }
  }
  const pri = body.priority
  const dl = String(body.deadline || '').trim()
  const note = String(body.note || '').trim()
  if (!sim.PRI[pri]) throw bad('VALIDATION', 'Ưu tiên không hợp lệ')
  if (dl && sim.toSec(dl) === null) throw bad('VALIDATION', 'Hạn giao phải có dạng HH:MM')
  if (dl && dl !== (t.deadline || '') && sim.toSec(dl) <= S.simT) throw bad('VALIDATION', 'Hạn giao đã qua')
  if (pri !== t.priority) {
    changes.push(`ưu tiên ${sim.PRI[t.priority]} → ${sim.PRI[pri]}`)
    t.priority = pri
  }
  if (dl !== (t.deadline || '')) {
    changes.push(`hạn ${t.deadline || '—'} → ${dl || '—'}`)
    t.deadline = dl
  }
  if (note !== (t.unote || '')) {
    changes.push('ghi chú')
    t.unote = note
  }
  if (changes.length) {
    if (it) t.note = `${it.name} × ${t.qty} ${it.unit}` + (t.unote ? ' · ' + t.unote : '')
    sim.log('Sửa nhiệm vụ', `${t.id} · ${changes.join(', ')}`)
    replanIfNeeded('Lập lại vì có nhiệm vụ vừa sửa')
    invalidate('tasks', 'plan')
  }
  return { task: taskDto(t), changed: changes.length > 0 }
}, { roles: ['OPERATOR'] })

route('POST', '/tasks/:id/cancel', ({ params, body }) => {
  const t = get(params.id)
  if (!(sim.isWait(t) || sim.isFailOpen(t)) || t.onboard) throw conflict('TASK_NOT_CANCELLABLE', 'Không huỷ được nhiệm vụ này (C4)')
  const why = String(body.reason || '').trim() || 'Không ghi lý do'
  t.status = 'cancelled'
  t.cancelT = S.simT
  t.cancelReason = why
  t.awaitConfirm = false
  sim.log('Huỷ nhiệm vụ', `${t.id} · ${why}`)
  if (S.plan && (S.plan.waiting.includes(t.id) || S.plan.trips.some((x) => x.taskIds.includes(t.id)))) replanIfNeeded('Lập lại vì có nhiệm vụ bị huỷ')
  invalidate('tasks', 'plan')
  return { task: taskDto(t) }
}, { roles: ['OPERATOR'] })

route('POST', '/tasks/:id/redeliver', ({ params }) => {
  const t = get(params.id)
  if (!sim.isFailOpen(t)) throw conflict('TASK_NOT_FAILED', 'Chỉ giao lại được đơn giao không thành công')
  if (t.onboard) throw conflict('CARGO_ON_ROBOT', 'Hàng còn trên robot, chờ robot mang về điểm lấy')
  const f = (t.fails || []).slice(-1)[0]
  if (f) f.redoT = S.simT
  Object.assign(t, { status: 'pending', requeued: true, deliveryFail: false, robotId: null, tripId: null, slot: null, relT: null, arrivedT: null, doneT: null, confirm: null, failReason: '', awaitConfirm: false, eta: null })
  if (t.priority === 'NORMAL') t.priority = 'HIGH'
  sim.log('Giao lại', `${t.id} → hàng chờ (RESCHEDULED)`)
  sim.emit('info', `Operator đưa ${t.id} về hàng chờ để giao lại (RESCHEDULED, ưu tiên ${sim.PRI[t.priority]})`)
  includeNew('Tự soạn vì có đơn cần giao lại')
  invalidate('tasks', 'plan')
  return { task: taskDto(t) }
}, { roles: ['OPERATOR'] })

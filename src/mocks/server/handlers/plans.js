import * as sim from '../simulation'
import { route } from '../router'
import { ApiError, bad, conflict, notFound } from '../errors'
import { planDto, planVersion, batchDto } from '../dto'
import { modeOf } from '../navMap'
import { invalidate } from '../realtime'

const { S } = sim
const current = () => sim.inFloor(() => (S.plan ? planDto(S.plan) : null))
// If-Match = phiên bản Operator đang xem; không gửi thì hiểu là bản nháp hiện tại (như backend)
const same = (ifMatch) => {
  if (ifMatch && ifMatch !== `"${planVersion(S.plan)}"`)
    throw conflict('PLAN_CHANGED', 'Kế hoạch vừa thay đổi sau khi bạn mở. Hãy xem lại bản mới rồi bấm lại.')
}
const need = (ifMatch) => {
  if (!S.plan) throw new ApiError(404, 'PLAN_NOT_FOUND', 'Chưa có kế hoạch nháp')
  same(ifMatch)
  return S.plan
}
const OP = { roles: ['OPERATOR'] }

route('GET', '/plans/current', current) // null = 204 ở backend thật

route('POST', '/plans', () => {
  if (sim.myFloor() && modeOf(sim.myFloor()) !== 'NORMAL') throw conflict('FLOOR_MAINTENANCE', 'Tầng đang bảo trì, chưa lập kế hoạch được. Nhiệm vụ vẫn nằm ở Hàng chờ.')
  if (!S.tasks.some((t) => sim.isPend(t) && (!sim.myFloor() || t.floor === sim.myFloor())))
    throw conflict('NO_PENDING_TASKS', 'Không có nhiệm vụ chờ điều phối')
  sim.draftPlan(S.aiDown ? 'Lập lại theo yêu cầu Operator (AI không phản hồi)' : 'Lập lại theo yêu cầu Operator')
  invalidate('plan', 'tasks')
  return current()
}, OP)

route('PATCH', '/plans/current/tasks/:taskId', ({ params, body, ifMatch }) => {
  need(ifMatch)
  if (!sim.task(params.taskId)) throw notFound('Nhiệm vụ không còn')
  const r = sim.moveTask(params.taskId, body.robotId || null)
  if (r.error) {
    const code = /BR-11/.test(r.error) ? 'BR-11_SLOT_FULL' : /BR-10/.test(r.error) ? 'BR-10_PICKUP_MISMATCH' : 'PLAN_ROBOT_NOT_IN_PLAN'
    throw conflict(code, r.error)
  }
  invalidate('plan')
  return current()
}, OP)

route('PATCH', '/plans/current/tasks/:taskId/priority', ({ params, body, ifMatch }) => {
  need(ifMatch)
  if (!sim.task(params.taskId)) throw notFound('Nhiệm vụ không còn')
  if (!sim.PRI[body.priority]) throw bad('VALIDATION', 'Ưu tiên không hợp lệ')
  sim.setPriority(params.taskId, body.priority)
  invalidate('plan', 'tasks')
  return current()
}, OP)

route('DELETE', '/plans/current/trips/:robotId', ({ params, ifMatch }) => {
  const p = need(ifMatch)
  const t = p.trips.find((x) => x.robotId === params.robotId)
  if (!t) throw notFound('Chuyến này không còn trong kế hoạch')
  ;[...t.taskIds].forEach((id) => sim.moveTask(id, null))
  invalidate('plan')
  return current()
}, OP)

route('DELETE', '/plans/current', ({ ifMatch }) => {
  if (S.plan) {
    same(ifMatch)
    S.plan = null
    sim.log('Bỏ kế hoạch', 'Operator bỏ kế hoạch đề xuất, nhiệm vụ vẫn ở hàng chờ')
  }
  invalidate('plan')
  return { ok: true }
}, OP)

route('POST', '/plans/current/release', ({ ifMatch }) => {
  const p = need(ifMatch)
  if (!p.trips.length) throw conflict('PLAN_EMPTY', 'Kế hoạch chưa có chuyến nào')
  if (modeOf(p.floor) !== 'NORMAL') throw conflict('FLOOR_MAINTENANCE', 'Tầng đang bảo trì, chưa phát chuyến mới')
  const before = S.batches.length
  const { duration, baseDuration, late, baseLate, baseDistance } = planDto(p)
  const ok = sim.release()
  if (S.batches[before]) Object.assign(S.batches[before], { duration, baseDuration, late, baseLate, simpleDist: baseDistance })
  invalidate('plan', 'tasks', 'plans', 'robots', 'events')
  if (ok === false)
    throw new ApiError(409, 'PLAN_STALE', 'Có robot không còn sẵn sàng. Hệ thống đã lập lại kế hoạch, hãy xem lại trước khi phát lệnh.', { plan: current() })
  return { batch: batchDto(S.batches[before] || S.batches[S.batches.length - 1]) }
}, OP)

route('GET', '/plans', () => sim.inFloor(() => ({ items: [...S.batches].reverse().map(batchDto) })))

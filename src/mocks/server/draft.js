// Soạn lại bản nháp khi hàng chờ đổi, như PlanCommandService của backend
import * as sim from './simulation'
import { invalidate } from './realtime'

const { S } = sim

/** Một đơn trong bản nháp vừa sửa hoặc vừa huỷ: kế hoạch phải tính lại. */
export function replanIfNeeded(why) {
  if (!S.plan) return
  if (S.tasks.some(sim.isPend)) sim.draftPlan(why)
  else S.plan = null
}

/** Có đơn mới ở hàng chờ: bản nháp chưa chỉnh tay thì soạn lại cho có đơn đó. Bản đã chỉnh tay thì giữ nguyên (BR-14), màn Điều phối nhắc Operator. */
export function includeNew(why) {
  const p = S.plan
  if (!p || p.adjust) return
  const known = new Set([...p.waiting, ...p.trips.flatMap((t) => t.taskIds)])
  if (!S.tasks.some((t) => sim.isPend(t) && !known.has(t.id) && (!p.floor || t.floor === p.floor))) return
  sim.draftPlan(why)
  invalidate('plan')
}

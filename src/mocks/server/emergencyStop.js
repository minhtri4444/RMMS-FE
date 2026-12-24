// Dừng khẩn (BR-54). Engine mô phỏng không có nút này nên giữ ở đây: robot đứng yên, giữ chuyến, chỉ chạy lại khi có người bấm "Chạy tiếp".
import { S } from './simulation'

const RUNNING = ['moving', 'stopped', 'returning']

/** Robot đứng vì hỏng (báo lỗi, không còn đường, tự gỡ không được, Operator coi như hỏng): cho chạy tiếp ở màn Sự cố. */
export const isBroken = (r) =>
  S.incidents.some((i) => i.robotId === r.id && i.status === 'open' && (i.asFault || i.selfFailed || i.type === 'FAULT' || i.type === 'NO_ROUTE'))

export const isStopped = (r) => !!r.held && r.connected && r.state === 'fault' && r.held.tripId === r.tripId && !isBroken(r)

export function stop(r) {
  if (isStopped(r) || !RUNNING.includes(r.state)) return
  r.held = { state: r.state, tripId: r.tripId }
  r.state = 'fault'
  r.speedNow = 0
}

export function resume(r) {
  if (!isStopped(r)) return
  r.state = r.held.state
  r.held = null
}

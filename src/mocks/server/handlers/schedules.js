import * as sim from '../simulation'
import { route } from '../router'
import { bad, conflict, forbidden, notFound } from '../errors'
import { scheduleDto } from '../dto'
import { invalidate, withToasts } from '../realtime'

const { S } = sim
const OP = { roles: ['OPERATOR'] }
const DAYS = ['', 'T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const opFloor = (user) => (user && user.role === 'op' && user.floor) || null

export const recText = (days) => (days.length === 7 ? 'Hằng ngày' : 'Hằng tuần · ' + [...days].sort((a, b) => a - b).map((d) => DAYS[d]).join(', '))

const get = (code, user) => {
  const s = S.schedules.find((x) => x.id === code)
  if (!s) throw notFound('Không tìm thấy lịch định kỳ')
  if (opFloor(user) && s.floor !== opFloor(user)) throw forbidden('FLOOR_FORBIDDEN', 'Dữ liệu này thuộc tầng khác với tầng bạn phụ trách')
  return s
}

// saveSched của engine: cùng thứ tự kiểm tra và cùng câu
const read = (body, user) => {
  const type = body.missionType
  const floor = body.floor
  const time = typeof body.time === 'string' && /^\d{1,2}:\d{2}$/.test(body.time) ? body.time.padStart(5, '0') : null
  if (!sim.schedTypes().includes(type)) throw bad('SCHEDULES_INVALID_REQUEST', 'Chọn loại nhiệm vụ chạy theo lịch')
  if (!S.floors.find((f) => f.code === floor)) throw bad('SCHEDULES_INVALID_REQUEST', 'Chọn tầng')
  if (!time || sim.toSec(time) === null) throw bad('SCHEDULES_INVALID_REQUEST', 'Chọn giờ chạy')
  if (opFloor(user) && floor !== opFloor(user)) throw forbidden('FLOOR_FORBIDDEN', 'Dữ liệu này thuộc tầng khác với tầng bạn phụ trách')
  const days = body.recurrence == null || body.recurrence.length === 0 ? [1, 2, 3, 4, 5, 6, 7] : body.recurrence
  if (!Array.isArray(days) || days.some((d) => !Number.isInteger(d) || d < 1 || d > 7) || new Set(days).size !== days.length)
    throw bad('SCHEDULES_INVALID_REQUEST', 'Ngày lặp lại là thứ trong tuần, từ 1 (thứ Hai) tới 7 (Chủ nhật), không trùng')
  return { type, floor, time, rec: recText(days) }
}

const changed = (s, isChanged, messages = []) => {
  if (isChanged) invalidate('schedules')
  return { schedule: scheduleDto(s), changed: isChanged, messages }
}

route('GET', '/schedules', ({ query, user }) => {
  const floor = opFloor(user) || query.floor || null
  return { items: S.schedules.filter((s) => !floor || s.floor === floor).map(scheduleDto) }
})

route('POST', '/schedules', ({ body, user }) => {
  const v = read(body, user)
  let n = S.schedules.length + 1
  while (S.schedules.some((s) => s.id === 'LD-0' + n)) n++
  const s = { id: 'LD-0' + n, ...v, on: true, last: '—' }
  S.schedules.push(s)
  sim.log('Tạo lịch', `${s.id} · ${sim.MTYPE[s.type].name} ${s.floor} · ${s.time}`)
  const messages = S.robots.some((r) => r.floor === s.floor && r.type === sim.MTYPE[s.type].robot)
    ? []
    : [{ message: `Tầng ${s.floor} chưa có robot ${sim.RTYPE[sim.MTYPE[s.type].robot].name.toLowerCase()}, lịch sẽ chờ`, kind: 'crit' }]
  return changed(s, true, messages)
}, OP)

route('PUT', '/schedules/:id', ({ params, body, user }) => {
  const s = get(params.id, user)
  const v = read(body, user)
  const isChanged = ['type', 'floor', 'time', 'rec'].some((k) => s[k] !== v[k])
  if (isChanged) {
    Object.assign(s, v)
    sim.log('Sửa lịch', `${s.id} · ${sim.MTYPE[s.type].name} ${s.floor} · ${s.time}`)
  }
  return changed(s, isChanged)
}, OP)

// schedToggle của engine
route('PATCH', '/schedules/:id/status', ({ params, body, user }) => {
  const s = get(params.id, user)
  const on = body.active ?? body.isActive
  if (typeof on !== 'boolean') throw bad('SCHEDULES_INVALID_REQUEST', 'Thiếu trạng thái bật hoặc tắt của lịch')
  if (s.on === on) return changed(s, false)
  s.on = on
  sim.log(s.on ? 'Bật lịch' : 'Tắt lịch', s.id)
  return changed(s, true)
}, OP)

route('DELETE', '/schedules/:id', ({ params, user }) => {
  const s = get(params.id, user)
  if (s.waitingSince != null) throw conflict('SCHEDULES_HAS_OPEN_RUN', 'Lịch đang có lượt chờ robot, chưa xoá được')
  S.schedules = S.schedules.filter((x) => x !== s)
  sim.log('Xoá lịch', s.id)
  invalidate('schedules')
  return null
}, OP)

// schedRun của engine: chạy ngay một lượt
route('POST', '/schedules/:id/run', ({ params, user }) => {
  const s = get(params.id, user)
  if (s.waitingSince != null) throw conflict('SCHEDULES_RUN_IN_PROGRESS', 'Lịch đang có lượt chờ robot, chưa chạy thêm được')
  const { messages } = withToasts(() => sim.runSchedule(s, false))
  invalidate('schedules', 'tasks', 'trips', 'robots')
  return { schedule: scheduleDto(s), changed: true, messages }
}, OP)

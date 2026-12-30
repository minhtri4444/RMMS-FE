// SC-05 Robot & loại robot (saveRobot, saveRtype, suspendRobot, resumeRobot, retireRobot) và SC-14 Chi tiết robot (rCharge, rMaint, rBack, sim*)
import * as sim from '../simulation'
import { route } from '../router'
import { bad, conflict, forbidden, notFound } from '../errors'
import { locationDto, robotDetailDto, robotDto, robotTypeDto } from '../dto'
import { homesFor } from '../../../utils/robotHome'
import { invalidate, withToasts } from '../realtime'
import { isBroken, resume, stop } from '../emergencyStop'

const { S, RTYPE } = sim
const ADMIN = { roles: ['ADMIN'] }
const OP = { roles: ['OPERATOR'] }
const OP_ADMIN = { roles: ['OPERATOR', 'ADMIN'] }
const changed = () => invalidate('robots', 'robotTypes', 'floors', 'locations', 'charging', 'events')

// Operator chỉ thao tác robot tầng mình (myFloor của engine)
function getRobot(id, user) {
  const r = sim.robot(id)
  if (!r) throw notFound('Robot không còn trong đội')
  if (user && user.role === 'op' && user.floor && r.floor !== user.floor) throw forbidden('FLOOR_FORBIDDEN', 'Dữ liệu này thuộc tầng khác với tầng bạn phụ trách')
  return r
}
const dto = (r) => sim.inFloor(() => robotDto(r))
const checkHome = (type, floor, home) => {
  const h = sim.loc(home)
  if (!h || !homesFor(type, RTYPE[type].homeKind, floor, S.locs.map(locationDto)).some((l) => l.code === h.code)) throw bad('ROBOTS_HOME_INVALID', `Chọn điểm “${RTYPE[type].homeLabel}” của tầng ${floor}`)
  return h
}
const note = (v) => {
  const s = String(v || '').trim()
  if (s.length > 80) throw bad('VALIDATION', 'Ghi chú tối đa 80 ký tự')
  return s
}

route('GET', '/robots/:id', ({ params, user }) => sim.inFloor(() => robotDetailDto(getRobot(params.id, user))))

route('GET', '/robots/:id/history', ({ params, user }) =>
  sim.inFloor(() => {
    const r = getRobot(params.id, user)
    return {
      trips: S.trips.filter((t) => t.robotId === r.id).map((t) => ({ id: t.id, status: t.status, tasks: (t.taskIds || []).length, startedAt: sim.hhmm(t.start), completedAt: t.end == null ? null : sim.hhmm(t.end) })),
      incidents: S.incidents.filter((i) => i.robotId === r.id).map((i) => ({ id: i.id, type: i.type, status: i.status, createdAt: sim.hhmm(i.time) })),
      charges: [],
    }
  }),
)

route('POST', '/robots', ({ body }) => {
  const type = RTYPE[body.type] ? body.type : null
  if (!type) throw notFound('Loại robot không còn tồn tại')
  if (!S.floors.some((f) => f.code === body.floor)) throw notFound('Tầng không còn tồn tại')
  const id = String(body.id || '').trim().toUpperCase()
  if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(id)) throw bad('VALIDATION', 'Mã robot gồm 2 đến 20 ký tự: chữ, số, gạch ngang (VD: MED-04)')
  if (sim.robotIdTaken(id))
    throw S.retired.some((x) => x.id === id)
      ? conflict('ROBOTS_CODE_RETIRED', 'Mã này thuộc một robot đã ngừng dùng. Mở bảng “Robot đã ngừng dùng” rồi bấm “Dùng lại”.')
      : conflict('ROBOTS_DUPLICATE_CODE', 'Mã robot đã tồn tại')
  const h = checkHome(type, body.floor, body.home)
  sim.addRobot(id, type, body.floor, h.code, 100, note(body.note))
  sim.log('Đăng ký robot', `${id} · ${type} · ${body.floor}`)
  return { robot: dto(waitForFirstState(id)) }
}, ADMIN)

// Robot mới, hoặc robot vừa được dùng lại, chờ gửi trạng thái đầu tiên rồi mới Sẵn sàng
function waitForFirstState(id) {
  const r = sim.robot(id)
  r.state = 'waiting'
  r.added = true
  sim.placeHome()
  setTimeout(() => {
    const x = sim.robot(id)
    if (!x || x.state !== 'waiting') return
    x.state = sim.settle(x, 'idle')
    sim.placeHome()
    sim.log('Robot kết nối', `${id} gửi trạng thái đầu tiên`, 'Hệ thống')
    sim.toast(`${id} đã kết nối, Sẵn sàng`)
    changed()
  }, 2500)
  changed()
  return r
}

route('PUT', '/robots/:id', ({ params, body }) => {
  const r = getRobot(params.id)
  const fresh = sim.robotFresh(r)
  const type = fresh && RTYPE[body.type] ? body.type : r.type
  const floor = fresh && S.floors.some((f) => f.code === body.floor) ? body.floor : r.floor
  if (!fresh && ((body.type && body.type !== r.type) || (body.floor && body.floor !== r.floor)))
    throw conflict('ROBOTS_HAS_HISTORY', 'Robot đã có lịch sử vận hành nên không đổi loại và tầng (BR-29). Cần robot ở tầng khác thì đăng ký robot mới, mã khác.')
  const h = checkHome(type, floor, body.home)
  const n = note(body.note)
  const ch = []
  if (n !== (r.note || '')) ch.push('ghi chú')
  if (h.code !== r.home) ch.push(`trạm ${sim.locName(r.home)} → ${h.name}`)
  if (type !== r.type) ch.push(`loại → ${type}`)
  if (floor !== r.floor) ch.push(`tầng → ${floor}`)
  if (!ch.length) return { robot: dto(r), changed: false }
  Object.assign(r, { note: n, home: h.code, type, floor, slots: RTYPE[type].slots })
  sim.placeHome()
  sim.log('Sửa robot', `${r.id} · ${ch.join(', ')}`)
  changed()
  return { robot: dto(r), changed: true }
}, ADMIN)

route('DELETE', '/robots/:id', ({ params }) => {
  const r = getRobot(params.id)
  const bl = sim.robotBlockers(r)
  if (bl.length) throw conflict('ROBOTS_IN_USE', `Chưa ngừng dùng được ${r.id}: ${bl.join(', ')}`, { references: bl })
  withToasts(() => sim.retireRobot(r.id))
  S.logs[S.logs.length - 1].act = 'Ngừng dùng robot'
  changed()
  return null
}, ADMIN)

route('POST', '/robots/:id/restore', ({ params }) => {
  if (sim.robot(params.id)) throw conflict('ROBOTS_NOT_RETIRED', `${params.id} vẫn đang ở trong đội`)
  const x = S.retired.find((v) => v.id === params.id)
  if (!x) throw notFound('Robot không còn trong đội')
  if (!S.floors.some((f) => f.code === x.floor)) throw conflict('ROBOTS_FLOOR_DELETED', `Tầng ${x.floor} đã bị xoá nên không dùng lại được ${x.id}`)
  const homes = homesFor(x.type, RTYPE[x.type].homeKind, x.floor, S.locs.map(locationDto))
  const home = homes.find((h) => h.code === x.home) || homes[0]
  if (!home) throw conflict('ROBOTS_HOME_MISSING', `Tầng ${x.floor} không còn điểm “${RTYPE[x.type].homeLabel}”. Thêm điểm đó ở màn Vị trí & điểm dừng rồi bấm “Dùng lại” ${x.id}.`)
  S.retired.splice(S.retired.indexOf(x), 1)
  sim.addRobot(x.id, x.type, x.floor, home.code, 100, x.note || '')
  sim.log('Dùng lại robot', x.id)
  return { robot: dto(waitForFirstState(x.id)) }
}, ADMIN)

route('POST', '/robots/:id/suspend', ({ params, user }) => {
  const r = getRobot(params.id, user)
  if (r.suspended) throw conflict('ROBOTS_ALREADY_SUSPENDED', `${r.id} đang tạm ngưng`)
  if (sim.robotOpenInc(r) || r.state === 'fault') throw conflict('ROBOTS_OPEN_INCIDENT', `${r.id} đang có sự cố chưa xử lý. Operator cần xử lý trước khi tạm ngưng.`)
  if (r.state === 'maintenance') throw conflict('ROBOTS_IN_MAINTENANCE', `${r.id} đang bảo trì. Operator đưa về hoạt động trước khi tạm ngưng.`)
  const pending = sim.robotRunning(r)
  withToasts(() => sim.suspendRobot(r.id))
  changed()
  return { robot: dto(r), pending }
}, OP_ADMIN)

route('POST', '/robots/:id/resume', ({ params, user }) => {
  const r = getRobot(params.id, user)
  if (!r.suspended) throw conflict('ROBOTS_NOT_SUSPENDED', `${r.id} không ở trạng thái tạm ngưng`)
  withToasts(() => sim.resumeRobot(r.id))
  changed()
  return { robot: dto(r) }
}, OP_ADMIN)

route('POST', '/robots/:id/charge', ({ params, user }) => {
  const r = getRobot(params.id, user)
  if (r.suspended) throw conflict('ROBOTS_SUSPENDED', `${r.id} đang tạm ngưng`)
  withToasts(() => sim.sim.rCharge({ id: r.id }))
  changed()
  return { robot: dto(r) }
}, OP)

route('POST', '/robots/:id/maintenance', ({ params, user }) => {
  const r = getRobot(params.id, user)
  if (r.suspended) throw conflict('ROBOTS_SUSPENDED', `${r.id} đang tạm ngưng`)
  if (r.state === 'maintenance') throw conflict('ROBOTS_ALREADY_IN_MAINTENANCE', `${r.id} đang bảo trì`)
  if (r.state === 'waiting') throw conflict('ROBOTS_WAITING', `${r.id} chưa gửi trạng thái đầu tiên`)
  if (r.tripId) throw conflict('ROBOTS_ON_ACTIVE_TRIP', `${r.id} đang có chuyến. Xử lý qua sự cố để không mất nhiệm vụ.`)
  withToasts(() => sim.sim.rMaint({ id: r.id }))
  changed()
  return { robot: dto(r) }
}, OP)

route('POST', '/robots/:id/back-to-service', ({ params, user }) => {
  const r = getRobot(params.id, user)
  if (r.suspended) throw conflict('ROBOTS_SUSPENDED', `${r.id} đang tạm ngưng, Administrator kích hoạt lại trước`)
  if (r.state !== 'maintenance' && r.state !== 'fault') throw conflict('ROBOTS_NOT_IN_MAINTENANCE', `${r.id} không ở trạng thái bảo trì hoặc báo lỗi`)
  if (!r.connected) throw conflict('ROBOTS_OFFLINE', `${r.id} đang mất kết nối`)
  if (r.tripId) throw conflict('ROBOTS_ON_ACTIVE_TRIP', `${r.id} đang có chuyến. Xử lý qua sự cố để không mất nhiệm vụ.`)
  withToasts(() => sim.sim.rBack({ id: r.id }))
  changed()
  return { robot: dto(r) }
}, OP)

// Dừng khẩn (STOP) và chạy tiếp (RESUME)
route('POST', '/robots/:id/commands', ({ params, body, user }) => {
  const r = getRobot(params.id, user)
  const command = String(body?.command || '').trim().toUpperCase()
  if (command !== 'STOP' && command !== 'RESUME') throw bad('VALIDATION', 'Lệnh phải là STOP hoặc RESUME')
  if (!r.connected) throw conflict('ROBOTS_OFFLINE', `${r.id} đang mất kết nối`)
  if (command === 'RESUME' && isBroken(r)) throw conflict('ROBOTS_OPEN_INCIDENT', `${r.id} đang có sự cố chưa xử lý. Cho chạy tiếp ở màn Sự cố.`)
  if (command === 'STOP') {
    stop(r)
    sim.emit('warn', `Đã gửi lệnh dừng khẩn tới ${r.id}`)
    sim.log('Dừng khẩn robot', r.id)
  } else {
    resume(r)
    sim.emit('info', `Đã cho ${r.id} chạy tiếp sau dừng khẩn`)
    sim.log('Cho robot chạy tiếp', r.id)
  }
  changed()
  return { commandId: `${r.id}-${command}`, robotId: r.id, command, status: 'PENDING', issuedAt: new Date().toISOString() }
}, OP_ADMIN)

route('PUT', '/robot-types/:type', ({ params, body }) => {
  const k = params.type
  const t = RTYPE[k]
  if (!t) throw notFound('Loại robot không còn tồn tại')
  const name = String(body.name || '').trim()
  const home = String(body.homeLabel || '').trim()
  const desc = String(body.description || '').trim()
  if (!name) throw bad('VALIDATION', 'Nhập tên loại robot')
  if (!home) throw bad('VALIDATION', 'Nhập tên nơi robot về nghỉ và sạc')
  if (Object.entries(RTYPE).some(([x, v]) => x !== k && v.name.toLowerCase() === name.toLowerCase())) throw conflict('ROBOT_TYPES_DUPLICATE_NAME', 'Đã có loại robot trùng tên')
  const speed = +body.speed
  if (!(speed >= 0.1 && speed <= 3)) throw bad('VALIDATION', 'Tốc độ phải từ 0,1 đến 3 m/s')
  let slots = t.slots
  if (t.slots) {
    slots = +body.slots
    if (!Number.isInteger(slots) || slots < 1 || slots > 12) throw bad('VALIDATION', 'Số ngăn phải là số nguyên từ 1 đến 12')
  }
  if (slots < t.slots) {
    const over = S.robots
      .filter((r) => r.type === k && r.tripId)
      .map((r) => {
        const tr = sim.trip(r.tripId)
        return tr ? [r.id, (tr.stops.find((s) => s.kind === 'pickup') || { taskIds: [] }).taskIds.length] : null
      })
      .filter((x) => x && x[1] > slots)
    if (over.length) throw conflict('ROBOT_TYPES_SLOTS_IN_USE', `${over[0][0]} đang chở hàng ở ${over[0][1]} ngăn, lớn hơn ${slots} ngăn. Đợi chuyến xong rồi giảm.`)
    if (S.plan && S.plan.trips.some((p) => { const r = sim.robot(p.robotId); return r && r.type === k && p.taskIds.length > slots }))
      throw conflict('ROBOT_TYPES_SLOTS_IN_USE', 'Kế hoạch đang chờ phát lệnh có chuyến vượt số ngăn mới. Phát lệnh hoặc lập lại kế hoạch trước.')
  }
  const pl = +body.payload
  if (!(pl >= 1 && pl <= 200)) throw bad('VALIDATION', 'Tải trọng phải từ 1 đến 200')
  let skg = t.slotKg || 0
  if (t.slots) {
    skg = +body.slotKg
    if (!(skg >= 0.5 && skg <= 50)) throw bad('VALIDATION', 'Tải mỗi ngăn phải từ 0,5 đến 50 kg')
    if (slots * skg > pl) throw bad('ROBOT_TYPES_PAYLOAD_EXCEEDED', `${slots} ngăn × ${skg} kg = ${slots * skg} kg, vượt tải trọng ${pl} kg. Tăng tải trọng, giảm số ngăn hoặc giảm tải mỗi ngăn.`)
    const it = S.items.find((i) => sim.MTYPE[i.type] && sim.MTYPE[i.type].robot === k && i.cap * i.kg > skg + 1e-9)
    if (it) throw conflict('ROBOT_TYPES_ITEM_OVER_SLOT', `${it.name}: ${it.cap} ${it.unit} × ${sim.fkg(it.kg)} = ${sim.fkg(it.cap * it.kg)}, vượt ${skg} kg mỗi ngăn. Giảm sức chứa của mặt hàng trước.`)
  }
  const ch = []
  if (pl !== t.payload) ch.push(`tải trọng ${t.payload} → ${pl}`)
  if (skg !== (t.slotKg || 0)) ch.push(`tải mỗi ngăn ${t.slotKg} → ${skg} kg`)
  if (name !== t.name) ch.push(`tên "${t.name}" → "${name}"`)
  if (slots !== t.slots) ch.push(`số ngăn ${t.slots} → ${slots}`)
  if (speed !== t.speed) ch.push(`tốc độ ${t.speed} → ${speed} m/s`)
  if (home !== t.homeLabel) ch.push('nơi nghỉ')
  if (desc !== (t.desc || '')) ch.push('mô tả')
  if (!ch.length) return { type: robotTypeDto(k), changed: false }
  Object.assign(t, { name, slots, speed, payload: pl, homeLabel: home, desc })
  if (t.slots) t.slotKg = skg
  S.robots.forEach((r) => {
    if (r.type === k) r.slots = slots
  })
  sim.log('Sửa loại robot', `${k} · ${ch.join(', ')}`)
  changed()
  return { type: robotTypeDto(k), changed: true }
}, ADMIN)

// Khối "Giả lập" của SC-14: chỉ có ở mock (backend thật không có route này)
const SIMULATE = { disconnect: 'simDisc', connect: 'simConn', fault: 'simFault', low: 'simLow', obstacleOk: 'simObst', obstacleFail: 'simObst' }
route('POST', '/dev/robots/:id/simulate', ({ params, body, user }) => {
  const r = getRobot(params.id, user)
  const act = SIMULATE[body.action]
  if (!act) throw bad('VALIDATION', 'Không có thao tác giả lập này')
  const { messages } = withToasts(() => sim.sim[act]({ id: r.id, o: body.action === 'obstacleOk' ? 'ok' : body.action === 'obstacleFail' ? 'fail' : undefined }))
  invalidate('robots', 'incidents', 'tasks', 'trips', 'events')
  return { robot: dto(r), messages }
}, OP)

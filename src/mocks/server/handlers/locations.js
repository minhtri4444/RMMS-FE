// SC-04: thêm/sửa/xoá vị trí (saveLoc, locDelDo của engine) và SC-18: số cổng của trạm sạc
import * as sim from '../simulation'
import { route } from '../router'
import { bad, conflict, notFound } from '../errors'
import { locationDto, stationDto } from '../dto'
import { invalidate } from '../realtime'
import { listSessions } from '../chargeLog'

const { S } = sim
const ADMIN = { roles: ['ADMIN'] }
const changed = () => invalidate('floors', 'map', 'locations', 'charging')
const isStationKind = (k) => k === 'CHARGER' || k === 'CLEAN_STATION'
const hidden = [] // vị trí đã tắt bằng PATCH status (engine không có khái niệm này)

const getLoc = (code) => {
  const l = sim.loc(code)
  if (!l) throw notFound('Vị trí không còn tồn tại')
  return l
}
const dto = (l, admin = true) => ({
  ...locationDto(l),
  floorName: (S.floors.find((f) => f.code === l.floor) || {}).name,
  usedBy: admin ? sim.locUse(l) : null,
  blockers: admin ? sim.locBlockers(l) : null,
})
const portsOf = (body) => Math.round(+body.ports || 1)

route('POST', '/locations', ({ body }) => {
  const name = String(body.name || '').trim()
  const kind = body.kind
  if (!name) throw bad('VALIDATION', 'Nhập tên vị trí')
  if (!sim.LKIND[kind]) throw bad('VALIDATION', 'Loại vị trí không hợp lệ')
  const code = String(body.code || '').trim().toUpperCase()
  if (!/^[A-Z0-9_-]{2,24}$/.test(code)) throw bad('VALIDATION', 'Mã gồm 2 đến 24 ký tự: chữ, số, gạch dưới hoặc gạch ngang')
  if (sim.loc(code)) throw conflict('LOCATION_DUPLICATE_CODE', 'Mã vị trí đã tồn tại')
  const floor = body.floor
  if (!S.floors.some((f) => f.code === floor)) throw notFound('Tầng này không còn tồn tại')
  if (S.locs.some((x) => x.floor === floor && x.name.toLowerCase() === name.toLowerCase())) throw conflict('LOCATION_DUPLICATE_NAME', 'Tầng này đã có vị trí trùng tên')
  if (!(body.x >= 0 && body.x <= 1000 && body.y >= 0 && body.y <= 440)) throw bad('VALIDATION', 'Toạ độ phải nằm trong khung bản đồ: x từ 0 đến 1000, y từ 0 đến 440')
  const nl = { code, name, kind, floor, x: +body.x, y: +body.y, added: true }
  if (isStationKind(kind)) {
    const np = portsOf(body)
    if (!(np >= 1 && np <= 8)) throw bad('VALIDATION', 'Số cổng sạc phải từ 1 đến 8')
    nl.ports = np
  }
  S.locs.push(nl)
  sim.log('Thêm vị trí', `${code} · ${name}`)
  changed()
  return dto(nl)
}, ADMIN)

route('PUT', '/locations/:code', ({ params, body }) => {
  const l = getLoc(params.code)
  const name = body.name == null ? l.name : String(body.name).trim()
  const kind = body.kind || l.kind
  if (!name) throw bad('VALIDATION', 'Nhập tên vị trí')
  if (!sim.LKIND[kind]) throw bad('VALIDATION', 'Loại vị trí không hợp lệ')
  if (S.locs.some((x) => x !== l && x.floor === l.floor && x.name.toLowerCase() === name.toLowerCase()))
    throw conflict('LOCATION_DUPLICATE_NAME', 'Tầng này đã có vị trí trùng tên')
  if (kind !== l.kind) {
    const u = sim.locUse(l)
    if (u.length) throw conflict('LOCATION_IN_USE', `Đang được dùng (${u.join('; ')}) nên chưa đổi loại được`, { references: u })
  }
  let x = l.x
  let y = l.y
  if (!l.rw && body.x != null && body.y != null) {
    x = +body.x
    y = +body.y
    if (!(x >= 0 && x <= 1000 && y >= 0 && y <= 440)) throw bad('VALIDATION', 'Toạ độ phải nằm trong khung bản đồ: x từ 0 đến 1000, y từ 0 đến 440')
    if (Math.round(x) === Math.round(l.x) && Math.round(y) === Math.round(l.y)) {
      x = l.x
      y = l.y
    }
  }
  const stK = isStationKind(kind)
  const np = body.ports == null ? (sim.isStation(l) ? sim.stPorts(l) : 1) : portsOf(body)
  if (stK) {
    if (!(np >= 1 && np <= 8)) throw bad('VALIDATION', 'Số cổng sạc phải từ 1 đến 8')
    const busy = sim.chargingAt(l.code).length
    if (np < busy) throw conflict('CHARGING_STATIONS_CAPACITY_IN_USE', `Đang có ${busy} robot sạc tại đây, không giảm xuống ${np} cổng được`)
  }
  const ch = []
  if (name !== l.name) ch.push(`tên "${l.name}" → "${name}"`)
  if (kind !== l.kind) ch.push(`loại ${sim.LKIND[l.kind]} → ${sim.LKIND[kind]}`)
  if (x !== l.x || y !== l.y) ch.push(`toạ độ → ${Math.round(x)}, ${Math.round(y)}`)
  if (stK && np !== sim.stPorts(l)) ch.push(`số cổng sạc ${sim.stPorts(l)} → ${np}`)
  if (!ch.length) return { location: dto(l), changed: false }
  l.name = name
  l.kind = kind
  l.x = x
  l.y = y
  if (stK) l.ports = np
  else delete l.ports
  sim.placeHome()
  sim.log('Sửa vị trí', `${l.code} · ${ch.join(', ')}`)
  changed()
  return { location: dto(l), changed: true }
}, ADMIN)

route('DELETE', '/locations/:code', ({ params }) => {
  const l = getLoc(params.code)
  const bl = sim.locBlockers(l)
  if (bl.length) throw conflict('LOCATION_IN_USE', 'Vị trí đang được dùng, chưa xoá được', { references: bl })
  S.locs = S.locs.filter((x) => x !== l)
  Object.values(sim.MTYPE).forEach((m) => {
    if (m.pickups[l.floor] === l.code) delete m.pickups[l.floor]
  })
  sim.log('Xoá vị trí', `${l.code} · ${l.name}`)
  changed()
  return null
}, ADMIN)

route('PATCH', '/locations/:code/status', ({ params, body }) => {
  if (body.active) {
    const i = hidden.findIndex((x) => x.code === params.code)
    if (i < 0) return dto(getLoc(params.code))
    const [l] = hidden.splice(i, 1)
    S.locs.push(l)
    changed()
    return dto(l)
  }
  const l = getLoc(params.code)
  const bl = sim.locBlockers(l)
  if (bl.length) throw conflict('LOCATION_IN_USE', 'Vị trí đang được dùng, chưa tắt được', { references: bl })
  S.locs = S.locs.filter((x) => x !== l)
  hidden.push(l)
  sim.log('Tắt vị trí', l.code)
  changed()
  return null
}, ADMIN)

route('GET', '/charging-stations', ({ query }) =>
  sim.inFloor(() => ({ items: S.locs.filter((l) => sim.isStation(l) && (!query.floor || l.floor === query.floor)).map(stationDto) })),
)

// lịch sử phiên sạc, mới nhất trước; Operator chỉ thấy tầng mình
route('GET', '/charging-sessions', ({ query, user }) => {
  const page = Number(query.page || 1)
  const pageSize = Number(query.pageSize || 20)
  if (!Number.isInteger(page) || page < 1 || !Number.isInteger(pageSize) || pageSize < 1 || pageSize > 100) throw bad('VALIDATION', 'Dữ liệu gửi lên không hợp lệ')
  const floor = (user.role === 'op' && user.floor) || null
  const rows = listSessions({ robotId: query.robotId, station: query.station, floor })
  return { items: rows.slice((page - 1) * pageSize, page * pageSize), page, pageSize, total: rows.length }
})

route('PATCH', '/charging-stations/:code', ({ params, body }) => {
  const l = getLoc(params.code)
  if (!sim.isStation(l)) throw notFound('Trạm sạc không còn tồn tại')
  const np = Math.round(+body.capacity)
  if (!(np >= 1 && np <= 8)) throw bad('VALIDATION', 'Số cổng sạc phải từ 1 đến 8')
  const busy = sim.chargingAt(l.code).length
  if (np < busy) throw conflict('CHARGING_STATIONS_CAPACITY_IN_USE', `Đang có ${busy} robot sạc tại đây, không giảm xuống ${np} cổng được`)
  if (np !== sim.stPorts(l)) {
    sim.log('Sửa vị trí', `${l.code} · số cổng sạc ${sim.stPorts(l)} → ${np}`)
    l.ports = np
    changed()
  }
  return stationDto(l)
}, ADMIN)

// SC-06 Loại nhiệm vụ & luật (saveMtype, mtypeToggle, saveCfg), SC-08 Danh mục hàng (saveItem), SC-07 Nhật ký và màn Tin nhắn MQTT
import * as sim from '../simulation'
import { route } from '../router'
import { ApiError, bad, conflict } from '../errors'
import { itemDto, missionTypeDto, logDto, mqttDto } from '../dto'
import { invalidate } from '../realtime'
import { hasToday } from '../days'

const { S, MTYPE, RTYPE, PRI } = sim
const ADMIN = { roles: ['ADMIN'] }
const LOGS = { roles: ['SUPERVISOR', 'ADMIN'] }
const missing = (code, detail) => new ApiError(404, code, detail)
const open = (k) => S.tasks.filter((t) => t.type === k && t.status !== 'completed' && t.status !== 'failed').length

// ---------- Mặt hàng ----------
function checkItem(i, rt, body) {
  const name = String(body.name || '').trim()
  const unit = String(body.unit || '').trim()
  const pack = String(body.pack || '').trim()
  const lim = String(body.limitedBy || '').trim()
  const kg = +body.kg
  const cap = +body.capPerSlot
  if (!name) throw bad('VALIDATION', 'Nhập tên mặt hàng')
  if (!unit) throw bad('VALIDATION', 'Nhập đơn vị tính')
  if (S.items.some((x) => x !== i && x.name.toLowerCase() === name.toLowerCase())) throw conflict('ITEMS_DUPLICATE_NAME', 'Đã có mặt hàng trùng tên')
  if (!(kg > 0 && kg <= 30)) throw bad('VALIDATION', 'Khối lượng một đơn vị phải lớn hơn 0 và không quá 30 kg')
  if (!Number.isInteger(cap) || cap < 1 || cap > 500) throw bad('ITEMS_CAPACITY_INVALID', 'Số lượng tối đa mỗi ngăn là số nguyên từ 1 đến 500')
  if (cap * kg > rt.slotKg + 1e-9)
    throw bad('ITEMS_OVER_SLOT', `${cap} ${unit} × ${sim.fkg(kg)} = ${sim.fkg(cap * kg)}, vượt ${rt.slotKg} kg mỗi ngăn của ${rt.name}. Giảm tối đa mỗi ngăn xuống ${Math.floor(rt.slotKg / kg + 1e-9)}.`)
  return { name, unit, kg, cap, pack, lim }
}
const itemChanged = (i, changed) => {
  invalidate('items', 'missionTypes', 'robotTypes', 'logs')
  return { item: itemDto(i), active: !i.off, changed }
}

route('PUT', '/items/:code', ({ params, body }) => {
  const i = S.items.find((x) => x.code === params.code)
  if (!i) throw missing('ITEMS_NOT_FOUND', 'Mặt hàng không còn tồn tại')
  const v = checkItem(i, RTYPE[MTYPE[i.type].robot], body)
  const ch = []
  if (v.name !== i.name) ch.push(`tên → "${v.name}"`)
  if (v.unit !== i.unit) ch.push(`đơn vị → ${v.unit}`)
  if (v.kg !== i.kg) ch.push(`khối lượng ${i.kg} → ${v.kg} kg`)
  if (v.cap !== i.cap) ch.push(`tối đa mỗi ngăn ${i.cap} → ${v.cap}`)
  if (v.pack !== i.pack) ch.push('quy cách')
  if (v.lim !== i.lim) ch.push('giới hạn')
  if (!ch.length) return itemChanged(i, false)
  Object.assign(i, v)
  sim.log('Sửa mặt hàng', `${i.code} · ${ch.join(', ')}`)
  return itemChanged(i, true)
}, ADMIN)

route('POST', '/items', ({ body }) => {
  const code = String(body.code || '').trim().toUpperCase()
  if (!/^[A-Z0-9][A-Z0-9_-]{1,19}$/.test(code)) throw bad('VALIDATION', 'Mã mặt hàng gồm 2 đến 20 ký tự: chữ, số, gạch dưới hoặc gạch ngang (VD: TH-PARA)')
  if (S.items.some((x) => x.code === code)) throw conflict('ITEMS_DUPLICATE_CODE', 'Mã mặt hàng đã tồn tại')
  const m = MTYPE[body.missionType]
  if (!m || m.mode !== 'BATCH') throw bad('VALIDATION', 'Chọn loại nhiệm vụ nhập theo lô')
  const i = { code, type: body.missionType, ...checkItem(null, RTYPE[m.robot], body) }
  S.items.push(i)
  sim.log('Thêm mặt hàng', `${code} · ${i.name} · ${i.type}`)
  return itemChanged(i, true)
}, ADMIN)

route('PATCH', '/items/:code/status', ({ params, body }) => {
  const i = S.items.find((x) => x.code === params.code)
  if (!i) throw missing('ITEMS_NOT_FOUND', 'Mặt hàng không còn tồn tại')
  if (typeof body.active !== 'boolean') throw bad('VALIDATION', 'Dữ liệu gửi lên chưa hợp lệ')
  if (body.active === !i.off) return itemChanged(i, false)
  i.off = !body.active
  sim.log(body.active ? 'Bật mặt hàng' : 'Tắt mặt hàng', i.code)
  return itemChanged(i, true)
}, ADMIN)

// ---------- Loại nhiệm vụ ----------
const typeChanged = (k, changed, schedules = 0) => {
  invalidate('missionTypes', 'items', 'robotTypes', 'logs')
  return { missionType: missionTypeDto(k), changed, schedules }
}

route('PUT', '/mission-types/:type', ({ params, body }) => {
  const k = params.type
  const m = MTYPE[k]
  if (!m) throw missing('MISSION_TYPES_NOT_FOUND', 'Loại nhiệm vụ không còn tồn tại')
  const name = String(body.name || '').trim()
  const rt = String(body.robotType || '')
  const desc = String(body.description || '').trim()
  if (!name) throw bad('VALIDATION', 'Nhập tên loại nhiệm vụ')
  if (Object.entries(MTYPE).some(([x, v]) => x !== k && v.name.toLowerCase() === name.toLowerCase())) throw conflict('MISSION_TYPES_DUPLICATE_NAME', 'Đã có loại nhiệm vụ trùng tên')
  if (!RTYPE[rt]) throw bad('VALIDATION', 'Chọn loại robot thực hiện')
  const n = open(k)
  if (rt !== m.robot && n) throw conflict('MISSION_TYPES_ACTIVE_WORK_EXISTS', `Đang có ${n} nhiệm vụ chưa xong, chưa đổi được loại robot thực hiện`)
  const ch = []
  if (name !== m.name) ch.push(`tên "${m.name}" → "${name}"`)
  if (rt !== m.robot) ch.push(`robot ${m.robot} → ${rt}`)
  if (desc !== (m.desc || '')) ch.push('mô tả')
  const pk = {}
  let to = m.confirmTimeout
  if (m.mode === 'BATCH') {
    const want = body.pickups || {}
    for (const f of S.floors) {
      const v = want[f.code]
      if (v) {
        const l = sim.loc(v)
        if (!l || l.floor !== f.code) throw bad('MISSION_TYPES_PICKUP_LOCATION_NOT_FOUND', 'Điểm lấy phải nằm trên đúng tầng')
        pk[f.code] = v
      }
    }
    if (JSON.stringify(pk) !== JSON.stringify(m.pickups)) ch.push('điểm lấy hàng')
    to = Math.round(+body.confirmTimeout)
    if (!(to >= 30 && to <= 1800)) throw bad('VALIDATION', 'Thời gian chờ khoa lấy hàng phải từ 30 đến 1800 giây')
    if (to !== m.confirmTimeout) ch.push(`thời gian chờ ${m.confirmTimeout} → ${to} s`)
    if (rt !== m.robot) {
      const nr = RTYPE[rt]
      if (!nr.slots) throw bad('MISSION_TYPES_ROBOT_NO_SLOTS', `${nr.name} không có ngăn chứa hàng`)
      const it = S.items.find((i) => i.type === k && i.cap * i.kg > nr.slotKg + 1e-9)
      if (it) throw conflict('MISSION_TYPES_ITEM_OVER_SLOT', `${it.name} cần ${sim.fkg(it.cap * it.kg)} mỗi ngăn, vượt ${nr.slotKg} kg mỗi ngăn của ${nr.name}`)
    }
  }
  if (!ch.length) return typeChanged(k, false)
  if (m.mode === 'BATCH') {
    m.confirmTimeout = to
    m.pickups = pk
  }
  Object.assign(m, { name, robot: rt, desc })
  sim.log('Sửa loại nhiệm vụ', `${k} · ${ch.join(', ')}`)
  return typeChanged(k, true)
}, ADMIN)

route('PATCH', '/mission-types/:type/status', ({ params, body }) => {
  const k = params.type
  const m = MTYPE[k]
  if (!m) throw missing('MISSION_TYPES_NOT_FOUND', 'Loại nhiệm vụ không còn tồn tại')
  if (typeof body.active !== 'boolean') throw bad('VALIDATION', 'Dữ liệu gửi lên chưa hợp lệ')
  if (body.active === !!m.enabled) return typeChanged(k, false)
  if (!body.active) {
    const n = open(k)
    if (n) throw conflict('MISSION_TYPES_ACTIVE_WORK_EXISTS', `Chưa tắt được “${m.name}”: còn ${n} nhiệm vụ chưa xong`)
    const ns = S.schedules.filter((s) => s.type === k).length
    m.enabled = false
    sim.log('Tắt loại nhiệm vụ', m.name + (ns ? ` · ${ns} lịch định kỳ sẽ không chạy` : ''))
    return typeChanged(k, true, ns)
  }
  m.enabled = true
  sim.log('Bật loại nhiệm vụ', m.name)
  return typeChanged(k, true)
}, ADMIN)

// ---------- Cấu hình ----------
const RG = { stopProd: [5, 600, 'Thời gian dừng khi vận hành'], lowBat: [5, 60, 'Ngưỡng pin thấp'], schedWait: [1, 120, 'Thời gian chờ của lịch'], timeout: [2, 120, 'Thời gian mất kết nối'] }
const LB = { stopProd: 'dừng vận hành', lowBat: 'pin thấp', schedWait: 'chờ lịch', timeout: 'mất kết nối' }
const configDto = () => ({ ...S.config, priorities: PRI })

route('PUT', '/config', ({ body }) => {
  const c = S.config
  const nv = {}
  for (const k in RG) {
    const [a, b, n] = RG[k]
    nv[k] = +body[k]
    if (!Number.isInteger(nv[k]) || nv[k] < a || nv[k] > b) throw bad('CONFIG_INVALID_REQUEST', `${n} phải là số nguyên từ ${a} đến ${b}`)
  }
  const lv = {}
  const w = {}
  Object.keys(PRI).forEach((k) => {
    lv[k] = +(body.levels || {})[k]
    w[k] = +(body.w || {})[k]
  })
  if (Object.values(lv).some((v) => !Number.isInteger(v) || v < 0 || v > 200)) throw bad('CONFIG_INVALID_REQUEST', 'Điểm mức ưu tiên phải là số nguyên từ 0 đến 200')
  if (!(lv.NORMAL < lv.HIGH && lv.HIGH < lv.URGENT)) throw bad('CONFIG_INVALID_REQUEST', 'Điểm phải tăng dần: Thường < Cao < Khẩn')
  if (Object.values(w).some((v) => !Number.isInteger(v) || v < 1 || v > 50)) throw bad('CONFIG_INVALID_REQUEST', 'Trọng số AI phải là số nguyên từ 1 đến 50')
  if (!(w.NORMAL <= w.HIGH && w.HIGH <= w.URGENT)) throw bad('CONFIG_INVALID_REQUEST', 'Trọng số AI phải không giảm: Thường ≤ Cao ≤ Khẩn')
  const beta = body.beta === null || body.beta === '' || body.beta === undefined ? NaN : +body.beta
  if (!(beta >= 0 && beta <= 1)) throw bad('CONFIG_INVALID_REQUEST', 'β phải từ 0 đến 1')
  const ch = []
  for (const k in nv) if (nv[k] !== c[k]) ch.push(`${LB[k]} ${c[k]} → ${nv[k]}`)
  Object.keys(PRI).forEach((k) => {
    if (lv[k] !== c.levels[k]) ch.push(`mức ${PRI[k]} ${c.levels[k]} → ${lv[k]}`)
    if (w[k] !== c.w[k]) ch.push(`trọng số AI ${PRI[k]} ${c.w[k]} → ${w[k]}`)
  })
  if (beta !== c.beta) ch.push(`β ${c.beta} → ${beta}`)
  if (!ch.length) return { config: configDto(), changed: false }
  Object.assign(c, nv)
  Object.assign(c.levels, lv)
  Object.assign(c.w, w)
  c.beta = beta
  sim.log('Sửa cấu hình', ch.join('; '))
  invalidate('config', 'logs', 'robots', 'charging')
  return { config: configDto(), changed: true }
}, ADMIN)

// ---------- Nhật ký ----------
const SYSTEM = 'Hệ thống'
function logsOf(query) {
  const who = query.who || 'all'
  const act = query.act || 'all'
  const q = String(query.q || '').toLowerCase()
  return S.logs
    .map((l, i) => logDto(l, i))
    .reverse()
    .filter((l) => hasToday(query) && (who === 'all' || l.who === who) && (act === 'all' || l.act === act) && (!q || (l.obj + ' ' + l.act + ' ' + l.who).toLowerCase().includes(q)))
}

route('GET', '/logs', ({ query }) => {
  const all = logsOf(query)
  const pageSize = Math.min(300, Math.max(1, +query.pageSize || 300))
  const page = Math.max(1, +query.page || 1)
  return {
    items: all.slice((page - 1) * pageSize, page * pageSize),
    page,
    pageSize,
    total: all.length,
    actors: [...new Set(S.logs.map((l) => l.who || SYSTEM))],
    actions: [...new Set(S.logs.map((l) => l.act))].sort(),
  }
}, LOGS)

const cell = (v) => {
  const s = String(v ?? '')
  return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'
}

route('GET', '/logs/export', ({ query }) => {
  const day = new Date().toISOString().slice(0, 10)
  const rows = logsOf(query).reverse().map((l) => [`${day} ${l.t}:00`, cell(l.who), cell(l.role), cell(l.act), cell(l.obj)].join(','))
  const text = ['Thời điểm,Người / hệ thống,Vai trò,Hành động,Đối tượng', ...rows].join('\r\n') + '\r\n'
  return new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })
}, LOGS)

// ---------- Tin nhắn MQTT (S.mqtt của engine) ----------
const periodic = (m) => m.payload.status && !m.payload.event && m.payload.status !== 'IDLE'

route('GET', '/dev/mqtt-messages', ({ query }) => {
  const all = query.includeState === true || query.includeState === 'true'
  return { items: S.mqtt.filter((m) => all || !periodic(m)).slice().reverse().slice(0, 80).map(mqttDto) }
}, ADMIN)

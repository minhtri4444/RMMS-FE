// SC-03: thêm/sửa/xoá tầng, ảnh nền (saveFloor, floorDelDo, bgClear của engine) và bản đồ dẫn đường (docs/03 D1–D4)
import * as sim from '../simulation'
import { route } from '../router'
import { ApiError, bad, conflict, notFound } from '../errors'
import { floorDto } from '../dto'
import { invalidate } from '../realtime'
import { SIZE_M, activeTrips, copyNav, dropNav, liveGraph, modeOf, navOf } from '../navMap'

const { S } = sim
const ADMIN = { roles: ['ADMIN'] }
const MAX_BG = Math.floor((2 * 1024 * 1024) / 3) * 4 + 200 // ảnh 2 MB viết thành data URL
const changed = () => invalidate('floors', 'map', 'locations', 'charging')

const getFloor = (code) => {
  const f = S.floors.find((x) => x.code === code)
  if (!f) throw notFound('Tầng không còn tồn tại')
  return f
}
const dto = (f) => floorDto(f, true, modeOf(f.code))

route('POST', '/floors', ({ body }) => {
  const name = String(body.name || '').trim()
  const desc = String(body.description || '').trim()
  if (!name) throw bad('VALIDATION', 'Nhập tên tầng')
  if (S.floors.some((f) => f.name.toLowerCase() === name.toLowerCase())) throw conflict('FLOOR_DUPLICATE_NAME', 'Đã có tầng trùng tên')
  const code = String(body.code || '').trim().toUpperCase()
  if (!/^[A-Z0-9_-]{1,8}$/.test(code)) throw bad('VALIDATION', 'Mã tầng gồm 1 đến 8 ký tự: chữ, số, gạch dưới hoặc gạch ngang (VD: F4)')
  if (S.floors.some((f) => f.code === code)) throw conflict('FLOOR_DUPLICATE_CODE', 'Mã tầng đã tồn tại')
  const src = body.copyFrom || ''
  const sf = S.floors.find((f) => f.code === src)
  if (src && !sf) throw notFound('Tầng dùng để sao chép không còn tồn tại')
  const f = { code, name, desc, bg: sf ? sf.bg : null }
  S.floors.push(f)
  let n = 0
  if (sf)
    S.locs.filter((l) => l.floor === src).forEach((l) => {
      const nc = l.code.startsWith(src + '-') ? code + l.code.slice(src.length) : code + '-' + l.code
      if (sim.loc(nc)) return
      S.locs.push({ ...l, code: nc, floor: code, added: false })
      n++
    })
  if (sf) copyNav(src, code)
  sim.log('Thêm tầng', `${code} · ${name}${sf ? ` · sao chép ${n} vị trí từ ${src}` : ''}`)
  changed()
  return { floor: dto(f), copied: n }
}, ADMIN)

route('PUT', '/floors/:code', ({ params, body }) => {
  const f = getFloor(params.code)
  const name = body.name == null ? f.name : String(body.name).trim()
  const desc = body.description == null ? f.desc || '' : String(body.description).trim()
  if (!name) throw bad('VALIDATION', 'Nhập tên tầng')
  if (S.floors.some((x) => x !== f && x.name.toLowerCase() === name.toLowerCase())) throw conflict('FLOOR_DUPLICATE_NAME', 'Đã có tầng trùng tên')
  const bg = body.background
  if (bg) {
    if (!/^data:image\//i.test(bg)) throw bad('VALIDATION', 'Chỉ nhận file ảnh (PNG, JPG, SVG)')
    if (bg.length > MAX_BG) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'Ảnh lớn hơn 2 MB. Hãy giảm kích thước rồi tải lại.')
  }
  const old = f.name
  const textChanged = old !== name || (f.desc || '') !== desc
  const bgChanged = bg != null && (bg || null) !== (f.bg || null)
  if (!textChanged && !bgChanged) return { floor: dto(f), changed: false }
  f.name = name
  f.desc = desc
  if (textChanged) sim.log('Sửa tầng', `${f.code} · "${old}" → "${name}"`)
  if (bgChanged) {
    f.bg = bg || null
    sim.log(bg ? 'Tải bản đồ' : 'Gỡ ảnh nền tầng', f.code)
  }
  changed()
  return { floor: dto(f), changed: true }
}, ADMIN)

route('DELETE', '/floors/:code', ({ params }) => {
  const f = getFloor(params.code)
  const u = sim.floorUse(f.code)
  const bl = []
  if (S.floors.length <= 1) bl.push('Đây là tầng duy nhất của bệnh viện')
  if (u.robots) bl.push(`Còn ${u.robots} robot gắn với tầng này. Ngừng dùng robot trước.`)
  if (u.open) bl.push(`Còn ${u.open} nhiệm vụ chưa xong trên tầng này`)
  if (bl.length) throw conflict('FLOOR_IN_USE', 'Không thể xoá tầng này', { references: bl })
  S.locs = S.locs.filter((l) => l.floor !== f.code)
  S.schedules = S.schedules.filter((s) => s.floor !== f.code)
  S.floors = S.floors.filter((x) => x !== f)
  Object.values(sim.MTYPE).forEach((m) => delete m.pickups[f.code])
  const f0 = S.floors[0].code
  if (S.floor === f.code) S.floor = f0
  if (S.manual.floor === f.code) {
    S.manual.floor = f0
    const dp = S.locs.find((l) => l.floor === f0 && l.kind === 'DEPT')
    S.manual.dest = dp ? dp.code : ''
  }
  S.importRows = null
  dropNav(f.code)
  sim.log('Xoá tầng', `${f.code} · ${f.name} · ${u.locs} vị trí`)
  changed()
  invalidate('tasks', 'users')
  return null
}, ADMIN)

// ---------- bản đồ dẫn đường ----------
route('GET', '/floors/:code/map-versions', ({ params }) => {
  getFloor(params.code)
  return { items: [...navOf(params.code).versions].reverse() }
}, ADMIN)

const NODE_TYPES = ['WAYPOINT', 'STOP', 'CHARGER']
const invalid = (errors) =>
  bad('MAP_INVALID', `File bản đồ chưa hợp lệ: ${errors[0]}${errors.length > 1 ? ` (và ${errors.length - 1} lỗi khác)` : ''}`, { errors })

// D1: cùng các câu kiểm của backend (MapService.ValidatePackage)
function validate(pkg) {
  const errors = []
  const w = +pkg.widthM
  const h = +pkg.heightM
  if (!(w > 0) || !(h > 0)) errors.push('Kích thước tầng (widthM, heightM) hoặc dữ liệu chung không hợp lệ.')
  const nodes = Array.isArray(pkg.nodes) ? pkg.nodes : []
  const edges = Array.isArray(pkg.edges) ? pkg.edges : []
  if (!nodes.length) errors.push('Bản đồ cần ít nhất một điểm.')
  if (!edges.length) errors.push('Bản đồ cần ít nhất một đoạn đường.')
  const codes = new Set()
  const ok = []
  nodes.forEach((n) => {
    const code = String(n?.code || '').trim()
    if (!code || !n.nodeType) return errors.push('Có điểm thiếu mã hoặc loại.')
    if (codes.has(code)) return errors.push(`Trùng mã điểm ${code}.`)
    codes.add(code)
    const type = String(n.nodeType).trim().toUpperCase()
    if (!NODE_TYPES.includes(type)) return errors.push(`Loại của điểm ${code} phải là WAYPOINT, STOP hoặc CHARGER.`)
    if (!(n.x >= 0 && n.x <= w && n.y >= 0 && n.y <= h)) return errors.push(`Điểm ${code} nằm ngoài tầng.`)
    ok.push({ code, type, x: +n.x, y: +n.y })
  })
  const linked = new Set()
  const keys = new Set()
  let edgeCount = 0
  edges.forEach((e) => {
    const from = String(e?.from || '').trim()
    const to = String(e?.to || '').trim()
    if (!from || !to || !(e.distanceMeters > 0)) return errors.push('Có đoạn đường thiếu điểm đầu, điểm cuối hoặc độ dài.')
    if (from === to) return errors.push(`Đoạn ${from} → ${to} nối một điểm với chính nó.`)
    if (!codes.has(from) || !codes.has(to)) return errors.push(`Đoạn ${from} → ${to} trỏ tới điểm không có.`)
    const both = e.isBidirectional !== false
    const key = both && from > to ? `${to}|${from}|B` : `${from}|${to}|${both ? 'B' : 'D'}`
    if (keys.has(key)) return errors.push(`Trùng đoạn ${from} → ${to}.`)
    keys.add(key)
    linked.add(from)
    linked.add(to)
    edgeCount++
  })
  if (edgeCount) ok.filter((n) => !linked.has(n.code)).forEach((n) => errors.push(`Điểm ${n.code} tách rời, không nối với đoạn đường nào.`))
  return { errors, nodes: ok, edgeCount, size: [w, h] }
}

route('POST', '/floors/:code/map-versions', async ({ params, body, user }) => {
  const f = getFloor(params.code)
  const file = body instanceof FormData ? body.get('file') : null
  if (!file) throw bad('IMPORT_NO_FILE', 'Chưa chọn file')
  if (file.size > 2 * 1024 * 1024) throw new ApiError(413, 'PAYLOAD_TOO_LARGE', 'File bản đồ lớn hơn 2 MB')
  if (!/\.json$/i.test(file.name || '')) throw invalid(['File bản đồ phải là file .json'])
  let pkg
  try {
    pkg = JSON.parse(await file.text())
  } catch {
    throw invalid(['Không đọc được nội dung JSON'])
  }
  if (!pkg || typeof pkg !== 'object') throw invalid(['File không có bản đồ'])
  const { errors, nodes, edgeCount, size } = validate(pkg)
  if (errors.length) throw invalid(errors)
  const nav = navOf(f.code)
  const codes = new Set(nodes.map((n) => n.code))
  const affected = S.locs.filter((l) => l.floor === f.code && !codes.has(l.code)).map((l) => l.code).sort()
  const current = new Set(liveGraph(f.code).nodes.map((n) => n.code))
  const added = nodes.filter((n) => !current.has(n.code)).map((n) => n.code)
  const warnings = []
  if (affected.length)
    warnings.push(`Bản nháp thiếu điểm của ${affected.length} vị trí đang dùng (${affected.join(', ')}). Chưa phát hành được cho tới khi thêm lại các điểm này hoặc tắt các vị trí đó (D2).`)
  if (added.length)
    warnings.push(`Có ${added.length} điểm mới chưa có trong world Webots (${added.slice(0, 8).join(', ')}${added.length > 8 ? ', …' : ''}). Robot đi thẳng giữa các điểm, hãy chắc đoạn đường mới không xuyên tường.`)
  const version = {
    version: Math.max(0, ...nav.versions.map((v) => v.version)) + 1,
    status: 'DRAFT',
    nodes: nodes.length,
    edges: edgeCount,
    importedAt: sim.hhmm(S.simT),
    importedBy: user.name,
    publishedAt: null,
    draft: { nodes, size },
  }
  nav.versions.push(version)
  sim.log('Tải bản đồ dẫn đường', `${f.code} · bản ${version.version}`)
  changed()
  const { draft: _draft, ...out } = version
  return { version: out, warnings, affectedLocations: affected }
}, ADMIN)

route('POST', '/floors/:code/map-versions/:version/publish', ({ params }) => {
  const f = getFloor(params.code)
  const nav = navOf(f.code)
  const v = nav.versions.find((x) => x.version === +params.version)
  if (!v) throw notFound('Không có phiên bản bản đồ này')
  if (v.status !== 'DRAFT') throw conflict('MAP_VERSION_NOT_DRAFT', 'Chỉ phát hành được bản nháp')
  const codes = new Set(v.draft.nodes.map((n) => n.code))
  const lost = S.locs.filter((l) => l.floor === f.code && !codes.has(l.code)).map((l) => l.code).sort()
  if (lost.length) throw conflict('MAP_NODE_IN_USE', `Bản đồ mới thiếu điểm của vị trí đang dùng: ${lost.join(', ')}`, { references: lost })
  // World Webots dựng từ bản đang phát hành: không đổi khung, không dời điểm đã có quá 0,05 m
  const [w, h] = v.draft.size
  const moved = []
  if (Math.abs(w - SIZE_M[0]) > 0.05 || Math.abs(h - SIZE_M[1]) > 0.05) moved.push(`kích thước tầng ${SIZE_M[0]} × ${SIZE_M[1]} m`)
  const now = new Map(liveGraph(f.code).nodes.map((n) => [n.code, n]))
  v.draft.nodes.forEach((n) => {
    const at = now.get(n.code)
    if (at && Math.hypot(at.x / 10 - n.x, (SIZE_M[1] * 10 - at.y) / 10 - n.y) > 0.05) moved.push(n.code)
  })
  if (moved.length)
    throw conflict('MAP_WORLD_MISMATCH', `Bản đồ mới dời ${moved.join(', ')} khỏi chỗ cũ, robot Webots sẽ đi lệch. Giữ nguyên toạ độ các điểm đã có rồi tải lại.`, { references: moved })
  // Tầng đã có bản đồ: chỉ đổi đường đi khi đang bảo trì và không còn chuyến chạy
  if (nav.versions.some((x) => x.status === 'PUBLISHED')) {
    const n = activeTrips(f.code)
    if (nav.mode === 'NORMAL')
      throw conflict('MAP_NEEDS_MAINTENANCE', n
        ? `Tầng đang có ${n} chuyến chạy nên chưa phát hành được. Bấm “Bảo trì tầng”, chờ các chuyến này xong rồi phát hành.`
        : 'Tầng đang nhận chuyến mới nên chưa phát hành được. Bấm “Bảo trì tầng” rồi phát hành lại.')
    if (n) throw conflict('MAP_NEEDS_MAINTENANCE', `Còn ${n} chuyến đang chạy trên tầng. Chờ các chuyến này xong rồi phát hành.`)
  }
  nav.versions.forEach((x) => {
    if (x.status === 'PUBLISHED') x.status = 'ARCHIVED'
  })
  v.status = 'PUBLISHED'
  v.publishedAt = sim.hhmm(S.simT)
  sim.log('Phát hành bản đồ', `${f.code} · bản ${v.version}`)
  changed()
  const { draft: _draft, ...out } = v
  return out
}, ADMIN)

route('PATCH', '/floors/:code/edges/:edge', ({ params, body }) => {
  const f = getFloor(params.code)
  const code = decodeURIComponent(params.edge)
  if (!liveGraph(f.code).edges.some((e) => e.code === code)) throw notFound('Không có đoạn đường này trên bản đồ đang dùng')
  const nav = navOf(f.code)
  const reason = body.blocked ? String(body.reason || '').trim() || 'Khoá tạm thời' : null
  if (body.blocked) nav.blocked[code] = reason
  else delete nav.blocked[code]
  sim.log(body.blocked ? 'Khoá đoạn đường' : 'Mở đoạn đường', `${f.code} · ${code}${reason ? ' · ' + reason : ''}`)
  changed()
  return { code, blocked: !!body.blocked, reason }
}, ADMIN)

route('POST', '/floors/:code/maintenance', ({ params, body }) => {
  const f = getFloor(params.code)
  const nav = navOf(f.code)
  const n = activeTrips(f.code)
  nav.mode = body.enabled ? (n ? 'DRAINING' : 'MAINTENANCE') : 'NORMAL'
  sim.log(body.enabled ? 'Bật bảo trì tầng' : 'Tắt bảo trì tầng', `${f.code} · ${n} chuyến đang chạy`)
  changed()
  return { floor: f.code, operationMode: nav.mode, activeTripCount: n }
}, ADMIN)

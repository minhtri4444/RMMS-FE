import * as sim from '../simulation'
import { route } from '../router'
import { ApiError, bad, conflict, notFound } from '../errors'
import { taskDto, clock, todayLabel } from '../dto'
import { includeNew } from '../draft'
import { invalidate } from '../realtime'

const { S } = sim

// ---------- Đơn lẻ ----------
const rowOf = (body) => ({
  row: 1,
  req: '',
  dest: String(body.department || '').trim(),
  item: String(body.itemCode || '').trim().toUpperCase(),
  qty: String(body.quantity ?? '').trim(),
  pri: body.priority || 'NORMAL',
  deadline: String(body.deadline || '').trim(),
  note: String(body.note || '').trim(),
})

function rowDto(r) {
  const it = sim.itemOf(r.item)
  const l = sim.loc(r.dest)
  return {
    row: r.row,
    requestCode: r.req || null,
    department: r.dest,
    departmentName: l ? l.name : null,
    itemCode: r.item,
    itemName: it ? it.name : null,
    unit: it ? it.unit : null,
    quantity: r.qty,
    priority: r.pri,
    deadline: r.deadline || null,
    deadlineText: r.deadline || null,
    note: r.note || '',
    missionType: r.type || null,
    typeName: r.type ? sim.MTYPE[r.type].name : null,
    floor: r.floor || null,
    pickupName: r.type && r.floor && sim.pickupOf(r.type, r.floor) ? sim.pickupOf(r.type, r.floor).name : null,
    capPerSlot: it ? it.cap : null,
    valid: !r.err,
    error: r.err || null,
    // mỗi phần tử = một nhiệm vụ = một ngăn
    parts: r.parts ? r.parts.map((q) => ({ quantity: q, weightKg: +(q * it.kg).toFixed(3) })) : null,
  }
}

route('POST', '/requests/preview', ({ body }) => {
  const r = rowOf(body)
  r.err = sim.validate(r)
  return rowDto(r)
}, { roles: ['OPERATOR'] })

// Như backend: cùng mã form và cùng nội dung → trả đơn đã tạo; form khác mà giống hệt đơn trong 2 phút qua → hỏi lại
const sentForms = new Map()
const SIMILAR_WITHIN = 120 // giây
function similarTo(r) {
  const same = S.tasks.filter((t) => t.dest === r.dest && t.item === r.item && t.status !== 'cancelled' && S.simT - t.createdT <= SIMILAR_WITHIN)
  const code = [...new Set(same.map((t) => t.req))].find((q) => same.filter((t) => t.req === q).reduce((sum, t) => sum + t.qty, 0) === +r.qty)
  return code && same.find((t) => t.req === code)
}

route('POST', '/requests', ({ body, key, user }) => {
  const r = rowOf(body)
  const form = key && JSON.stringify([user.u, key, r])
  if (sentForms.has(form)) {
    const code = sentForms.get(form)
    return { requestCode: code, tasks: S.tasks.filter((t) => t.req === code).map(taskDto) }
  }
  const err = sim.validate(r)
  if (err) throw bad('VALIDATION', err)
  const similar = form && !body.confirmDuplicate && similarTo(r)
  if (similar)
    throw conflict('REQUEST_DUPLICATE', `Đơn giống hệt vừa được tạo lúc ${sim.hhmm(similar.createdT)} (${similar.req}). Nếu khoa cần thêm thật thì bấm “Vẫn tạo đơn mới”.`)
  const it = sim.itemOf(r.item)
  const l = sim.loc(r.dest)
  const id = sim.nextImportId()
  const ts = sim.createReq({ dest: l.code, item: it.code, qty: +r.qty, pri: r.pri, deadline: r.deadline, note: r.note }, { imp: id })
  S.imports.push({ id, file: 'Tạo đơn lẻ', by: S.user.name, t: S.simT, total: 1, ok: 1, bad: 0, gen: ts.length })
  sim.log('Tạo nhiệm vụ', `${ts[0].req} · ${ts.map((t) => t.id).join(', ')}`)
  sim.emit('info', `Operator tạo ${ts.length} nhiệm vụ (${ts[0].req}): ${it.name} × ${r.qty} ${it.unit} → ${l.name}`)
  includeNew('Tự soạn vì có đơn mới vào hàng chờ')
  invalidate('tasks', 'imports', 'events')
  if (form) sentForms.set(form, ts[0].req)
  return { requestCode: ts[0].req, tasks: ts.map(taskDto) }
}, { roles: ['OPERATOR'] })

route('GET', '/requests/:code', ({ params }) => {
  const ts = S.tasks.filter((t) => t.req === params.code)
  if (!ts.length) throw notFound('Không có yêu cầu này')
  return { requestCode: params.code, tasks: ts.map(taskDto) }
})

// ---------- Import Excel ----------
const drafts = new Map() // lô DRAFT: chưa tạo nhiệm vụ
let draftSeq = 1

// Như backend: dòng giống hệt một dòng đã nhập (cùng mã yêu cầu, khoa, món, số lượng; không có mã thì giống cả dòng) mà đơn chưa bị huỷ hết
const importedRows = []
const rowKey = (r) => JSON.stringify(r.req ? [r.req, r.dest, r.item, +r.qty] : ['', r.dest, r.item, +r.qty, r.pri, r.deadline, r.note])
const importedBefore = (r) =>
  r.err
    ? undefined
    : importedRows.findLast((x) => x.key === rowKey(r) && S.tasks.some((t) => t.imp === x.imp && t.item === r.item && t.dest === r.dest && t.status !== 'cancelled'))

function draftDto(d) {
  const rows = d.rows.map((r) => {
    const before = importedBefore(r)
    return before ? { ...rowDto(r), imported: { at: `${clock(before.at)} ngày ${todayLabel()}`, fileName: before.file } } : rowDto(r)
  })
  const ok = rows.filter((r) => r.valid)
  const count = (list) => list.reduce((a, r) => a + r.parts.length, 0)
  return {
    id: d.id,
    fileId: d.fileRef ?? null,
    status: 'DRAFT',
    fileName: d.file,
    warning: d.warn || '',
    rows,
    summary: {
      total: rows.length,
      valid: ok.length,
      invalid: rows.length - ok.length,
      tasks: count(ok),
      requests: new Set(ok.map((r) => r.requestCode || 'row' + r.row)).size,
      imported: ok.filter((r) => r.imported).length,
      newTasks: count(ok.filter((r) => !r.imported)),
    },
  }
}

function newDraft(file, cells, extra = {}) {
  const d = { id: 'DR-' + String(draftSeq++).padStart(3, '0'), file, rows: cells.map(([n, c]) => sim.mkRow(n, c)), ...extra }
  drafts.set(d.id, d)
  return draftDto(d)
}

const norm = (v) => String(v ?? '').trim()

// Đọc file .xlsx theo mẫu RMMS-YC (bản thật: backend .NET đọc file, trả cùng dạng kết quả)
async function parseWorkbook(file) {
  const name = file.name || 'file'
  if (!/\.xlsx$/i.test(name))
    throw bad('IMPORT_NOT_XLSX', `RMMS chỉ nhận file Excel theo mẫu (.xlsx). “${name}” không phải file mẫu. Hãy dùng file mẫu tải từ RMMS, điền rồi gửi lại.`)
  const XLSX = await import('xlsx')
  let wb
  try {
    wb = XLSX.read(await file.arrayBuffer(), { type: 'array' })
  } catch {
    throw bad('IMPORT_UNREADABLE', 'Không đọc được file Excel này. File có thể bị hỏng hoặc có mật khẩu.')
  }
  const plain = (n) => n.normalize('NFD').replace(/[̀-ͯ]/g, '').replace('đ', 'd')
  const sn = wb.SheetNames.find((n) => /^yeu ?cau$/i.test(plain(n))) || wb.SheetNames[0]
  const meta = wb.Sheets['_RMMS']
  const ver = meta && meta.A1 ? String(meta.A1.v) : ''
  const aoa = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, blankrows: false, raw: true })
  const hi = aoa.findIndex((row) => row.some((c) => /^(mã hàng|item_code)$/i.test(norm(c))))
  if (hi < 0)
    throw bad('IMPORT_NO_HEADER', `Không thấy dòng tiêu đề của mẫu trong sheet “${sn}”. Cần các cột: ${sim.XCOLS.map((c) => c[1]).join(', ')}.`)
  const hdr = aoa[hi].map((c) => norm(c).toLowerCase())
  const idx = sim.XCOLS.map(([, vn, en]) => hdr.findIndex((h) => h === vn.toLowerCase() || h === en))
  const miss = sim.XCOLS.filter((c, k) => idx[k] < 0 && !['req', 'note', 'dl'].includes(c[0])).map((c) => c[1])
  if (miss.length) throw bad('IMPORT_MISSING_COLUMNS', 'File thiếu cột: ' + miss.join(', ') + '. Hãy dùng đúng file mẫu.')
  const cells = aoa
    .slice(hi + 1)
    .map((row, k) => [hi + 2 + k, row])
    .filter(([, row]) => row.some((c) => norm(c) !== ''))
    .map(([n, row]) => [n, idx.map((j, col) => (j < 0 ? '' : col === 5 ? sim.excelTime(row[j]) : row[j]))])
  const warn = ver.startsWith('RMMS-YC')
    ? ver !== sim.TPL_VER
      ? `File dùng mẫu cũ (${ver}), mẫu hiện tại là ${sim.TPL_VER}. Danh mục có thể đã đổi.`
      : ''
    : 'File không có dấu phiên bản mẫu RMMS (sheet _RMMS). Kiểm tra kỹ từng dòng.'
  return { name, cells, warn }
}

route('POST', '/imports', async ({ body }) => {
  const file = body instanceof FormData ? body.get('file') : null
  if (!file) throw bad('IMPORT_NO_FILE', 'Chưa chọn file')
  const { name, cells, warn } = await parseWorkbook(file)
  return newDraft(name, cells, { warn })
}, { roles: ['OPERATOR'] })

// Chỉ có ở mock: nạp bộ dòng mẫu để thử màn hình khi chưa có file
route('POST', '/imports/sample', () =>
  newDraft('yeu-cau-mau-khoa.xlsx', sim.SAMPLE_ROWS.map((q, i) => [i + 2, q]), { warn: '' }), { roles: ['OPERATOR'] })

route('POST', '/hospital-files/:id/import', ({ params }) => {
  const f = S.files.find((x) => x.id === params.id)
  if (!f || !f.arrived) throw notFound('File này không còn trong hộp thư')
  return newDraft(f.name, f.rows.map((q, i) => [i + 2, q]), { fileRef: f.id, warn: '' })
}, { roles: ['OPERATOR'] })

// Như backend: file có dòng của tầng nào thì tầng đó thấy; không nhận ra khoa nào thì tầng nào cũng thấy
const forFloor = (f, floor) => {
  const floors = f.rows.map((q) => sim.loc(q.dest)?.floor).filter(Boolean)
  return !floor || !floors.length || floors.includes(floor)
}

route('GET', '/hospital-files', ({ user }) => ({
  items: S.files
    .filter((f) => f.arrived && forFloor(f, user.floor))
    .map((f) => ({ id: f.id, fileName: f.name, from: f.from, receivedAt: clock(f.at), rows: f.rows.length, imported: !!f.opened }))
    .reverse(),
}), { roles: ['OPERATOR'] })

route('GET', '/imports/template', async () => {
  const XLSX = await import('xlsx')
  const wb = XLSX.utils.book_new()
  const head = sim.XCOLS.map((c) => c[1])
  const ws = XLSX.utils.aoa_to_sheet([head, ['', 'F2-ICU', 'TH-NACL', 20, 'Thường', '', 'Dòng ví dụ, xoá trước khi gửi']])
  ws['!cols'] = [14, 16, 16, 10, 10, 10, 34].map((wch) => ({ wch }))
  XLSX.utils.book_append_sheet(wb, ws, 'YeuCau')
  const cat = [
    ['Mã hàng', 'Tên hàng', 'Loại việc', 'Đơn vị', 'Tối đa mỗi ngăn'],
    ...S.items.map((i) => [i.code, i.name, sim.MTYPE[i.type].name, i.unit, i.cap]),
    [],
    ['Mã khoa', 'Tên khoa', 'Tầng'],
    ...S.locs.filter((l) => l.kind === 'DEPT').map((l) => [l.code, l.name, l.floor]),
  ]
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(cat), 'DanhMuc')
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([[sim.TPL_VER]]), '_RMMS')
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}, { roles: ['OPERATOR'] })

const getDraft = (id) => {
  const d = drafts.get(id)
  if (!d) throw new ApiError(404, 'IMPORT_NOT_FOUND', 'Lô import này không còn (đã tạo nhiệm vụ hoặc đã bỏ)')
  return d
}

// Bản nháp Operator bỏ dở (tải lại trang, sang màn khác)
route('GET', '/imports/current', () => {
  const d = [...drafts.values()].pop()
  if (d) d.rows.forEach((r) => (r.err = sim.validate(r)))
  return { draft: d ? draftDto(d) : null }
}, { roles: ['OPERATOR'] })

route('GET', '/imports/:id', ({ params }) => {
  const d = getDraft(params.id)
  d.rows.forEach((r) => (r.err = sim.validate(r))) // hạn giao có thể vừa qua trong lúc Operator xem
  return draftDto(d)
})

route('POST', '/imports/:id/commit', ({ params, body }) => {
  const d = getDraft(params.id)
  d.rows.forEach((r) => (r.err = sim.validate(r)))
  const valid = d.rows.filter((r) => !r.err)
  if (!valid.length) throw bad('IMPORT_NO_VALID_ROWS', 'Không còn dòng hợp lệ')
  const again = valid.filter(importedBefore)
  const ok = body?.includeImported ? valid : valid.filter((r) => !again.includes(r))
  if (again.length && (body?.includeImported == null || !ok.length))
    throw conflict(
      'IMPORT_DUPLICATE',
      `${again.length} dòng giống hệt dòng đã nhập trước đó. Hãy chọn chỉ tạo dòng mới, hoặc tạo lại cả các dòng này nếu khoa cần thêm thật.`,
    )
  const id = sim.nextImportId()
  let gen = 0
  ok.forEach((r) => {
    gen += sim.createReq({ req: r.req || null, dest: r.dest, item: r.item, qty: +r.qty, pri: r.pri, deadline: r.deadline, note: r.note }, { file: d.file, imp: id }).length
  })
  importedRows.push(...ok.map((r) => ({ key: rowKey(r), at: S.simT, file: d.file, imp: id })))
  S.imports.push({ id, file: d.file, by: S.user.name, t: S.simT, total: d.rows.length, ok: ok.length, bad: d.rows.length - ok.length, gen })
  const f = d.fileRef && S.files.find((x) => x.id === d.fileRef)
  if (f) f.opened = true
  sim.log('Import nhiệm vụ', `${id} · ${d.file} · ${ok.length}/${d.rows.length} dòng hợp lệ, sinh ${gen} nhiệm vụ`)
  sim.emit('info', `Operator import ${d.file}: ${ok.length} dòng hợp lệ → ${gen} nhiệm vụ`)
  drafts.delete(d.id)
  includeNew('Tự soạn vì có đơn mới từ file Excel')
  invalidate('tasks', 'imports', 'hospitalFiles', 'events')
  return { id, status: 'COMMITTED', fileName: d.file, accepted: ok.length, skipped: valid.length - ok.length, rejected: d.rows.length - valid.length, tasks: gen }
}, { roles: ['OPERATOR'] })

route('DELETE', '/imports/:id', ({ params }) => {
  drafts.delete(params.id)
  return { ok: true }
}, { roles: ['OPERATOR'] })

route('GET', '/imports', () => ({
  items: [...S.imports].reverse().map((i) => ({
    id: i.id,
    fileName: i.file,
    by: i.by,
    time: clock(i.t),
    total: i.total,
    accepted: i.ok,
    rejected: i.bad,
    tasks: i.gen,
    status: 'COMMITTED',
  })),
}))

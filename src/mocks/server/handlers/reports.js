// SC-20 Tổng quan, SC-21 Báo cáo vận hành và xuất file, SC-23 Hiệu suất robot, SC-22 chi tiết một lô
import * as sim from '../simulation'
import { route } from '../router'
import { bad, forbidden, notFound } from '../errors'
import { dashboardDto, perfDto, planDetailDto, reportDto } from '../dto'

const { S } = sim
const SUP = { roles: ['SUPERVISOR'] }
const MAX_DAYS = 93

route('GET', '/dashboard/overview', () => dashboardDto(), SUP)

// from/to (yyyy-MM-dd) chỉ quyết định số ngày; hôm nay là số liệu của mô phỏng, các ngày trước là dữ liệu mẫu
function daysOf(query) {
  const from = Date.parse(query.from)
  const to = Date.parse(query.to)
  if (isNaN(from) || isNaN(to) || from > to) throw bad('REPORT_INVALID_QUERY', 'Khoảng ngày của báo cáo không hợp lệ')
  const n = Math.round((to - from) / 86400000) + 1
  if (n > MAX_DAYS) throw bad('REPORT_RANGE_TOO_LARGE', `Chỉ xem được báo cáo trong tối đa ${MAX_DAYS} ngày mỗi lần`)
  return sim.rangeDays(n)
}

route('GET', '/reports/operations', ({ query }) => {
  const r = reportDto(daysOf(query))
  return { ...r, departments: r.departments.slice(0, 6) }
}, SUP)

const pct = (v) => (v == null ? null : Math.round(v * 1000) / 10)
const round = (v) => (v == null ? null : Math.round(v * 10) / 10)
const HEAD = [
  'Ngày', 'Thứ', 'Nhiệm vụ', 'Giao hàng', 'Hoàn thành (%)', 'Thời gian giao TB (phút)', 'Đơn có hạn đã giao', 'Đơn giao trễ', 'Đúng hạn (%)', 'Số lô',
  'Lô dự phòng', 'Số lần chỉnh tay', 'Lô chỉnh tay', 'Thời gian chạy (phút)', 'Thời gian nếu xếp tuần tự (phút)', 'Xong sớm hơn (%)', 'Phút trễ dự kiến',
  'Phút trễ nếu xếp tuần tự', 'Quãng đường (m)', 'Quãng đường nếu xếp tuần tự (m)', 'Sự cố', 'Sự cố đang mở',
]
const dayRows = (r) =>
  r.days.map((d) => [
    d.label, d.dow, d.tasks, d.deliv, pct(d.completion), round(d.avgMin), d.dl, d.late, pct(d.dl ? 1 - d.late / d.dl : null), d.bat, d.fb, d.adj, d.adjB,
    round(d.plans.duration / 60), round(d.plans.baseDuration / 60), pct(d.plans.saving), d.plans.late, d.plans.baseLate, d.plans.distance, d.plans.baseDistance, d.incN,
    d.incOpen,
  ])

const cell = (v) => {
  if (v == null) return ''
  if (typeof v === 'number') return String(v)
  const s = String(v)
  return '"' + (/^[=+\-@]/.test(s) ? "'" + s : s).replace(/"/g, '""') + '"'
}

async function xlsx(r) {
  const XLSX = await import('xlsx')
  const t = r.totals
  const top = r.causes[0]
  const wb = XLSX.utils.book_new()
  const summary = [
    ['Báo cáo vận hành RMMS'],
    [],
    ['Từ ngày', r.from],
    ['Đến ngày', r.to],
    ['Tầng', 'Tất cả'],
    [],
    ['Tổng nhiệm vụ', t.tasks],
    ['Nhiệm vụ giao hàng', t.deliv],
    ['Hoàn thành', pct(t.completion)],
    ['Giao đúng hạn', pct(t.ontime)],
    ['Thời gian giao TB (phút)', round(t.avgMin)],
    [],
    ['1. Điều phối (dự kiến lúc phát lệnh, so với xếp tuần tự cùng số đơn)'],
    ['Thời gian chạy (phút)', round(t.plans.duration / 60)],
    ['Thời gian nếu xếp tuần tự (phút)', round(t.plans.baseDuration / 60)],
    ['Xong sớm hơn (%)', pct(t.plans.saving)],
    ['Phút trễ, nhân ưu tiên', t.plans.late],
    ['Phút trễ nếu xếp tuần tự', t.plans.baseLate],
    ['Quãng đường (m)', t.plans.distance],
    ['Quãng đường nếu xếp tuần tự (m)', t.plans.baseDistance],
    ['Số lô', t.bat],
    ['Lô dùng thuật toán dự phòng', t.fb],
    ['Lô phải chỉnh tay', t.adjB],
    ['Số lần chỉnh tay', t.adj],
    [],
    ['2. Giao trễ'],
    ['Đơn có hạn đã giao', t.dl],
    ['Đơn giao trễ', t.late],
    ['Nguyên nhân chính', top.count ? top.label : '—'],
    ['Khoa trễ nhiều nhất', r.departments[0] ? r.departments[0].label : '—'],
    ...r.causes.map((c) => ['Trễ vì: ' + c.label, c.count]),
    [],
    ['3. Xử lý sự cố'],
    ['Sự cố', t.incN],
    ['Đang mở', t.incOpen],
    ['Do Operator xử lý', r.incidents.op],
    ['Hệ thống tự đóng', r.incidents.auto],
    ['Thời gian xử lý TB (giây)', round(r.incidents.avgOp)],
    ['Lâu nhất (giây)', round(r.incidents.maxOp)],
  ]
  const sheet = (rows) => {
    const ws = XLSX.utils.aoa_to_sheet(rows)
    ws['!cols'] = rows[0].map((_, i) => ({ wch: Math.max(10, ...rows.map((x) => String(x[i] ?? '').length + 2)) }))
    return ws
  }
  XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(summary), 'Tổng hợp')
  XLSX.utils.book_append_sheet(wb, sheet([HEAD, ...dayRows(r)]), 'Theo ngày')
  XLSX.utils.book_append_sheet(
    wb,
    sheet([['Khoa', 'Đã giao', 'Trễ', 'Tỉ lệ trễ', 'Nguyên nhân chính'], ...r.departments.map((d) => [d.label, d.n, d.late, pct(d.rate), d.causeLabel])]),
    'Giao trễ theo khoa',
  )
  XLSX.utils.book_append_sheet(
    wb,
    sheet([['Operator', 'Đã xử lý', 'Thời gian TB (giây)', 'Lâu nhất (giây)'], ...r.incidents.byOperator.map((o) => [o.name, o.n, round(o.avg), round(o.max)])]),
    'Sự cố theo Operator',
  )
  const buf = XLSX.write(wb, { type: 'array', bookType: 'xlsx' })
  return new Blob([buf], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
}

route('GET', '/reports/operations/export', ({ query }) => {
  const format = String(query.format || '').trim().toLowerCase()
  if (format !== 'csv' && format !== 'xlsx') throw bad('REPORT_FORMAT_INVALID', 'Chỉ xuất được báo cáo dạng .csv hoặc .xlsx')
  const r = reportDto(daysOf(query))
  if (format === 'xlsx') return xlsx(r)
  const text = [HEAD, ...dayRows(r)].map((row) => row.map(cell).join(',')).join('\r\n') + '\r\n'
  return new Blob(['﻿' + text], { type: 'text/csv;charset=utf-8' })
}, SUP)

route('GET', '/reports/robot-performance', ({ query }) => {
  const floor = query.floor && query.floor !== 'all' ? query.floor : 'all'
  if (floor !== 'all' && !S.floors.some((f) => f.code === floor)) throw notFound('Tầng này không còn tồn tại')
  return perfDto(floor)
}, SUP)

// Sau GET /plans/current trong plans.js nên "current" không rơi vào đây
route('GET', '/plans/:id', ({ params }) => {
  const b = S.batches.find((x) => x.id === params.id)
  if (!b) throw notFound('Không có lô điều phối này')
  const mine = sim.myFloor()
  if (mine && S.tasks.some((t) => t.batchId === b.id && t.floor !== mine)) throw forbidden('FLOOR_FORBIDDEN', 'Dữ liệu này thuộc tầng khác với tầng bạn phụ trách')
  return planDetailDto(b)
})

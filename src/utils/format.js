// Định dạng số liệu hiển thị (tiếng Việt)
const nf = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 2 })

export const formatKg = (kg) => `${nf.format(Math.round((+kg || 0) * 100) / 100)} kg`

export function formatDuration(seconds) {
  const s = Math.max(0, Math.round(seconds))
  if (s < 60) return `${s} giây`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m} phút`
  return `${Math.floor(m / 60)} giờ ${m % 60} phút`
}

// Giờ:phút theo giờ Việt Nam từ chuỗi ISO của backend ("2026-12-05T01:58:52Z" → "08:58")
const hm = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Ho_Chi_Minh' })
const dhm = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, timeZone: 'Asia/Ho_Chi_Minh' })
const hms = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false, timeZone: 'Asia/Ho_Chi_Minh' })
export const formatClockSec = (iso) => (iso ? hms.format(new Date(iso)) : '—')
export const formatClock = (iso) => (iso ? hm.format(new Date(iso)) : '—')
export const formatDateTime = (iso) => (iso ? dhm.format(new Date(iso)) : '—')

// Tỉ lệ 0..1 → "80%"; null → "—"
export const formatPct = (rate) => (rate == null ? '—' : `${Math.round(rate * 100)}%`)

// Ngày hôm nay theo giờ Việt Nam, dạng yyyy-mm-dd (tham số from/to của báo cáo)
export function isoDay(offsetDays = 0) {
  const d = new Date(Date.now() + 7 * 3600e3 + offsetDays * 86400e3)
  return d.toISOString().slice(0, 10)
}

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

// fnum, pctS, minS, durS, durF của engine: cùng cách viết số ở mọi màn báo cáo
const fixed = (d) => new Intl.NumberFormat('vi-VN', { minimumFractionDigits: d, maximumFractionDigits: d })
export const fnum = (n, d = 0) => (n == null || isNaN(n) ? '—' : fixed(d).format(Number(n)))
export const pctS = (v) => (v == null ? '—' : Math.round(v * 100) + '%')
export const minS = (s) => (s == null ? '—' : s < 90 ? Math.round(s) + ' giây' : fnum(s / 60, 1) + ' phút')
export function durS(seconds) {
  const s = Math.max(0, Math.round(seconds))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h} giờ ${m} phút` : m ? `${m} phút` : `${s} giây`
}
export function durF(seconds) {
  const s = Math.round(seconds)
  if (s < 60) return s + ' giây'
  const m = Math.floor(s / 60)
  const r = s % 60
  return m + ' phút' + (r ? ' ' + r + ' giây' : '')
}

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

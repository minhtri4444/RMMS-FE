// Ngày của bệnh viện (giờ Việt Nam) dạng yyyy-MM-dd; back là số ngày lùi lại từ hôm nay
export const dayBack = (back) => new Date(Date.now() - back * 86400000).toLocaleDateString('en-CA', { timeZone: 'Asia/Ho_Chi_Minh' })

// n ngày tính tới hôm nay
export const rangeOf = (n) => ({ from: dayBack(n - 1), to: dayBack(0) })

// Lựa chọn của DayFilter ('all', 'today', 'yesterday', 'week' hoặc một ngày yyyy-MM-dd) → from/to gửi cho API
export function rangeOfPick(pick) {
  if (pick === 'all') return {}
  if (pick === 'today') return rangeOf(1)
  if (pick === 'week') return rangeOf(7)
  const day = pick === 'yesterday' ? dayBack(1) : pick
  return { from: day, to: day }
}

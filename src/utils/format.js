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

/** Kế hoạch xong sớm hay muộn hơn cách xếp tuần tự. null: lô cũ chưa lưu thời gian. */
export function finishGap(plan) {
  if (plan?.duration == null || plan.baseDuration == null) return null
  const gap = Math.round(plan.baseDuration - plan.duration)
  return { sooner: gap > 0, text: gap > 0 ? `Sớm hơn ${durF(gap)}` : gap < 0 ? `Muộn hơn ${durF(-gap)}` : 'Xong cùng lúc' }
}

const STATUS_VI = {
  PENDING: 'Chờ điều phối',
  ASSIGNED: 'Đã giao cho robot',
  IN_PROGRESS: 'Đang thực hiện',
  COMPLETED: 'Hoàn thành',
  DELIVERY_FAILED: 'Giao không thành công',
  CANCELLED: 'Đã huỷ',
}

// "BR-24", "A1", "B6 → B1/B2": mã quy tắc và mã tình huống trong tài liệu của nhóm
const RULE = '(?:BR-\\d+|[A-E]\\d+)'
const RULES = `${RULE}(?:\\s*[→/,]\\s*${RULE})*`
const CODES_IN_BRACKETS = new RegExp(`\\s*\\((?:đề xuất )?(?:${RULES}|COMPLETED_BY_HUMAN|OBSTACLE|CONGESTION|WRONG_WAY)\\)`, 'g')
const RULE_BEFORE_TEXT = new RegExp(`\\(${RULE}: `, 'g')
const ACCORDING_TO_RULES = new RegExp(`, xử lý theo ${RULES}`, 'g')

// Làm sạch mã quy tắc nội bộ (BR-xx, C1..C5, A1..A5, B1..B7) và mã trạng thái tiếng Anh trước khi hiển thị cho Operator.
export function cleanUiText(text) {
  if (!text || typeof text !== 'string') return text
  const out = text
    .replace(CODES_IN_BRACKETS, '')
    .replace(RULE_BEFORE_TEXT, '(')
    .replace(ACCORDING_TO_RULES, '')
    .replace('robot ở trạng thái ERROR, đứng yên', 'robot đứng yên')
    .replace(/^(?:BR-\d+|A\d+|B\d+|C\d+|E\d+):\s*/i, '')
    .replace(/\b(PENDING|ASSIGNED|IN_PROGRESS|COMPLETED|DELIVERY_FAILED|CANCELLED)\b/g, (m) => STATUS_VI[m] || m)
    .replace(/\bPolicy đề xuất\b/g, 'Hệ thống đề xuất')
    .replace(/\s{2,}/g, ' ')
    .trim()
  return out && out[0] === out[0].toLowerCase() && /^(?:BR-\d+|A\d+|B\d+|C\d+|E\d+):/i.test(text)
    ? out[0].toUpperCase() + out.slice(1)
    : out
}

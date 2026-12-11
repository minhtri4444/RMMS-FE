import { Kpi } from './Kpi'
import { pctS } from '../../utils/format'

// mini() của engine: ô số nhỏ trong các dải số liệu
export const Mini = ({ l, v, sub, tone }) => (
  <div className={`mini${tone ? ` tone-${tone}` : ''}`}>
    <span>{l}</span>
    <b>{v}</b>
    {sub ? <span className="sb">{sub}</span> : null}
  </div>
)

// secH() của engine: tiêu đề có số thứ tự của một nhóm báo cáo
export const SecHead = ({ n, title, sub }) => (
  <div className="sec-h">
    <h2>
      <span className="sec-n">{n}</span>
      {title}
    </h2>
    {sub ? <p>{sub}</p> : null}
  </div>
)

// rating() của engine: mốc 90 / 75 / 60
const rating = (sc) => (sc == null ? ['Chưa có dữ liệu', '', '—'] : sc >= 90 ? ['Tốt', 'ok', '✓'] : sc >= 75 ? ['Ổn định', 'acc', '●'] : sc >= 60 ? ['Cần theo dõi', 'warn', '▲'] : ['Kém', 'crit', '✕'])

export function RatingChip({ score }) {
  const [t, k, ic] = rating(score)
  return (
    <span className={`chip plain ${k}`}>
      {ic} {t}
    </span>
  )
}

// cellPct() của engine: ▾ khi thấp hơn mục tiêu
export function CellPct({ value, goal }) {
  if (value == null) return <span className="muted">—</span>
  const low = value < goal
  return (
    <span className={low ? 'low' : ''} title={low ? `Thấp hơn mục tiêu ${pctS(goal)}` : undefined}>
      {low ? '▾ ' : ''}
      {pctS(value)}
    </span>
  )
}

// mkCls() của engine: màu thanh so với mục tiêu
const goalClass = (v, goal) => (v == null ? '' : v >= goal ? 'ok' : v >= goal - 0.15 ? 'warn' : 'crit')
const goalTone = (v, goal) => (v == null ? 'accent' : v >= goal ? 'ok' : v >= goal - 0.15 ? 'warn' : 'crit')

// Ô số có thanh mục tiêu, dùng ở các màn báo cáo
export const GoalKpi = ({ label, value, sub, ratio, goal, icon }) => (
  <Kpi
    icon={icon}
    label={label}
    value={value}
    sub={sub}
    tone={goalTone(ratio, goal)}
    meter={ratio == null ? null : ratio * 100}
    meterClass={goalClass(ratio, goal)}
    goal={goal * 100}
  />
)

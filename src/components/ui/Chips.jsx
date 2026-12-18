import { PRIORITY_LABEL, TONE_CLASS } from '../../constants/roles'

export function Chip({ tone = 'muted', plain = false, wrap = false, title, style, children }) {
  const cls = ['chip', TONE_CLASS[tone] ?? tone, plain && 'plain', wrap && 'wrap'].filter(Boolean).join(' ')
  return (
    <span className={cls} title={title} style={style}>
      {children}
    </span>
  )
}

export const PriorityChip = ({ priority }) => <span className={`chip plain pri-${priority}`}>{PRIORITY_LABEL[priority] || priority}</span>

// Ô màu + tên: dùng cho loại robot và cho từng robot (label = mã robot)
export const RobotTag = ({ color, label }) => (
  <span className="rt">
    <i style={{ background: color }} />
    {label}
  </span>
)

export function RobotStateChips({ robot }) {
  return (
    <>
      <Chip tone={robot.stateTone}>{robot.stateLabel}</Chip>
      {robot.await && <Chip tone="warn" plain>chờ khoa lấy</Chip>}
      {robot.waitingForPort && <Chip tone="warn" plain>chờ cổng sạc</Chip>}
      {robot.suspended && robot.displayState !== 'suspended' && (
        <Chip tone="pause" plain title="Sẽ tạm ngưng sau khi về trạm">sắp tạm ngưng</Chip>
      )}
    </>
  )
}

// due: { late, minutes } | null — kết quả so giờ dự kiến với hạn giao
export function DueChip({ due }) {
  if (!due) return <span className="muted">—</span>
  return due.late ? <Chip tone="crit" plain>trễ {due.minutes}'</Chip> : <Chip tone="ok" plain>dư {due.minutes}'</Chip>
}

export function BatteryBar({ value, threshold = 20, showPct = false }) {
  if (value === null || value === undefined) return <span className="muted" title="Robot chưa gửi trạng thái lần nào">—</span>
  const pct = Math.round(value)
  const low = value < threshold
  const bar = (
    <div className="bar" title={`${pct}%`}>
      <i className={low ? 'low' : value < 40 ? 'mid' : ''} style={{ width: `${Math.max(2, value)}%` }} />
      <u style={{ left: `${threshold}%` }} title={`Ngưỡng pin thấp ${threshold}%`} />
    </div>
  )
  if (!showPct) return bar
  return (
    <div className="bat-row">
      {bar}
      <span className={`bat-pct${low ? ' low' : ''}`}>{pct}%</span>
    </div>
  )
}

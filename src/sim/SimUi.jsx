// Các mảnh giao diện nhỏ dùng dữ liệu của lõi mô phỏng (chip trạng thái, thanh pin, tiêu đề màn hình)
import { SCREENS } from '../constants/navigation'
import { BatteryBar, Chip, RobotStateChips, RobotTag } from '../components/ui/Chips'
import { Kpi } from '../components/ui/Kpi'
import { robotDto } from '../mocks/server/dto'

const TONE = { ok: 'ok', acc: 'accent', warn: 'warn', crit: 'crit', pause: 'pause' }
const tone = (k) => TONE[k] || 'muted'

export function Head({ screen, sub, children }) {
  return (
    <div className="page-h">
      <div>
        <h1>{SCREENS[screen].title}</h1>
        {sub && <p>{sub}</p>}
      </div>
      <div className="actions">{children}</div>
    </div>
  )
}

// loại robot: ô màu + tên (label mặc định là mã loại)
export const TypeTag = ({ sim, type, label }) => <RobotTag color={(sim.RTYPE[type] || {}).color} label={label || type} />

export const RobotState = ({ robot }) => <RobotStateChips robot={robotDto(robot)} />

export const Battery = ({ sim, value }) => <BatteryBar value={value} threshold={sim.S.config.lowBat} />

// trạng thái nhiệm vụ theo mst(): [nhãn, màu, mã]
export function TaskState({ sim, task }) {
  const [label, k] = sim.mst(task)
  return <Chip tone={tone(k)}>{label}</Chip>
}

// liên kết sang Chi tiết robot
export const RobotLink = ({ sim, id }) =>
  sim.robot(id) ? (
    <a href="#" className="nw" data-act="robot" data-id={id}>
      {id}
    </a>
  ) : (
    <span className="muted">{sim.rname(id)}</span>
  )

// đủ các biến thể của chip trạng thái nhiệm vụ (chờ khoa lấy hàng, đang giao tay, hàng còn trên robot…)
export function TaskChips({ sim, task: t }) {
  const [label, k, code] = sim.mst(t)
  let main = (
    <Chip tone={tone(k)} title={code + (t.failReason ? ' · ' + t.failReason : '')}>
      {label}
    </Chip>
  )
  if (t.status === 'in_progress' && t.awaitConfirm)
    main = (
      <Chip tone="warn" title="Robot đã tới khoa và mở ngăn, chờ cảm biến báo hàng đã được lấy ra">
        Chờ khoa lấy hàng
      </Chip>
    )
  if (t.status === 'in_progress' && t.humanBy) main = <Chip tone="accent">{t.humanBy} đang giao tay</Chip>
  return (
    <>
      {main}
      {t.misTaken && t.status === 'in_progress' && !t.humanBy && <> <Chip tone="warn" plain>bị lấy nhầm ở khoa khác</Chip></>}
      {t.status === 'failed' && t.onboard && <> <Chip tone="warn" plain>hàng còn trên robot</Chip></>}
    </>
  )
}

// Thẻ chọn tầng. Operator chỉ có tầng của mình nên inFloor() chỉ còn một tầng: không hiện thẻ.
export function FloorTabs({ sim, act = 'floor' }) {
  const floors = sim.inFloor(() => sim.S.floors)
  if (floors.length < 2) return null
  return (
    <div className="tabs">
      {floors.map((f) => (
        <button key={f.code} type="button" className={sim.S.floor === f.code ? 'on' : ''} data-act={act} data-f={f.code}>
          {f.name}
        </button>
      ))}
    </div>
  )
}

// Ô số có thanh mục tiêu, dùng ở các màn báo cáo
export const GoalKpi = ({ sim, label, value, sub, ratio, goal }) => (
  <Kpi label={label} value={value} sub={sub} meter={ratio == null ? null : ratio * 100} meterClass={sim.mkCls(ratio, goal)} goal={goal * 100} />
)

// Mảnh nhỏ còn do lõi mô phỏng dựng sẵn dạng HTML (ví dụ dải điểm hiệu suất)
export const Html = ({ html }) => (html ? <div style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: html }} /> : null)

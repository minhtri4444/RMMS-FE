import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, Chip, RobotStateChips, RobotTag } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { selectUser } from '../../auth/authSlice'
import { selectHumans, selectRobots } from '../liveSlice'
import { FloorMap, MapLegend } from '../components/FloorMap'
import { ROLES } from '../../../constants/roles'
import { SCREENS } from '../../../constants/navigation'

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const PHASE = { self: ['Robot tự xử lý', 'warn'], human: ['Operator đang giao tay', 'accent'], decide: ['Chờ Operator', 'crit'] }

function EventFeed({ canOperate }) {
  const events = useResource('events').data
  if (!events) return null
  if (!events.items.length)
    return (
      <p className="muted" style={{ margin: 0 }}>
        Chưa có sự kiện. Phát lệnh một kế hoạch để thấy robot đi giao.
      </p>
    )
  return (
    <div className="feed">
      {events.items.map((e) => (
        <div key={e.id} className={`e ${e.kind}`}>
          <span className="mono muted">{e.time}</span>
          <span>
            {e.text}{' '}
            {canOperate && e.kind === 'draft' && <Link className="btn sm" to={SCREENS.dispatch.path}>Mở kế hoạch</Link>}
            {canOperate && e.kind === 'file' && <Link className="btn sm" to={SCREENS.taskNew.path}>Mở</Link>}
          </span>
        </div>
      ))}
    </div>
  )
}

function AwaitingCard({ robots, onSelect }) {
  if (!robots.length) return null
  return (
    <div className="card" style={{ padding: '10px 12px', borderColor: 'var(--warn)' }}>
      <h2 style={{ padding: '2px 4px 6px' }}>Đang chờ khoa lấy hàng ({robots.length})</h2>
      <div className="list">
        {robots.map((r) => {
          const a = r.await
          const pct = Math.max(0, Math.min(100, (a.secondsLeft / a.timeout) * 100))
          return (
            <div key={r.id} className="it" onClick={() => onSelect(r.id)} style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', gap: 8 }}>
                <div style={{ minWidth: 0 }}>
                  <b>{r.id}</b> → {a.departmentName}
                  <div className="muted" style={{ fontSize: 12 }}>
                    {r.floor} · {a.cells.filter((c) => c.empty).length}/{a.cells.length} ngăn đã lấy
                  </div>
                </div>
                <b className="num">{mmss(a.secondsLeft)}</b>
              </div>
              <div className="bar">
                <i className={pct < 25 ? 'low' : pct < 50 ? 'mid' : ''} style={{ width: `${pct}%` }} />
              </div>
              <div className="slotrow">
                {a.cells.map((c) => (
                  <div key={c.slot} className={`sl ${c.empty ? 'ok' : ''}`}>
                    <span>Ngăn {c.slot}</span>
                    <b>{c.empty ? 'Trống' : 'Còn hàng'}</b>
                    <em>{c.taskId}</em>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
      <p className="muted" style={{ fontSize: 12, margin: '6px 4px 0' }}>
        Cảm biến ngăn xác nhận khi hàng được lấy ra. Hết giờ mà ngăn còn hàng, hệ thống báo Operator chọn chờ thêm hoặc cho đi tiếp; không phản hồi trong 2 phút thì
        robot tự đi tiếp (A1).
      </p>
    </div>
  )
}

function IncidentCard({ robots }) {
  const list = robots.filter((r) => r.incident)
  if (!list.length) return null
  return (
    <div className="card" style={{ padding: '10px 12px', borderColor: 'var(--crit)' }}>
      <h2 style={{ padding: '2px 4px 6px', color: 'var(--crit)' }}>Sự cố đang mở ({list.length})</h2>
      <div className="list">
        {list.map((r) => {
          const [text, tone] = PHASE[r.incident.phase] || PHASE.decide
          return (
            <Link key={r.incident.id} className="it" to={`${SCREENS.incidents.path}?id=${r.incident.id}`} style={{ color: 'inherit', textDecoration: 'none' }}>
              <div style={{ minWidth: 0 }}>
                <b>{r.incident.id}</b> · {r.id}
                <div className="muted" style={{ fontSize: 12 }}>
                  {r.incident.typeName} · {r.floor}
                </div>
              </div>
              <Chip tone={tone}>{text}</Chip>
            </Link>
          )
        })}
      </div>
      <p className="muted" style={{ fontSize: 12, margin: '6px 4px 0' }}>
        Bấm vào một sự cố để mở màn xử lý.
      </p>
    </div>
  )
}

export function LiveMapPage() {
  const navigate = useNavigate()
  // mở màn Chi tiết robot (SC-14) của robot được bấm
  const openRobot = (id) => navigate(`${SCREENS.robotDetail.path}?id=${encodeURIComponent(id)}`)
  const user = useSelector(selectUser)
  const robots = useSelector(selectRobots)
  const humans = useSelector(selectHumans)
  const canOperate = user.role === ROLES.OPERATOR
  const floors = useResource('floors')
  const [picked, setPicked] = useState(null)
  const floor = picked || user.floor || floors.data?.items[0]?.code
  const map = useResource('floors.map', { floor }, { skip: !floor })
  const robotTypes = useResource('robotTypes').data
  const config = useResource('config').data
  const queue = useResource('tasks.queue', { filter: 'wait' }, { skip: !canOperate }).data
  const plan = useResource('plans.current', undefined, { skip: !canOperate }).data

  const here = robots.filter((r) => r.floor === floor)
  const lowBat = config?.lowBat ?? 20

  return (
    <>
      <PageHeader
        screen="live"
        actions={
          canOperate && (
            <>
              <Link className="btn" to={SCREENS.taskNew.path}>Tạo nhiệm vụ</Link>
              <Link className="btn pri" to={SCREENS.dispatch.path}>Điều phối ({queue?.pendingCount ?? 0})</Link>
            </>
          )
        }
      >
        Vị trí, pin và hành trình của từng robot, cập nhật liên tục. Vòng tròn đánh số là điểm dừng còn lại. Robot có sự cố có vòng và nhãn riêng; người được cử tới xử
        lý hiện bên cạnh robot.{user.role === ROLES.SUPERVISOR ? ' Bạn đang xem ở chế độ chỉ xem.' : ''}
      </PageHeader>

      {floors.data && floors.data.items.length > 1 && (
        <div className="tabs">
          {floors.data.items.map((f) => (
            <button key={f.code} type="button" className={f.code === floor ? 'on' : ''} onClick={() => setPicked(f.code)}>
              {f.name}
            </button>
          ))}
        </div>
      )}

      {canOperate && plan && plan.trips.length > 0 && (
        <div className="note">
          Có kế hoạch chờ phát lệnh ({plan.trips.length} chuyến). <Link className="btn sm pri" to={SCREENS.dispatch.path}>Mở kế hoạch</Link>
        </div>
      )}

      <div className="grid g-map">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <div>
            <div className="map-wrap">
              <Resource state={map}>{(m) => <FloorMap map={m} robots={robots} humans={humans} onSelect={openRobot} />}</Resource>
            </div>
            <MapLegend robotTypes={robotTypes?.items} />
          </div>
          <div className="card">
            <h2>Nhật ký vận hành</h2>
            <EventFeed canOperate={canOperate} />
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignSelf: 'start', minWidth: 0 }}>
          <IncidentCard robots={robots} />
          <AwaitingCard robots={robots.filter((r) => r.await)} onSelect={openRobot} />
          <div className="card" style={{ padding: '8px 12px' }}>
            <h2 style={{ padding: '6px 4px 0' }}>Robot {floor}</h2>
            <div className="list">
              {here.map((r) => (
                <div key={r.id} className="it" onClick={() => openRobot(r.id)}>
                  <div style={{ minWidth: 0 }}>
                    <RobotTag color={r.color} label={r.id} />
                    <div className="muted" style={{ fontSize: 12 }}>{r.activity}</div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, alignItems: 'flex-end' }}>
                    <RobotStateChips robot={r} />
                    <div style={{ width: 70 }}>
                      <BatteryBar value={r.battery} threshold={lowBat} />
                    </div>
                  </div>
                </div>
              ))}
              {!here.length && <p className="muted" style={{ padding: '0 4px' }}>Chưa nhận được trạng thái robot của tầng này.</p>}
            </div>
          </div>
          {map.data && (
            <div className="card" style={{ padding: '10px 12px' }}>
              <h2 style={{ padding: '2px 4px 6px' }}>Trạm sạc {floor}</h2>
              <div className="list">
                {map.data.locations.filter((l) => l.ports).map((l) => {
                  const at = here.filter((r) => r.station === l.code)
                  return (
                    <div key={l.code} className="it" style={{ cursor: 'default' }}>
                      <div style={{ minWidth: 0 }}>
                        <b style={{ fontSize: 13 }}>{l.name}</b>
                        <div className="muted" style={{ fontSize: 12 }}>{at.length ? at.map((r) => r.id).join(', ') + ' đang sạc' : 'không có robot sạc'}</div>
                      </div>
                      <Chip tone={at.length >= l.ports ? 'warn' : at.length ? 'accent' : 'ok'}>
                        {at.length}/{l.ports}
                      </Chip>
                    </div>
                  )
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </>
  )
}

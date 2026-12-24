import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { AlertTriangle, ArrowRight, BatteryCharging, Clock, Cpu } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, Chip, RobotStateChips, RobotTag } from '../../../components/ui/Chips'
import { robotBattery } from '../../../utils/robot'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { selectUser } from '../../auth/authSlice'
import { selectHumans, selectRobots } from '../liveSlice'
import { FloorMap, MapLegend } from '../components/FloorMap'
import { TripCard } from '../../trips/components/TripCard'
import { EmergencyStop } from '../../robots/components/EmergencyStop'
import { ROLES } from '../../../constants/roles'
import { SCREENS } from '../../../constants/navigation'
import { cleanUiText } from '../../../utils/format'
import { USE_MOCK } from '../../../services/api/apiClient'

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const PHASE = { self: ['Tự xử lý', 'warn'], human: ['Giao tay', 'accent'], decide: ['Chờ xử lý', 'crit'] }

const ROBOT_ID_RE = /\b(?:MED|SUP|WASTE|CLEAN|SPEC)-\d+\b/g

// Backend thật đã chỉ trả sự kiện đúng tầng của Operator; mock trả mọi tầng nên mới phải lọc theo chữ ở đây.
function EventFeed({ canOperate, floor, hereRobotIds, otherFloorTokens = [] }) {
  const events = useResource('events').data
  if (!events) return null
  const items = floor
    ? events.items.filter((e) => {
        const txt = e.text || ''
        if (otherFloorTokens.some((tok) => txt.includes(tok))) return false
        if (hereRobotIds && hereRobotIds.size > 0) {
          const mentioned = txt.match(ROBOT_ID_RE)
          if (mentioned && mentioned.some((id) => !hereRobotIds.has(id))) return false
        }
        return true
      })
    : events.items
  if (!items.length)
    return (
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        Chưa có sự kiện nào trong phiên.
      </p>
    )
  return (
    <div className="feed">
      {items.map((e) => (
        <div key={e.id} className={`e ${e.kind}`}>
          <span className="mono muted">{e.time}</span>
          <span>
            {cleanUiText(e.text)}{' '}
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
    <div className="card" style={{ padding: '12px 14px', borderColor: 'var(--warn)' }}>
      <h2 style={{ color: 'var(--warn)' }}>
        <Clock size={15} />
        Chờ khoa lấy hàng ({robots.length})
      </h2>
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
                    {r.floor} · {a.cells.filter((c) => c.empty).length}/{a.cells.length} ngăn trống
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
                    <b>{c.empty ? 'Đã lấy' : 'Còn hàng'}</b>
                    <em>{c.taskId}</em>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}

function IncidentCard({ robots }) {
  const list = robots.filter((r) => r.incident)
  if (!list.length) return null
  return (
    <div className="card" style={{ padding: '12px 14px', borderColor: 'var(--crit)' }}>
      <h2 style={{ color: 'var(--crit)' }}>
        <AlertTriangle size={15} />
        Sự cố đang mở ({list.length})
      </h2>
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
    </div>
  )
}

function FleetStrip({ robots }) {
  const working = robots.filter((r) => ['moving', 'stopped', 'returning'].includes(r.displayState)).length
  const idle = robots.filter((r) => r.displayState === 'idle').length
  const charging = robots.filter((r) => r.displayState === 'charging').length
  const issues = robots.filter((r) => r.incident || !r.isConnected || r.displayState === 'fault').length
  return (
    <div className="fleet-strip">
      <span className="stat-pill">
        <i style={{ background: 'var(--accent)' }} />
        Đang chạy <b>{working}</b>
      </span>
      <span className="stat-pill">
        <i style={{ background: 'var(--ok)' }} />
        Sẵn sàng <b>{idle}</b>
      </span>
      <span className="stat-pill">
        <i style={{ background: 'var(--st-charge)' }} />
        Đang sạc <b>{charging}</b>
      </span>
      {issues > 0 && (
        <span className="stat-pill crit">
          <i style={{ background: 'var(--crit)' }} />
          Sự cố <b>{issues}</b>
        </span>
      )}
    </div>
  )
}

export function LiveMapPage() {
  const navigate = useNavigate()
  const openRobot = (id) => navigate(`${SCREENS.robotDetail.path}?id=${encodeURIComponent(id)}`)
  const user = useSelector(selectUser)
  const robots = useSelector(selectRobots)
  const humans = useSelector(selectHumans)
  const canOperate = user.role === ROLES.OPERATOR
  const floors = useResource('floors')
  const [picked, setPicked] = useState(null)
  const [bottomTab, setBottomTab] = useState(null) // null = tự chọn: có chuyến thì hiện Chuyến, không thì Nhật ký
  const floor = picked || user.floor || floors.data?.items[0]?.code
  const map = useResource('floors.map', { floor }, { skip: !floor })
  const robotTypes = useResource('robotTypes').data
  const config = useResource('config').data
  const trips = useResource('trips')
  usePolling(trips.reload, 2000)

  const here = robots.filter((r) => r.floor === floor)
  const hereRobotIds = new Set(here.map((r) => r.id))
  const otherFloorTokens = floor
    ? [
        ...robots.filter((r) => r.floor && r.floor !== floor).map((r) => r.id),
        ...(floors.data?.items || [])
          .filter((f) => f.code !== floor)
          .flatMap((f) => {
            const num = f.code.replace(/^F/i, '')
            return [f.code, `tang-${num}`, `Tầng ${num}`, `tầng ${num}`]
          }),
      ]
    : []
  const activeTrips = (trips.data?.active || []).filter((t) => !floor || t.robot.floor === floor)
  const activeTab = bottomTab || (activeTrips.length > 0 ? 'trips' : 'events')
  const lowBat = config?.lowBat ?? 20

  return (
    <>
      <PageHeader screen="live" actions={<FleetStrip robots={here} />}>
        Vị trí, pin và hành trình của từng robot cập nhật thời gian thực. Bấm vào robot để xem chi tiết hoặc xử lý sự cố.
        {user.role === ROLES.SUPERVISOR ? ' Bạn đang ở chế độ chỉ xem.' : ''}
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

      <div className="grid g-map">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
          <div>
            <div className="map-wrap">
              <Resource state={map}>{(m) => <FloorMap map={m} robots={robots} humans={humans} onSelect={openRobot} />}</Resource>
            </div>
            <MapLegend robotTypes={robotTypes?.items} />
          </div>

          <div className="card">
            <div className="trip-h" style={{ marginBottom: 12, flexWrap: 'nowrap', gap: 8 }}>
              <div className="tabs compact" role="tablist">
                <button type="button" role="tab" aria-selected={activeTab === 'trips'} className={activeTab === 'trips' ? 'on' : ''} onClick={() => setBottomTab('trips')}>
                  Chuyến đang chạy<span className="tab-n">{activeTrips.length}</span>
                </button>
                <button type="button" role="tab" aria-selected={activeTab === 'events'} className={activeTab === 'events' ? 'on' : ''} onClick={() => setBottomTab('events')}>
                  Nhật ký trực tiếp
                </button>
              </div>
              {activeTab === 'trips' && (
                <Link className="btn sm ghost nw" style={{ padding: '5px 8px', fontSize: 13 }} to={SCREENS.trips.path}>
                  Toàn trang <ArrowRight size={13} />
                </Link>
              )}
            </div>
            {activeTab === 'trips' ? (
              activeTrips.length ? (
                <div className="grid g2">
                  {activeTrips.map((t) => (
                    <TripCard key={t.id} trip={t} lowBattery={lowBat} />
                  ))}
                </div>
              ) : (
                <div className="empty">Chưa có chuyến nào đang chạy trên tầng {floor}.</div>
              )
            ) : (
              <EventFeed canOperate={canOperate} floor={canOperate && USE_MOCK ? floor : null} hereRobotIds={hereRobotIds} otherFloorTokens={otherFloorTokens} />
            )}
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', gap: 14, alignSelf: 'start', minWidth: 0 }}>
          <IncidentCard robots={canOperate ? here : robots} />
          <AwaitingCard robots={(canOperate ? here : robots).filter((r) => r.await)} onSelect={openRobot} />
          <div className="card" style={{ padding: '12px 14px' }}>
            <h2>
              <Cpu size={15} />
              Đội robot {floor} <span className="muted num" style={{ fontWeight: 500, fontSize: 13 }}>({here.length})</span>
            </h2>
            <div className="list">
              {here.map((r) => (
                <div key={r.id} className="it" onClick={() => openRobot(r.id)}>
                  <div style={{ minWidth: 0 }}>
                    <RobotTag color={r.color} label={r.id} />
                    <div className="muted" style={{ fontSize: 12, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                      {r.activity}
                    </div>
                  </div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 5, alignItems: 'flex-end', flex: 'none' }}>
                    <RobotStateChips robot={r} />
                    <div style={{ width: 96 }}>
                      <BatteryBar value={robotBattery(r)} threshold={lowBat} showPct />
                    </div>
                    {canOperate && <EmergencyStop robot={r} small />}
                  </div>
                </div>
              ))}
              {!here.length && <p className="muted" style={{ padding: '4px', margin: 0, fontSize: 13 }}>Chưa có dữ liệu robot tầng này.</p>}
            </div>
          </div>
          {map.data && (
            <div className="card" style={{ padding: '12px 14px' }}>
              <h2>
                <BatteryCharging size={15} />
                Trạm sạc {floor}
              </h2>
              <div className="list">
                {map.data.locations.filter((l) => l.ports).map((l) => {
                  const at = here.filter((r) => r.station === l.code)
                  return (
                    <div key={l.code} className="it" style={{ cursor: 'default' }}>
                      <div style={{ minWidth: 0 }}>
                        <b style={{ fontSize: 13 }}>{l.name}</b>
                        <div className="muted" style={{ fontSize: 12 }}>{at.length ? at.map((r) => r.id).join(', ') : 'Trống'}</div>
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

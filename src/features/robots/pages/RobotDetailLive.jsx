import { useSelector } from 'react-redux'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, Chip, RobotStateChips } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { usePolling } from '../../../hooks/usePolling'
import { selectHumans, selectRobots } from '../../live/liveSlice'
import { selectRole } from '../../auth/authSlice'
import { FloorMap } from '../../live/components/FloorMap'
import { SCREENS, robotDetailPath } from '../../../constants/navigation'
import { MISSION_STATUS, label, tone } from '../../../constants/labels'
import { formatClock, formatDateTime } from '../../../utils/format'

function Slots({ detail }) {
  if (!detail.slots.length) return null
  return (
    <div className="card tbl-wrap">
      <h2>Ngăn chứa hàng</h2>
      <table>
        <thead>
          <tr>
            <th>Ngăn</th>
            <th>Đơn</th>
            <th>Mặt hàng</th>
            <th>Giao tới</th>
            <th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {detail.slots.map((s) =>
            s.missionCode ? (
              <tr key={s.slotNo}>
                <td className="num">{s.slotNo}</td>
                <td className="mono nw">{s.missionCode}</td>
                <td>
                  {s.itemName} × {s.quantity}
                </td>
                <td>{s.toLocationName}</td>
                <td>
                  <Chip tone={tone(MISSION_STATUS, s.missionStatus)}>{label(MISSION_STATUS, s.missionStatus)}</Chip> {s.isOccupied ? <Chip plain>còn hàng</Chip> : <Chip plain>trống</Chip>}
                </td>
              </tr>
            ) : (
              <tr key={s.slotNo}>
                <td className="num">{s.slotNo}</td>
                <td colSpan="4" className="muted">Trống</td>
              </tr>
            ),
          )}
        </tbody>
      </table>
      <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>Cảm biến ngăn chỉ báo còn hàng hay trống. Khoa lấy hết hàng thì đơn mới được ghi Hoàn thành.</p>
    </div>
  )
}

function Actions({ robot, detail }) {
  const run = useCommand()
  const act = (name) => run(name, { id: detail.robotCode })
  const busy = !!detail.activeTrip
  return (
    <div className="card">
      <h2>Thao tác (UC-18)</h2>
      <div className="actions">
        <button type="button" className="btn" onClick={() => act('robots.charge')} disabled={!detail.isConnected || busy || detail.state !== 'AVAILABLE'}>
          Gửi đi sạc
        </button>
        <button type="button" className="btn" onClick={() => act('robots.maintenance')} disabled={busy || detail.state === 'MAINTENANCE'}>
          Gửi bảo trì
        </button>
        <button type="button" className="btn" onClick={() => act('robots.backToService')} disabled={!['MAINTENANCE', 'ERROR'].includes(detail.state) || !detail.isConnected}>
          Đưa về hoạt động
        </button>
        {robot?.suspended || detail.state === 'INACTIVE' ? (
          <button type="button" className="btn" onClick={() => act('robots.resume')}>
            Kích hoạt lại
          </button>
        ) : (
          <button type="button" className="btn" onClick={() => act('robots.suspend')}>
            Tạm ngưng
          </button>
        )}
      </div>
      <p className="muted" style={{ fontSize: 12.5 }}>Robot đang có chuyến thì không gửi sạc/bảo trì trực tiếp — xử lý qua sự cố để không mất nhiệm vụ.</p>
    </div>
  )
}

export function RobotDetailLive() {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const liveRobots = useSelector(selectRobots)
  const humans = useSelector(selectHumans)
  const role = useSelector(selectRole)
  const id = params.get('id') || liveRobots[0]?.id
  const robot = liveRobots.find((r) => r.id === id)
  const detail = useResource('robots.detail', { id }, { skip: !id })
  const history = useResource('robots.history', { id }, { skip: !id })
  const map = useResource('floors.map', { floor: robot?.floor }, { skip: !robot })
  usePolling(detail.reload, 3000, !!id)

  if (!id) return <div className="empty">Chưa có robot nào trong đội.</div>
  return (
    <>
      <PageHeader
        screen="robotDetail"
        actions={
          <>
            <select value={id} onChange={(e) => navigate(robotDetailPath(e.target.value), { replace: true })}>
              {liveRobots.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.id}
                </option>
              ))}
            </select>
            <Link className="btn" to={SCREENS.live.path}>
              ← Bản đồ
            </Link>
          </>
        }
      >
        {robot ? `${robot.typeName} · ${robot.floor} · trạm ${robot.homeName}` : id}
      </PageHeader>
      <Resource state={detail}>
        {(d) => (
          <>
            <div className="kpis">
              <div className="kpi">
                <span>Robot</span>
                <b style={{ fontSize: 22 }}>{d.robotCode}</b>
                {robot ? <RobotStateChips robot={robot} /> : <Chip>{d.state}</Chip>}
              </div>
              <div className="kpi">
                <span>Pin</span>
                <b>{d.battery}%</b>
                <BatteryBar value={d.battery} />
              </div>
              <div className="kpi">
                <span>Ngăn đang có hàng (cảm biến)</span>
                <b>{d.slots.length ? `${d.slots.filter((s) => s.isOccupied).length} / ${d.slots.length}` : '—'}</b>
                <span className="sb">{d.typeName}</span>
              </div>
              <div className="kpi">
                <span>Trạng thái gửi lần cuối</span>
                <b>{formatClock(robot?.receivedAt || d.lastHeartbeatAt)}</b>
                <span>{d.isConnected ? `MQTT rmms/v1/${d.robotCode}/state` : 'Mất kết nối'}</span>
              </div>
            </div>
            {d.openAlerts.length > 0 && (
              <div className="alerts">
                {d.openAlerts.map((a) => (
                  <div key={a.alertId} className={`alert-row ${a.severity === 'CRITICAL' ? 'crit' : 'warn'}`}>
                    <span>
                      <b>{a.alertType}</b> · {a.message} <span className="muted">· {formatClock(a.createdAt)}</span>
                    </span>
                    <Link className="btn sm" to={SCREENS.incidents.path}>
                      Xem sự cố
                    </Link>
                  </div>
                ))}
              </div>
            )}
            <Slots detail={d} />
            <div className="grid g2">
              <div className="card">
                <h2>Chuyến hiện tại</h2>
                {d.activeTrip ? (
                  <>
                    <div className="muted" style={{ marginBottom: 6 }}>
                      <span className="mono">{d.activeTrip.tripCode}</span> · bắt đầu {formatClock(d.activeTrip.startedAt)}
                    </div>
                    <div className="seq">
                      {d.activeTrip.stops.map((st) => (
                        <div key={st.seq} className={`s ${st.departedAt ? 'done' : st.arrivedAt ? 'cur' : ''}`}>
                          <span className="n">{st.departedAt ? '✓' : st.seq}</span>
                          <span>
                            <b>{st.locationName}</b>
                          </span>
                          <span className="muted num">{st.departedAt ? formatClock(st.departedAt) : st.arrivedAt ? 'đang dừng' : ''}</span>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <div className="empty">Không có chuyến.</div>
                )}
              </div>
              <div className="card">
                <h2>Bản đồ</h2>
                <div className="map-wrap">{map.data && <FloorMap map={map.data} robots={liveRobots} humans={humans} selectedId={id} />}</div>
              </div>
            </div>
            <div className="grid g2">
              <Resource state={history}>
                {(h) => (
                  <div className="card">
                    <h2>Lịch sử 7 ngày</h2>
                    <div className="list">
                      {h.trips.slice(0, 6).map((t) => (
                        <div key={t.tripId} className="it" style={{ cursor: 'default' }}>
                          <span>
                            <span className="mono">{t.tripCode}</span> · {t.missionCount} đơn
                          </span>
                          <span className="muted" style={{ fontSize: 12.5 }}>
                            {t.status} · {formatDateTime(t.startedAt || t.createdAt)}
                          </span>
                        </div>
                      ))}
                      {h.alerts.slice(0, 4).map((a) => (
                        <div key={a.alertId} className="it" style={{ cursor: 'default' }}>
                          <span>
                            <Chip tone={a.status === 'OPEN' ? 'crit' : 'muted'} plain>
                              {a.alertType}
                            </Chip>{' '}
                            {a.message}
                          </span>
                          <span className="muted" style={{ fontSize: 12.5 }}>{formatDateTime(a.createdAt)}</span>
                        </div>
                      ))}
                      {!h.trips.length && !h.alerts.length && <p className="muted">Chưa có.</p>}
                    </div>
                  </div>
                )}
              </Resource>
              {role === 'OPERATOR' ? (
                <Actions robot={robot} detail={d} />
              ) : (
                <div className="card">
                  <h2>Thao tác</h2>
                  <p className="muted">Supervisor chỉ xem, không có quyền vận hành (BR-30).</p>
                </div>
              )}
            </div>
          </>
        )}
      </Resource>
    </>
  )
}

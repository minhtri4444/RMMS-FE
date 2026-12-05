import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, RobotStateChips } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { RobotLink } from '../../../components/ui/RobotLink'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { selectRobots } from '../../live/liveSlice'
import { SCREENS } from '../../../constants/navigation'
import { formatClockSec, formatPct } from '../../../utils/format'

export function DashboardLive() {
  const overview = useResource('dashboard')
  const config = useResource('config')
  const robots = useSelector(selectRobots)
  usePolling(overview.reload, 5000)
  const lowBat = config.data?.lowBat ?? 20
  const low = robots.filter((r) => r.battery < lowBat)

  return (
    <Resource state={overview}>
      {(o) => {
        const m = o.missionCounts
        const r = o.robotCounts
        const done = m.completed + m.completedByHuman
        const total = done + m.deliveryFailed + m.pending + m.assigned + m.inProgress + m.rescheduled + m.cancelled
        const attention = r.maintenance + r.error + r.inactive
        return (
          <>
            <PageHeader screen="dashboard" actions={<span className="chip plain">Cập nhật {formatClockSec(o.generatedAt)}</span>}>
              Tình hình trong ngày {o.businessDate} của đội robot. Cùng nguồn số liệu với Hàng chờ, Cảnh báo &amp; sự cố và Hiệu suất robot.
            </PageHeader>
            {o.openIncidentCount || low.length ? (
              <div className="alerts">
                {o.openIncidentCount > 0 && (
                  <div className="alert-row crit">
                    <span>
                      <b>{o.openIncidentCount} sự cố đang mở</b>
                    </span>
                    <Link className="btn sm" to={SCREENS.incidents.path}>
                      Xem sự cố
                    </Link>
                  </div>
                )}
                {low.length > 0 && (
                  <div className="alert-row warn">
                    <span>
                      <b>
                        {low.length} robot pin dưới {lowBat}%
                      </b>{' '}
                      <span className="muted">· {low.map((x) => x.id).join(', ')}</span>
                    </span>
                    <Link className="btn sm" to={SCREENS.live.path}>
                      Xem bản đồ
                    </Link>
                  </div>
                )}
              </div>
            ) : (
              <div className="note" style={{ borderColor: 'var(--ok)', background: 'var(--ok-soft)' }}>
                ✓ Không có cảnh báo: không sự cố mở, pin các robot đều trên ngưỡng.
              </div>
            )}
            <div className="kpis">
              <Kpi label="Hoàn thành" value={done} sub={`trên ${total} nhiệm vụ · ${m.deliveryFailed} không thành công`} meter={total ? (done / total) * 100 : 0} />
              <Kpi label="Đúng hạn" value={formatPct(o.onTime.rate)} sub={o.onTime.eligible ? `${o.onTime.onTime}/${o.onTime.eligible} đơn có hạn` : 'chưa có đơn có hạn hoàn thành'} />
              <Kpi label="Đang chạy / chờ" value={`${m.assigned + m.inProgress} / ${o.queueCount}`} sub={`${m.rescheduled} chờ giao lại`} />
              <Kpi label="Sự cố đang mở" value={o.openIncidentCount} color={o.openIncidentCount ? 'var(--crit)' : undefined} />
            </div>
            <section className="ch-card">
              <div className="ch-head">
                <div>
                  <h2>Đội robot</h2>
                  <p>
                    {r.onTrip} đang chạy chuyến · {r.available} sẵn sàng · {r.charging} đang sạc{attention ? ` · ${attention} cần chú ý` : ''}. Bấm mã robot để xem chi tiết.
                  </p>
                </div>
                <Link className="btn sm" to={SCREENS.robotPerf.path}>
                  Hiệu suất robot
                </Link>
              </div>
              <div className="tbl-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Robot</th>
                      <th>Trạng thái</th>
                      <th>Pin</th>
                      <th>Đang làm</th>
                    </tr>
                  </thead>
                  <tbody>
                    {robots.map((x) => (
                      <tr key={x.id}>
                        <td>
                          <RobotLink id={x.id} />
                          <div className="muted" style={{ fontSize: 12 }}>
                            {x.typeName} · {x.floor}
                          </div>
                        </td>
                        <td>
                          <RobotStateChips robot={x} />
                        </td>
                        <td style={{ width: 96 }}>
                          <BatteryBar value={x.battery} threshold={lowBat} />
                          <div className="muted num" style={{ fontSize: 12 }}>{Math.round(x.battery)}%</div>
                        </td>
                        <td>{x.activity}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </>
        )
      }}
    </Resource>
  )
}

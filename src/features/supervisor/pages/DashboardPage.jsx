import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { BatteryBar, RobotStateChips } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { GoalKpi } from '../../../components/ui/Report'
import { GOAL } from '../../../constants/goals'
import { Resource } from '../../../components/ui/States'
import { ChartCard, ChartLegend, ColumnChart } from '../../../components/charts/Charts'
import { SCREENS } from '../../../constants/navigation'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { durS, pctS } from '../../../utils/format'
import { selectClock, selectRobots } from '../../live/liveSlice'

const pad = (h) => String(h).padStart(2, '0')
const MUTED_JOB = { returning: 'Về trạm', charging: 'Đang sạc', maintenance: 'Bảo trì', suspended: 'Tạm ngưng', fault: 'Báo lỗi' }

// fleetState() của engine, theo trạng thái trực tiếp của robot
function fleetState(robots) {
  const c = { work: 0, charge: 0, idle: 0, maint: 0, fault: 0, susp: 0 }
  robots.forEach((r) => {
    const s = r.displayState
    if (s === 'moving' || s === 'stopped' || s === 'returning') c.work++
    else if (s === 'charging') c.charge++
    else if (s === 'idle' || s === 'waiting') c.idle++
    else if (s === 'maintenance') c.maint++
    else if (s === 'fault' || s === 'offline') c.fault++
    else if (s === 'suspended') c.susp++
  })
  return c
}

// robotJob() của engine: chuyến đang chạy (từ API) hoặc trạng thái của robot
function RobotJob({ robot: r, job }) {
  if (job) {
    if (!job.place) return job.kind
    return (
      <>
        {job.kind} · {r.await ? 'chờ khoa lấy hàng tại' : r.displayState === 'stopped' ? 'dừng tại' : 'tới'} <b>{job.place}</b>
      </>
    )
  }
  if (r.displayState === 'offline') return <span className="muted">Mất kết nối</span>
  return <span className="muted">{MUTED_JOB[r.displayState] || 'Chờ lệnh'}</span>
}

// pgDash() của engine
export function DashboardPage() {
  const navigate = useNavigate()
  const state = useResource('supervisor.dashboard')
  usePolling(state.reload, 2000)
  const robots = useSelector(selectRobots)
  const clock = useSelector(selectClock).time

  return (
    <>
      <PageHeader screen="dashboard" actions={<span className="chip plain">Cập nhật {clock}</span>}>
        Tình hình trong ngày của đội robot. Cùng nguồn số liệu với Hàng chờ, Cảnh báo & sự cố và Hiệu suất robot.
      </PageHeader>
      <Resource state={state}>
        {(d) => {
          const T = d.kpi
          const lowB = robots.filter((r) => r.lowBattery)
          const fs = fleetState(robots)
          const attention = fs.maint + fs.fault + fs.susp
          const hasAlerts = d.incidents.length || d.overdue.length || lowB.length
          return (
            <>
              {hasAlerts ? (
                <div className="alerts">
                  {d.incidents.map((i) => (
                    <div key={i.id} className="alert-row crit">
                      <span>
                        <b>{i.id}</b> · {i.typeName}
                        {i.robot ? ` · ${i.robot}` : ''} <span className="muted">· mở {durS(i.openSeconds)}</span>
                      </span>
                      <button type="button" className="btn sm" onClick={() => navigate(`${SCREENS.incidents.path}?id=${encodeURIComponent(i.id)}`)}>
                        Xem sự cố
                      </button>
                    </div>
                  ))}
                  {d.overdue.length > 0 && (
                    <div className="alert-row warn">
                      <span>
                        <b>{d.overdue.length} nhiệm vụ quá hạn</b>{' '}
                        <span className="muted">
                          · {d.overdue.slice(0, 3).join(', ')}
                          {d.overdue.length > 3 ? '…' : ''}
                        </span>
                      </span>
                      <button type="button" className="btn sm" onClick={() => navigate(SCREENS.queue.path)}>
                        Xem hàng đợi
                      </button>
                    </div>
                  )}
                  {lowB.length > 0 && (
                    <div className="alert-row warn">
                      <span>
                        <b>
                          {lowB.length} robot pin dưới {d.lowBat}%
                        </b>{' '}
                        <span className="muted">· {lowB.map((r) => r.id).join(', ')}</span>
                      </span>
                      <button type="button" className="btn sm" onClick={() => navigate(SCREENS.live.path)}>
                        Xem bản đồ
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="note" style={{ borderColor: 'var(--ok)', background: 'var(--ok-soft)' }}>
                  ✓ Không có cảnh báo: không sự cố mở, không nhiệm vụ quá hạn, pin các robot đều trên ngưỡng.
                </div>
              )}
              <div className="kpis">
                <Kpi label="Hoàn thành" value={T.done} sub={`trên ${T.total} nhiệm vụ · ${T.failed} thất bại`} meter={T.total ? (T.done / T.total) * 100 : 0} />
                <GoalKpi
                  label="Đúng hạn"
                  value={pctS(T.ontime)}
                  sub={T.dlN ? `${T.dlN - T.lateN}/${T.dlN} đơn có hạn · mục tiêu ${pctS(GOAL.ontime)}` : 'chưa có đơn có hạn hoàn thành'}
                  ratio={T.ontime}
                  goal={GOAL.ontime}
                />
                <Kpi
                  label="Đang chạy / chờ"
                  value={`${T.run} / ${T.queue}`}
                  sub={d.overdue.length ? `${d.overdue.length} quá hạn` : 'không có đơn quá hạn'}
                  color={d.overdue.length ? 'var(--crit)' : undefined}
                />
                <Kpi
                  label="Sự cố đang mở"
                  value={d.incidents.length}
                  sub={`${d.incidentsToday} sự cố trong ngày`}
                  color={d.incidents.length ? 'var(--crit)' : undefined}
                />
              </div>
              <div className="grid g-dash">
                <section className="ch-card">
                  <div className="ch-head">
                    <div>
                      <h2>Đội robot</h2>
                      <p>
                        {fs.work} đang làm việc · {fs.idle} sẵn sàng · {fs.charge} đang sạc{attention ? ` · ${attention} cần chú ý` : ''}. Bấm một dòng để xem chi tiết.
                      </p>
                    </div>
                    <button type="button" className="btn sm" onClick={() => navigate(SCREENS.robotPerf.path)}>
                      Hiệu suất robot
                    </button>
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
                        {robots.map((r) => (
                          <tr key={r.id} className="click" onClick={() => navigate(`${SCREENS.robotDetail.path}?id=${encodeURIComponent(r.id)}`)}>
                            <td>
                              <b className="nw">{r.id}</b>
                              <div className="muted" style={{ fontSize: 12 }}>
                                {r.typeName} · {r.floor}
                              </div>
                            </td>
                            <td>
                              <RobotStateChips robot={r} />
                            </td>
                            <td style={{ width: 96 }}>
                              <BatteryBar value={r.battery} threshold={d.lowBat} />
                              <div className="muted num" style={{ fontSize: 12 }}>{Math.round(r.battery)}%</div>
                            </td>
                            <td>
                              <RobotJob robot={r} job={d.jobs[r.id]} />
                            </td>
                          </tr>
                        ))}
                        {!robots.length && (
                          <tr>
                            <td colSpan="4" className="muted">Chưa có robot.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
                <ChartCard
                  title="Nhiệm vụ hoàn thành theo giờ"
                  sub={`Số nhiệm vụ đóng lại trong từng khung giờ, tách theo loại. Tính từ 06:00, bây giờ là ${clock.slice(0, 5)}.`}
                  legend={<ChartLegend items={d.series} />}
                >
                  <ColumnChart
                    cats={d.byHour.map((r) => ({ l: r.h + 'h', full: `${pad(r.h)}:00 – ${pad(r.h + 1)}:00`, v: r.v, now: r.h === d.nowHour, future: r.h > d.nowHour }))}
                    series={d.series}
                    stacked
                    aria="Nhiệm vụ hoàn thành theo giờ"
                  />
                </ChartCard>
              </div>
            </>
          )
        }}
      </Resource>
    </>
  )
}

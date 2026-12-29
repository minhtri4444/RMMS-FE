import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, BatteryLow, CheckCircle2, ChevronRight, Clock, PackageX, PlayCircle, ShieldCheck } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { BatteryBar, RobotStateChips, RobotTag } from '../../../components/ui/Chips'
import { fleetState, robotBattery } from '../../../utils/robot'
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
const MUTED_JOB = { returning: 'Về trạm', charging: 'Đang sạc', maintenance: 'Bảo trì', suspended: 'Tạm ngưng', fault: 'Báo lỗi', waiting: 'Chưa nối lần nào' }

function RobotJob({ robot: r, job }) {
  if (job) {
    if (!job.place) return job.kind
    return (
      <>
        {job.kind} · {r.await ? 'chờ lấy hàng tại' : r.displayState === 'stopped' ? 'dừng tại' : 'tới'} <b>{job.place}</b>
      </>
    )
  }
  if (r.displayState === 'offline') return <span className="muted">Mất kết nối</span>
  return <span className="muted">{MUTED_JOB[r.displayState] || 'Chờ lệnh'}</span>
}

function FleetBar({ total, fs, attention }) {
  if (!total) return null
  const segs = [
    { key: 'work', label: 'Đang chạy', count: fs.work, color: 'var(--st-work)' },
    { key: 'idle', label: 'Sẵn sàng', count: fs.idle, color: 'var(--st-idle)' },
    { key: 'charge', label: 'Đang sạc', count: fs.charge, color: 'var(--st-charge)' },
    { key: 'wait', label: 'Chờ kết nối', count: fs.wait, color: 'var(--warn)' },
    { key: 'attn', label: 'Cần chú ý', count: attention, color: 'var(--crit)' },
  ]
  return (
    <div className="fleet-overview">
      <div className="fleet-bar" role="img" aria-label={`Phân bố ${total} robot`}>
        {segs
          .filter((s) => s.count > 0)
          .map((s) => (
            <i key={s.key} style={{ width: `${(s.count / total) * 100}%`, background: s.color }} title={`${s.label}: ${s.count}`} />
          ))}
      </div>
      <div className="fleet-pills">
        {segs
          .filter((s) => s.count > 0 || !['wait', 'attn'].includes(s.key))
          .map((s) => (
            <span key={s.key} className={`fleet-pill${s.key === 'attn' && s.count > 0 ? ' crit' : ''}`}>
              <i style={{ background: s.color }} />
              {s.label} <b>{s.count}</b>
            </span>
          ))}
      </div>
    </div>
  )
}

export function DashboardPage() {
  const navigate = useNavigate()
  const state = useResource('supervisor.dashboard')
  usePolling(state.reload, 2000)
  const robots = useSelector(selectRobots)
  const clock = useSelector(selectClock).time

  return (
    <>
      <PageHeader
        screen="dashboard"
        actions={
          <span className="live-pill" title="Tự động đồng bộ mỗi 2 giây">
            <span className="live-dot" aria-hidden="true" />
            Cập nhật {clock}
          </span>
        }
      >
        Tổng quan hoạt động trong ngày của toàn đội robot, đồng bộ với Hàng chờ, Sự cố và Hiệu suất robot.
      </PageHeader>
      <Resource state={state}>
        {(d) => {
          const T = d.kpi
          const lowB = robots.filter((r) => r.lowBattery)
          const fs = fleetState(robots)
          const attention = fs.maint + fs.fault + fs.susp
          const belowGoal = T.dlN > 0 && T.ontime < GOAL.ontime
          const hasAlerts = d.incidents.length || d.overdue.length || lowB.length || T.failed || belowGoal
          return (
            <>
              {hasAlerts ? (
                <div className="alerts">
                  {d.incidents.map((i) => (
                    <div key={i.id} className="alert-row crit">
                      <span className="alert-msg">
                        <AlertTriangle size={16} className="alert-ic" aria-hidden="true" />
                        <span>
                          <b>{i.id}</b> · {i.typeName}
                          {i.robot ? ` · ${i.robot}` : ''} <span className="muted">· mở {durS(i.openSeconds)}</span>
                        </span>
                      </span>
                      <button type="button" className="btn sm" onClick={() => navigate(`${SCREENS.incidents.path}?id=${encodeURIComponent(i.id)}`)}>
                        Xem chi tiết
                      </button>
                    </div>
                  ))}
                  {d.overdue.length > 0 && (
                    <div className="alert-row warn">
                      <span className="alert-msg">
                        <Clock size={16} className="alert-ic" aria-hidden="true" />
                        <span>
                          <b>{d.overdue.length} nhiệm vụ quá hạn</b>{' '}
                          <span className="muted">
                            · {d.overdue.slice(0, 3).join(', ')}
                            {d.overdue.length > 3 ? '…' : ''}
                          </span>
                        </span>
                      </span>
                      <button type="button" className="btn sm" onClick={() => navigate(SCREENS.queue.path)}>
                        Hàng chờ
                      </button>
                    </div>
                  )}
                  {belowGoal && (
                    <div className="alert-row warn">
                      <span className="alert-msg">
                        <Clock size={16} className="alert-ic" aria-hidden="true" />
                        <span>
                          <b>Đúng hạn {pctS(T.ontime)}, dưới mục tiêu {pctS(GOAL.ontime)}</b>{' '}
                          <span className="muted">· {T.lateN} trong {T.dlN} đơn có hạn giao trễ</span>
                        </span>
                      </span>
                      <button type="button" className="btn sm" onClick={() => navigate(SCREENS.opsReport.path)}>
                        Báo cáo
                      </button>
                    </div>
                  )}
                  {T.failed > 0 && (
                    <div className="alert-row warn">
                      <span className="alert-msg">
                        <PackageX size={16} className="alert-ic" aria-hidden="true" />
                        <span>
                          <b>{T.failed} đơn hôm nay giao không thành công</b>
                        </span>
                      </span>
                      <button type="button" className="btn sm" onClick={() => navigate(SCREENS.taskHistory.path)}>
                        Lịch sử
                      </button>
                    </div>
                  )}
                  {lowB.length > 0 && (
                    <div className="alert-row warn">
                      <span className="alert-msg">
                        <BatteryLow size={16} className="alert-ic" aria-hidden="true" />
                        <span>
                          <b>{lowB.length} robot pin dưới {d.lowBat}%</b>{' '}
                          <span className="muted">· {lowB.map((r) => r.id).join(', ')}</span>
                        </span>
                      </span>
                      <button type="button" className="btn sm" onClick={() => navigate(SCREENS.live.path)}>
                        Bản đồ
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <div className="status-ok-banner">
                  <ShieldCheck size={17} aria-hidden="true" />
                  <span>Hệ thống vận hành ổn định: không sự cố đang mở, không đơn quá hạn hay giao không thành công, pin toàn đội trên ngưỡng.</span>
                </div>
              )}
              <div className="kpis">
                <Kpi
                  icon={CheckCircle2}
                  tone="ok"
                  label="Hoàn thành"
                  value={T.done}
                  sub={`trên ${T.total} nhiệm vụ · ${T.failed} thất bại`}
                  meter={T.total ? (T.done / T.total) * 100 : 0}
                  meterClass="ok"
                />
                <GoalKpi
                  icon={Clock}
                  label="Đúng hạn"
                  value={pctS(T.ontime)}
                  sub={T.dlN ? `${T.dlN - T.lateN}/${T.dlN} đơn · mục tiêu ${pctS(GOAL.ontime)}` : 'chưa có đơn có hạn nào giao xong'}
                  ratio={T.ontime}
                  goal={GOAL.ontime}
                />
                <Kpi
                  icon={PlayCircle}
                  tone={d.overdue.length ? 'crit' : 'accent'}
                  label="Đang chạy / chờ"
                  value={`${T.run} / ${T.queue}`}
                  sub={d.overdue.length ? `${d.overdue.length} quá hạn` : 'đúng tiến độ'}
                  color={d.overdue.length ? 'var(--crit)' : undefined}
                />
                <Kpi
                  icon={AlertTriangle}
                  tone={d.incidents.length ? 'crit' : 'ok'}
                  label="Sự cố đang mở"
                  value={d.incidents.length}
                  sub={`${d.incidentsToday} sự cố hôm nay`}
                  color={d.incidents.length ? 'var(--crit)' : undefined}
                />
              </div>
              <div className="grid g-dash">
                <section className="ch-card">
                  <div className="ch-head">
                    <div>
                      <h2>Đội robot ({robots.length})</h2>
                      <p>Bấm vào từng robot để xem chi tiết hành trình và hiệu suất.</p>
                    </div>
                    <button type="button" className="btn sm" onClick={() => navigate(SCREENS.robotPerf.path)}>
                      Hiệu suất
                      <ChevronRight size={14} />
                    </button>
                  </div>
                  <FleetBar total={robots.length} fs={fs} attention={attention} />
                  <div className="tbl-wrap">
                    <table>
                      <thead>
                        <tr>
                          <th>Robot</th>
                          <th>Trạng thái</th>
                          <th>Pin</th>
                          <th>Hoạt động</th>
                          <th aria-label="Chi tiết" style={{ width: 28 }} />
                        </tr>
                      </thead>
                      <tbody>
                        {robots.map((r) => (
                          <tr key={r.id} className="click" onClick={() => navigate(`${SCREENS.robotDetail.path}?id=${encodeURIComponent(r.id)}`)}>
                            <td>
                              <RobotTag color={r.color} label={r.id} />
                              <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                                {r.typeName} · {r.floor}
                              </div>
                            </td>
                            <td>
                              <RobotStateChips robot={r} />
                            </td>
                            <td style={{ width: 112 }}>
                              <BatteryBar value={robotBattery(r)} threshold={d.lowBat} showPct />
                            </td>
                            <td>
                              <RobotJob robot={r} job={d.jobs[r.id]} />
                            </td>
                            <td className="row-chev">
                              <ChevronRight size={15} />
                            </td>
                          </tr>
                        ))}
                        {!robots.length && (
                          <tr>
                            <td colSpan="5" className="muted">Chưa có robot.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
                <ChartCard
                  title="Hoàn thành theo giờ"
                  sub={`Từ 06:00 đến ${clock.slice(0, 5)}`}
                  right={<span className="chip acc plain">{T.done} hoàn thành</span>}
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

import { useSim } from '../../../sim/useSim'
import { Battery, GoalKpi, Head, Html, RobotState } from '../../../sim/SimUi'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { DashboardLive } from './DashboardLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function DashboardSim() {
  const sim = useSim('sc20', 2000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, MTYPE, RTYPE, GOAL, pctS } = sim
    const T = sim.todayStats()
    const open = S.incidents.filter((i) => i.status === 'open')
    const lowB = S.robots.filter((r) => r.battery < S.config.lowBat)
    const kinds = sim.MORDER.filter((k) => T.byHour.some((r) => r.v[k] > 0))
    if (!kinds.length) kinds.push('MEDICINE_DELIVERY')
    const series = kinds.map((k) => ({ name: MTYPE[k].name, color: MTYPE[k].color }))
    const pad = (h) => String(h).padStart(2, '0')
    // biểu đồ cột do bộ vẽ biểu đồ của lõi mô phỏng dựng (SVG + tooltip)
    const hourCard = sim.chartCard(
      'Nhiệm vụ hoàn thành theo giờ',
      `Số nhiệm vụ đóng lại trong từng khung giờ, tách theo loại. Tính từ 06:00, bây giờ là ${sim.hhmm(S.simT)}.`,
      sim.colChart({
        cats: T.byHour.map((r) => ({ l: r.h + 'h', full: `${pad(r.h)}:00 – ${pad(r.h + 1)}:00`, v: kinds.map((k) => r.v[k]), now: r.h === T.nowH, future: r.h > T.nowH })),
        series,
        stacked: true,
        aria: 'Nhiệm vụ hoàn thành theo giờ',
      }),
      sim.chLegend(series),
    )
    const fs = sim.fleetState()
    const attention = fs.maint + fs.fault + fs.susp
    const hasAlerts = open.length || T.overdue.length || lowB.length
    return (
      <>
        <Head screen="dashboard" sub="Tình hình trong ngày của đội robot. Cùng nguồn số liệu với Hàng chờ, Cảnh báo & sự cố và Hiệu suất robot.">
          <span className="chip plain">Cập nhật {sim.hhmmss(S.simT)}</span>
        </Head>
        {hasAlerts ? (
          <div className="alerts">
            {open.map((i) => (
              <div key={i.id} className="alert-row crit">
                <span>
                  <b>{i.id}</b> · {sim.INC[i.type]}
                  {i.robotId && i.robotId !== '—' ? ` · ${sim.rname(i.robotId)}` : ''} <span className="muted">· mở {sim.durS(S.simT - i.time)}</span>
                </span>
                <button type="button" className="btn sm" data-act="selIncGo" data-id={i.id}>
                  Xem sự cố
                </button>
              </div>
            ))}
            {T.overdue.length > 0 && (
              <div className="alert-row warn">
                <span>
                  <b>{T.overdue.length} nhiệm vụ quá hạn</b>{' '}
                  <span className="muted">
                    · {T.overdue.slice(0, 3).map((t) => t.id).join(', ')}
                    {T.overdue.length > 3 ? '…' : ''}
                  </span>
                </span>
                <button type="button" className="btn sm" data-act="nav" data-r="sc12">
                  Xem hàng đợi
                </button>
              </div>
            )}
            {lowB.length > 0 && (
              <div className="alert-row warn">
                <span>
                  <b>
                    {lowB.length} robot pin dưới {S.config.lowBat}%
                  </b>{' '}
                  <span className="muted">· {lowB.map((r) => r.id).join(', ')}</span>
                </span>
                <button type="button" className="btn sm" data-act="nav" data-r="sc13">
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
            sim={sim}
            label="Đúng hạn"
            value={pctS(T.ontime)}
            sub={T.dlN ? `${T.dlN - T.lateN}/${T.dlN} đơn có hạn · mục tiêu ${pctS(GOAL.ontime)}` : 'chưa có đơn có hạn hoàn thành'}
            ratio={T.ontime}
            goal={GOAL.ontime}
          />
          <Kpi
            label="Đang chạy / chờ"
            value={`${T.run.length} / ${T.queue.length}`}
            sub={T.overdue.length ? `${T.overdue.length} quá hạn` : 'không có đơn quá hạn'}
            color={T.overdue.length ? 'var(--crit)' : undefined}
          />
          <Kpi label="Sự cố đang mở" value={open.length} sub={`${S.incidents.length} sự cố trong ngày`} color={open.length ? 'var(--crit)' : undefined} />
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
              <button type="button" className="btn sm" data-act="nav" data-r="sc23">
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
                  {S.robots.map((r) => (
                    <tr key={r.id} className="click" data-act="robot" data-id={r.id}>
                      <td>
                        <b className="nw">{r.id}</b>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {RTYPE[r.type].name} · {r.floor}
                        </div>
                      </td>
                      <td>
                        <RobotState robot={r} />
                      </td>
                      <td style={{ width: 96 }}>
                        <Battery sim={sim} value={r.battery} />
                        <div className="muted num" style={{ fontSize: 12 }}>{Math.round(r.battery)}%</div>
                      </td>
                      <td>
                        <Html html={sim.robotJob(r)} />
                      </td>
                    </tr>
                  ))}
                  {!S.robots.length && (
                    <tr>
                      <td colSpan="4" className="muted">Chưa có robot.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
          <Html html={hourCard} />
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (DashboardLive.jsx)
export function DashboardPage() {
  return USE_MOCK ? <DashboardSim /> : <DashboardLive />
}

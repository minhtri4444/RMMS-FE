import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Activity, Award, CheckCircle2, Clock } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Chip } from '../../../components/ui/Chips'
import { CellPct, GoalKpi, RatingChip } from '../../../components/ui/Report'
import { GOAL } from '../../../constants/goals'
import { Kpi } from '../../../components/ui/Kpi'
import { Resource } from '../../../components/ui/States'
import { SCREENS } from '../../../constants/navigation'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { fnum, pctS } from '../../../utils/format'

export function RobotPerformancePage() {
  const navigate = useNavigate()
  const floors = useResource('floors').data?.items || []
  const [picked, setPicked] = useState('all')
  const floor = picked !== 'all' && floors.length && !floors.some((f) => f.code === picked) ? 'all' : picked
  const state = useResource('supervisor.performance', { floor })
  usePolling(state.reload, 2000)

  return (
    <>
      <PageHeader screen="robotPerf">Điểm hiệu suất từng robot trong ngày (tính từ 06:00). Xếp điểm thấp lên đầu để dễ theo dõi.</PageHeader>
      <div className="fbar">
        <span className="lbl">Tầng</span>
        <div className="seg-tabs" role="group" aria-label="Tầng">
          {[['all', 'Tất cả']].concat(floors.map((f) => [f.code, f.code])).map(([k, v]) => (
            <button key={k} type="button" className={floor === k ? 'on' : ''} onClick={() => setPicked(k)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <Resource state={state}>
        {(P) => {
          const F = P.fleet
          const list = [...P.robots].sort((a, b) => (a.score ?? 101) - (b.score ?? 101) || a.id.localeCompare(b.id))
          return (
            <>
              <div className="kpis">
                <Kpi
                  icon={Award}
                  label="Điểm hiệu suất TB"
                  value={F.score == null ? '—' : F.score}
                  sub={
                    <>
                      <RatingChip score={F.score} /> · {F.scoredN}/{F.count} robot
                    </>
                  }
                />
                <GoalKpi icon={CheckCircle2} label="Hoàn thành" value={pctS(F.completion)} sub={`${F.done} xong · ${F.failed} lỗi · mục tiêu ${pctS(GOAL.done)}`} ratio={F.completion} goal={GOAL.done} />
                <GoalKpi
                  icon={Clock}
                  label="Giao đúng hạn"
                  value={pctS(F.ontime)}
                  sub={F.dlN ? `${F.dlN - F.lateN}/${F.dlN} đơn · mục tiêu ${pctS(GOAL.ontime)}` : 'chưa có đơn có hạn'}
                  ratio={F.ontime}
                  goal={GOAL.ontime}
                />
                <GoalKpi icon={Activity} label="Độ sẵn sàng" value={pctS(F.avail)} sub={`mục tiêu ${pctS(GOAL.avail)}`} ratio={F.avail} goal={GOAL.avail} />
              </div>
              <section className="card">
                <div className="ch-head" style={{ marginBottom: 10 }}>
                  <div>
                    <h2>Bảng xếp hạng robot</h2>
                    <p>Điểm thấp xếp trên · dấu ▾ là thấp hơn mục tiêu.</p>
                  </div>
                </div>
                <div className="tbl-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Robot</th>
                        <th>Điểm</th>
                        <th>Hoàn thành</th>
                        <th>Đúng hạn</th>
                        <th>Sẵn sàng</th>
                        <th>Quãng đường</th>
                        <th>Sự cố</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((s) => (
                        <tr key={s.id} className="click" onClick={() => navigate(`${SCREENS.robotDetail.path}?id=${encodeURIComponent(s.id)}`)}>
                          <td>
                            <b className="nw">{s.id}</b>
                            <div className="muted" style={{ fontSize: 12 }}>
                              {s.typeName} · {s.floor}
                            </div>
                          </td>
                          <td className="num">
                            {s.score == null ? <span className="muted">—</span> : <b>{s.score}</b>}
                            <div>
                              <RatingChip score={s.score} />
                            </div>
                          </td>
                          <td className="num">
                            <CellPct value={s.completion} goal={GOAL.done} />
                            <div className="muted" style={{ fontSize: 12 }}>
                              {s.done}/{s.done + s.failed}
                            </div>
                          </td>
                          <td className="num">
                            <CellPct value={s.ontime} goal={GOAL.ontime} />
                            <div className="muted" style={{ fontSize: 12 }}>{s.dlN ? `${s.dlN - s.lateN}/${s.dlN}` : ''}</div>
                          </td>
                          <td className="num">
                            <CellPct value={s.avail} goal={GOAL.avail} />
                          </td>
                          <td className="num">
                            {fnum(s.dist)} m<div className="muted" style={{ fontSize: 12 }}>{s.trips} chuyến</div>
                          </td>
                          <td className="num">
                            {s.incs}{' '}
                            {s.incsOpen ? <Chip tone="crit" plain>{s.incsOpen} mở</Chip> : null}
                          </td>
                        </tr>
                      ))}
                      {!list.length && (
                        <tr>
                          <td colSpan="7" className="muted">Không có robot ở tầng này.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )
        }}
      </Resource>
    </>
  )
}

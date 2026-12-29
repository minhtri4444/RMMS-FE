import { useMemo, useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { Activity, Award, Building2, CheckCircle2, ChevronRight, Clock } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Chip, RobotTag } from '../../../components/ui/Chips'
import { CellPct, GoalKpi, RatingChip } from '../../../components/ui/Report'
import { GOAL } from '../../../constants/goals'
import { Kpi } from '../../../components/ui/Kpi'
import { Resource } from '../../../components/ui/States'
import { SCREENS } from '../../../constants/navigation'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { fnum, pctS } from '../../../utils/format'
import { selectRobots } from '../../live/liveSlice'

const TYPE_COLOR = {
  MED_CART: 'var(--r-med)',
  SUPPLY_CART: 'var(--r-sup)',
  WASTE_CART: 'var(--r-waste)',
  CLEAN_BOT: 'var(--r-clean)',
  SPECIMEN_CART: 'var(--r-spec)',
}

const scoreTone = (sc) => (sc == null ? 'accent' : sc >= 90 ? 'ok' : sc >= 75 ? 'accent' : sc >= 60 ? 'warn' : 'crit')

export function RobotPerformancePage() {
  const navigate = useNavigate()
  const floors = useResource('floors').data?.items || []
  const liveRobots = useSelector(selectRobots)
  const colorById = useMemo(() => new Map(liveRobots.map((r) => [r.id, r.color])), [liveRobots])
  const [picked, setPicked] = useState('all')
  const floor = picked !== 'all' && floors.length && !floors.some((f) => f.code === picked) ? 'all' : picked
  const state = useResource('supervisor.performance', { floor })
  usePolling(state.reload, 2000)

  return (
    <>
      <PageHeader screen="robotPerf">Điểm hiệu suất từng robot trong ngày (tính từ 06:00), chỉ tính đơn robot tự giao. Xếp điểm thấp lên đầu để dễ theo dõi.</PageHeader>
      <div className="sup-toolbar">
        <span className="sup-tb-lbl">
          <Building2 size={15} aria-hidden="true" />
          Lọc theo tầng
        </span>
        <div className="seg-tabs" role="group" aria-label="Tầng">
          {[['all', 'Tất cả']].concat(floors.map((f) => [f.code, f.code])).map(([k, v]) => (
            <button key={k} type="button" className={floor === k ? 'on' : ''} onClick={() => setPicked(k)}>
              {v}
            </button>
          ))}
        </div>
        {state.data?.fleet && (
          <span className="chip plain" style={{ marginLeft: 'auto' }}>
            {state.data.fleet.count} robot
          </span>
        )}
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
                  tone={scoreTone(F.score)}
                  label="Điểm hiệu suất TB"
                  value={F.score == null ? '—' : F.score}
                  sub={
                    <>
                      <RatingChip score={F.score} /> · {F.scoredN}/{F.count} robot
                    </>
                  }
                  meter={F.score == null ? null : F.score}
                  meterClass={F.score == null ? '' : F.score >= 90 ? 'ok' : F.score >= 75 ? '' : F.score >= 60 ? 'warn' : 'crit'}
                />
                <GoalKpi icon={CheckCircle2} label="Hoàn thành" value={pctS(F.completion)} sub={`${F.done} robot giao · ${F.byHuman ? `${F.byHuman} người giao tay · ` : ''}${F.failed} lỗi · mục tiêu ${pctS(GOAL.done)}`} ratio={F.completion} goal={GOAL.done} />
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
                <div className="ch-head" style={{ marginBottom: 12 }}>
                  <div>
                    <h2>Bảng xếp hạng robot</h2>
                    <p>Điểm thấp xếp trên để ưu tiên kiểm tra · dấu ▾ là thấp hơn mục tiêu.</p>
                  </div>
                </div>
                <div className="tbl-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Robot</th>
                        <th>Điểm hiệu suất</th>
                        <th>Hoàn thành</th>
                        <th>Đúng hạn</th>
                        <th>Sẵn sàng</th>
                        <th>Quãng đường</th>
                        <th>Sự cố</th>
                        <th aria-label="Chi tiết" style={{ width: 28 }} />
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((s) => {
                        const rowCls = ['click', s.incsOpen > 0 || (s.score != null && s.score < 60) ? 'row-crit' : s.score != null && s.score < 75 ? 'row-warn' : '']
                          .filter(Boolean)
                          .join(' ')
                        const st = scoreTone(s.score)
                        return (
                          <tr key={s.id} className={rowCls} onClick={() => navigate(`${SCREENS.robotDetail.path}?id=${encodeURIComponent(s.id)}`)}>
                            <td>
                              <RobotTag color={colorById.get(s.id) || TYPE_COLOR[s.type] || 'var(--accent)'} label={s.id} />
                              <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                                {s.typeName} · {s.floor}
                              </div>
                            </td>
                            <td style={{ minWidth: 162 }}>
                              <div className="score-cell">
                                <div className="score-top">
                                  {s.score == null ? <span className="muted">—</span> : <b className="score-val num">{s.score}</b>}
                                  <RatingChip score={s.score} />
                                </div>
                                {s.score != null && (
                                  <div className="score-bar" aria-hidden="true">
                                    <i className={`tone-${st}`} style={{ width: `${Math.max(4, Math.min(100, s.score))}%` }} />
                                  </div>
                                )}
                              </div>
                            </td>
                            <td className="num">
                              <CellPct value={s.completion} goal={GOAL.done} />
                              <div className="muted" style={{ fontSize: 12 }}>
                                {s.done}/{s.done + s.byHuman + s.failed}
                                {s.byHuman > 0 && ` · ${s.byHuman} giao tay`}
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
                            <td className="row-chev">
                              <ChevronRight size={15} />
                            </td>
                          </tr>
                        )
                      })}
                      {!list.length && (
                        <tr>
                          <td colSpan="8" className="muted">Không có robot ở tầng này.</td>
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

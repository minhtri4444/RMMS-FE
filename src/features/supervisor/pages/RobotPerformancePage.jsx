import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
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

// pgPerf() của engine
export function RobotPerformancePage() {
  const navigate = useNavigate()
  const floors = useResource('floors').data?.items || []
  const [picked, setPicked] = useState('all')
  // tầng đang lọc đã bị xoá thì coi như xem tất cả
  const floor = picked !== 'all' && floors.length && !floors.some((f) => f.code === picked) ? 'all' : picked
  const state = useResource('supervisor.performance', { floor })
  usePolling(state.reload, 2000)

  return (
    <>
      <PageHeader screen="robotPerf">Mỗi robot một dòng, tính từ 06:00 hôm nay. Cùng nguồn số liệu với Tổng quan, Hàng chờ và Cảnh báo & sự cố.</PageHeader>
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
                  label="Điểm hiệu suất TB"
                  value={F.score == null ? '—' : F.score}
                  sub={
                    <>
                      <RatingChip score={F.score} /> · {F.scoredN}/{F.count} robot có điểm
                    </>
                  }
                />
                <GoalKpi label="Hoàn thành" value={pctS(F.completion)} sub={`${F.done} xong · ${F.failed} thất bại · mục tiêu ${pctS(GOAL.done)}`} ratio={F.completion} goal={GOAL.done} />
                <GoalKpi
                  label="Giao đúng hạn"
                  value={pctS(F.ontime)}
                  sub={F.dlN ? `${F.dlN - F.lateN}/${F.dlN} đơn có hạn · mục tiêu ${pctS(GOAL.ontime)}` : 'chưa có đơn có hạn'}
                  ratio={F.ontime}
                  goal={GOAL.ontime}
                />
                <GoalKpi label="Độ sẵn sàng" value={pctS(F.avail)} sub={`mục tiêu ${pctS(GOAL.avail)}`} ratio={F.avail} goal={GOAL.avail} />
              </div>
              <section className="card">
                <div className="ch-head">
                  <div>
                    <h2>Hiệu suất theo robot</h2>
                    <p>Xếp điểm thấp lên đầu để thấy robot cần theo dõi. Bấm một dòng để xem chi tiết robot. Số có ▾ là thấp hơn mục tiêu.</p>
                  </div>
                </div>
                <div className="tbl-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Robot</th>
                        <th>Điểm</th>
                        <th>Hoàn thành</th>
                        <th>Giao đúng hạn</th>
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
                            <div className="muted" style={{ fontSize: 12 }}>{s.dlN ? `${s.dlN - s.lateN}/${s.dlN} đơn` : ''}</div>
                          </td>
                          <td className="num">
                            <CellPct value={s.avail} goal={GOAL.avail} />
                          </td>
                          <td className="num">
                            {fnum(s.dist)} m<div className="muted" style={{ fontSize: 12 }}>{s.trips} chuyến</div>
                          </td>
                          <td className="num">
                            {s.incs}{' '}
                            {s.incsOpen ? (
                              <Chip tone="crit" plain>
                                {s.incsOpen} mở
                              </Chip>
                            ) : null}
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
              <div className="note">
                <b>Cách tính.</b> Điểm = 40% hoàn thành + 25% giao đúng hạn + 35% độ sẵn sàng (phần chưa có dữ liệu thì bỏ ra và tính lại trọng số). Hoàn thành = xong / (xong +
                thất bại). Giao đúng hạn = đơn xong trước hạn chót / đơn có hạn. Sẵn sàng = 1 − (thời gian lỗi, mất kết nối, bảo trì) / thời gian quan sát; thời gian tạm ngưng
                không tính. Mốc điểm: từ 90 là Tốt, 75 là Ổn định, 60 là Cần theo dõi.{P.retired ? ` Không gồm ${P.retired} robot đã xoá.` : ''}
              </div>
            </>
          )
        }}
      </Resource>
    </>
  )
}

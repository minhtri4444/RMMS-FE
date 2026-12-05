import { useSim } from '../../../sim/useSim'
import { GoalKpi, Head, Html } from '../../../sim/SimUi'
import { Chip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { RobotPerformanceLive } from './RobotPerformanceLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function RobotPerformanceSim() {
  const sim = useSim('sc23', 2000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, RTYPE, GOAL, pctS, ratingChip, cellPct } = sim
    // tầng đang lọc đã bị xoá thì coi như xem tất cả
    const floor = S.perf.floor !== 'all' && !S.floors.find((f) => f.code === S.perf.floor) ? 'all' : S.perf.floor
    const P = { floor }
    const F = sim.fleetStats((r) => floor === 'all' || r.floor === floor)
    const list = [...F.rs].sort((a, b) => (a.s.score ?? 101) - (b.s.score ?? 101) || a.r.id.localeCompare(b.r.id))
    return (
      <>
        <Head screen="robotPerf" sub="Mỗi robot một dòng, tính từ 06:00 hôm nay. Cùng nguồn số liệu với Tổng quan, Hàng chờ và Cảnh báo & sự cố." />
        <div className="fbar">
          <span className="lbl">Tầng</span>
          <div className="seg-tabs" role="group" aria-label="Tầng">
            {[['all', 'Tất cả']].concat(S.floors.map((f) => [f.code, f.code])).map(([k, v]) => (
              <button key={k} type="button" className={P.floor === k ? 'on' : ''} data-act="perfF" data-k={k}>
                {v}
              </button>
            ))}
          </div>
        </div>
        <div className="kpis">
          <Kpi
            label="Điểm hiệu suất TB"
            value={F.score == null ? '—' : F.score}
            sub={
              <>
                <Html html={ratingChip(F.score)} /> · {F.scoredN}/{F.rs.length} robot có điểm
              </>
            }
          />
          <GoalKpi sim={sim} label="Hoàn thành" value={pctS(F.completion)} sub={`${F.done} xong · ${F.failed} thất bại · mục tiêu ${pctS(GOAL.done)}`} ratio={F.completion} goal={GOAL.done} />
          <GoalKpi
            sim={sim}
            label="Giao đúng hạn"
            value={pctS(F.ontime)}
            sub={F.dlN ? `${F.dlN - F.lateN}/${F.dlN} đơn có hạn · mục tiêu ${pctS(GOAL.ontime)}` : 'chưa có đơn có hạn'}
            ratio={F.ontime}
            goal={GOAL.ontime}
          />
          <GoalKpi sim={sim} label="Độ sẵn sàng" value={pctS(F.avail)} sub={`mục tiêu ${pctS(GOAL.avail)}`} ratio={F.avail} goal={GOAL.avail} />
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
                {list.map(({ r, s }) => (
                  <tr key={r.id} className="click" data-act="robot" data-id={r.id}>
                    <td>
                      <b className="nw">{r.id}</b>
                      <div className="muted" style={{ fontSize: 12 }}>
                        {RTYPE[r.type].name} · {r.floor}
                      </div>
                    </td>
                    <td className="num">
                      {s.score == null ? <span className="muted">—</span> : <b>{s.score}</b>}
                      <div>
                        <Html html={ratingChip(s.score)} />
                      </div>
                    </td>
                    <td className="num">
                      <Html html={cellPct(s.completion, GOAL.done)} />
                      <div className="muted" style={{ fontSize: 12 }}>
                        {s.done}/{s.done + s.failed}
                      </div>
                    </td>
                    <td className="num">
                      <Html html={cellPct(s.ontime, GOAL.ontime)} />
                      <div className="muted" style={{ fontSize: 12 }}>{s.dlN ? `${s.dlN - s.lateN}/${s.dlN} đơn` : ''}</div>
                    </td>
                    <td className="num">
                      <Html html={cellPct(s.avail, GOAL.avail)} />
                    </td>
                    <td className="num">
                      {sim.fnum(s.dist)} m<div className="muted" style={{ fontSize: 12 }}>{s.trips} chuyến</div>
                    </td>
                    <td className="num">
                      {s.incs} {s.incsOpen ? <Chip tone="crit" plain>{s.incsOpen} mở</Chip> : null}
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
          <b>Cách tính.</b> Điểm = 40% hoàn thành + 25% giao đúng hạn + 35% độ sẵn sàng (phần chưa có dữ liệu thì bỏ ra và tính lại trọng số). Hoàn thành = xong / (xong + thất
          bại). Giao đúng hạn = đơn xong trước hạn chót / đơn có hạn. Sẵn sàng = 1 − (thời gian lỗi, mất kết nối, bảo trì) / thời gian quan sát; thời gian tạm ngưng không tính.
          Mốc điểm: từ 90 là Tốt, 75 là Ổn định, 60 là Cần theo dõi.{S.retired.length ? ` Không gồm ${S.retired.length} robot đã xoá.` : ''}
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (RobotPerformanceLive.jsx)
export function RobotPerformancePage() {
  return USE_MOCK ? <RobotPerformanceSim /> : <RobotPerformanceLive />
}

import { useSim } from '../../../sim/useSim'
import { GoalKpi, Head, Html } from '../../../sim/SimUi'
import { Chip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { OperationsReportLive } from './OperationsReportLive'

// Biểu đồ (cột, đường, thanh ngang), chú giải và ô số nhỏ do bộ vẽ của lõi mô phỏng dựng: sim.colChart, sim.hBars, sim.mini…
// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function OperationsReportSim() {
  const sim = useSim('sc21', 4000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, GOAL, pctS, fnum, mini, durF, LATE_CAUSE, LC_ORDER } = sim
    const n = S.rng || 7
    const days = sim.rangeDays(n)
    const A = sim.repAgg(days)
    const sampleN = days.filter((d) => d.sample).length
    const cats = days.map((d, i) => ({ l: n > 14 ? d.label.slice(0, 2) : d.label, full: `${d.dow} ${d.label}${d.sample ? ' · dữ liệu mẫu' : ' · hôm nay'}`, now: i === days.length - 1 }))
    const sv = (d) => (d.sim ? 1 - d.ai / d.sim : null)
    const distSeries = [
      { name: 'Kế hoạch AI', color: 'var(--accent)', area: true },
      { name: 'Theo thứ tự nhập', color: 'var(--gray-mark)' },
    ]
    const aria = 'Quãng đường mỗi ngày: AI và theo thứ tự nhập'
    const distChart =
      n <= 14
        ? sim.colChart({ cats: cats.map((c, i) => ({ ...c, v: [days[i].ai, days[i].sim], f: `Tiết kiệm ${pctS(sv(days[i]))}` })), series: distSeries, aria })
        : sim.lineChart({ cats: cats.map((c, i) => ({ ...c, f: `Tiết kiệm ${pctS(sv(days[i]))}` })), series: distSeries.map((se, j) => ({ ...se, vals: days.map((d) => (j ? d.sim : d.ai)) })), aria })

    const causes = LC_ORDER.map((k) => ({ k, n: A.cause[k] })).sort((a, b) => b.n - a.n)
    const topC = causes[0].n ? causes[0] : null
    const depts = Object.entries(A.dept)
      .filter(([, x]) => x.late > 0)
      .map(([c, x]) => ({ c, n: x.n, late: x.late, rate: x.n ? x.late / x.n : null, top: LC_ORDER.map((k) => [k, x.cause[k] || 0]).sort((a, b) => b[1] - a[1])[0][0] }))
      .sort((a, b) => b.late - a.late || (b.rate || 0) - (a.rate || 0))
      .slice(0, 6)
    const topD = depts[0]

    const I = A.inc
    const ops = Object.entries(I.byOp).sort((a, b) => b[1].n - a[1].n)
    const types = Object.entries(I.byType)
      .map(([k, v]) => ({ k, n: v.n, avg: v.sum / v.n }))
      .sort((a, b) => b.avg - a.avg)

    return (
      <>
        <Head screen="opsReport" sub="Hiệu quả điều phối, nguyên nhân giao trễ và thời gian xử lý sự cố. Hôm nay lấy từ số liệu thật của mô phỏng; các ngày trước là dữ liệu mẫu.">
          <button type="button" className="btn" data-act="tpl2">
            Xuất báo cáo (.csv)
          </button>
        </Head>
        <div className="fbar">
          <span className="lbl">Khoảng thời gian</span>
          <div className="seg-tabs" role="group" aria-label="Khoảng thời gian">
            {[7, 14, 30].map((v) => (
              <button key={v} type="button" className={n === v ? 'on' : ''} data-act="rng" data-v={v}>
                {v} ngày
              </button>
            ))}
          </div>
          {sampleN > 0 && <span className="muted" style={{ fontSize: 12.5 }}>{sampleN} ngày trước hôm nay là dữ liệu mẫu</span>}
        </div>
        <div className="kpis">
          <Kpi label="Tổng nhiệm vụ" value={fnum(A.tasks)} sub={`${fnum(A.deliv)} giao hàng · TB ${fnum(A.tasks / n, 1)}/ngày`} />
          <GoalKpi sim={sim} label="Hoàn thành" value={pctS(A.completion)} sub={`mục tiêu ${pctS(GOAL.done)}`} ratio={A.completion} goal={GOAL.done} />
          <GoalKpi sim={sim} label="Giao đúng hạn" value={pctS(A.ontime)} sub={`mục tiêu ${pctS(GOAL.ontime)}`} ratio={A.ontime} goal={GOAL.ontime} />
          <Kpi label="Thời gian giao TB" value={sim.minS(A.avgMin == null ? null : A.avgMin * 60)} sub="từ lúc nhập tới lúc giao" />
        </div>

        <section className="card sec">
          <Html html={sim.secH(1, 'Điều phối', 'AI so với xếp theo thứ tự nhập, mức phải dùng thuật toán dự phòng và phải chỉnh tay.')} />
          <div className="rd-grid">
            <Html
              html={
                mini('Quãng đường tiết kiệm', pctS(A.save), `${fnum(A.sim - A.ai)} m so với thứ tự nhập`) +
                mini('Lô dùng thuật toán dự phòng', pctS(A.fbRate), `${A.fb}/${A.bat} lô`) +
                mini('Lô phải chỉnh tay', pctS(A.adjRate), `${A.adjB}/${A.bat} lô`) +
                mini('Số lần chỉnh tay', fnum(A.adj), `TB ${fnum(A.adj / Math.max(1, A.bat), 1)} lần mỗi lô`)
              }
            />
          </div>
          <Html html={sim.chLegend(distSeries.map((se, j) => ({ name: se.name, color: se.color, val: fnum(j ? A.sim : A.ai) + ' m' })))} />
          <div className="ch-plot">
            <Html html={distChart} />
          </div>
          <div className="tbl-wrap scroll-y">
            <table>
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Nhiệm vụ</th>
                  <th>Lô</th>
                  <th>Dự phòng</th>
                  <th>Chỉnh tay</th>
                  <th>Quãng đường AI</th>
                  <th>Tiết kiệm</th>
                </tr>
              </thead>
              <tbody>
                {days
                  .slice()
                  .reverse()
                  .map((d) => (
                    <tr key={d.label}>
                      <td className="nw">
                        {d.dow} {d.label} {!d.sample && <Chip tone="accent" plain>hôm nay</Chip>}
                      </td>
                      <td className="num">{d.tasks}</td>
                      <td className="num">{d.bat}</td>
                      <td className="num">{d.fb ? <b style={{ color: 'var(--warn)' }}>{d.fb}</b> : 0}</td>
                      <td className="num">{d.adj}</td>
                      <td className="num">{d.ai} m</td>
                      <td className="num">
                        <b>{pctS(sv(d))}</b>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
          <p className="ch-foot">
            Gộp theo ngày. Dự phòng: lô lập bằng thuật toán dự phòng khi AI dispatcher không phản hồi. Chỉnh tay: số lần Operator đổi ưu tiên hoặc chuyển đơn giữa các robot trước
            khi phát lệnh.
          </p>
        </section>

        <section className="card sec">
          <Html html={sim.secH(2, 'Giao trễ: vì đâu, ở khoa nào', 'Chỉ tính đơn giao có hạn chót đã xong. Mỗi đơn trễ được gán một nguyên nhân chính.')} />
          <div className="rd-grid">
            <Html
              html={
                mini('Đơn giao trễ', A.late, A.dl ? `${pctS(A.late / A.dl)} trong ${fnum(A.dl)} đơn có hạn` : 'chưa có đơn có hạn') +
                mini('Nguyên nhân chính', topC ? LATE_CAUSE[topC.k] : '—', topC ? `${topC.n} đơn · ${pctS(topC.n / A.late)} số đơn trễ` : 'không có đơn trễ') +
                mini('Khoa trễ nhiều nhất', topD ? sim.esc(sim.deptLabel(topD.c)) : '—', topD ? `${topD.late} đơn trễ${topD.rate == null ? '' : ` · ${pctS(topD.rate)} đơn của khoa`}` : 'không có đơn trễ')
              }
            />
          </div>
          {A.late ? (
            <div className="grid g2">
              <div>
                <h3 className="sub-h">Nguyên nhân</h3>
                <Html
                  html={sim.hBars({
                    rows: causes.map((x) => ({ l: LATE_CAUSE[x.k], sub: sim.LATE_HINT[x.k], tf: '', segs: [{ v: x.n, name: 'Số đơn trễ', color: 'var(--accent)' }], val: String(x.n) })),
                    max: Math.max(1, ...causes.map((x) => x.n)),
                  })}
                />
              </div>
              <div>
                <h3 className="sub-h">Khoa nhận có đơn trễ</h3>
                <div className="tbl-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Khoa</th>
                        <th>Đã giao</th>
                        <th>Trễ</th>
                        <th>Tỉ lệ</th>
                        <th>Nguyên nhân chính</th>
                      </tr>
                    </thead>
                    <tbody>
                      {depts.map((d) => (
                        <tr key={d.c}>
                          <td>{sim.deptLabel(d.c)}</td>
                          <td className="num">{d.n}</td>
                          <td className="num">
                            <b>{d.late}</b>
                          </td>
                          <td className="num">{pctS(d.rate)}</td>
                          <td>{LATE_CAUSE[d.top]}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          ) : (
            <div className="empty">Không có đơn giao trễ trong khoảng này.</div>
          )}
          <p className="ch-foot">
            Gộp theo khoa nhận và theo nguyên nhân. Nguyên nhân suy ra từ dữ liệu đơn: nằm trong sự cố, từng phải chờ robot rảnh, thời gian chờ phát lệnh dài hơn thời gian giao,
            hoặc chuyến chạy lâu. Đơn trễ xem chi tiết ở Hàng chờ và Lịch sử nhiệm vụ.
          </p>
        </section>

        <section className="card sec">
          <Html html={sim.secH(3, 'Xử lý sự cố', 'Mất bao lâu từ lúc hệ thống phát hiện đến lúc Operator xử lý, và ai xử lý.')} />
          <div className="rd-grid">
            <Html
              html={
                mini('Sự cố', fnum(A.incN), `${A.incOpen} đang mở · ${I.op} do Operator xử lý`) +
                mini('Thời gian xử lý TB', I.avgOp == null ? '—' : durF(I.avgOp), I.maxOp == null ? 'chưa có sự cố đã xử lý' : `lâu nhất ${durF(I.maxOp)}`) +
                mini('Hệ thống tự đóng', I.auto, 'robot kết nối lại, không cần Operator')
              }
            />
          </div>
          {I.op ? (
            <div className="grid g2">
              <div>
                <h3 className="sub-h">Theo Operator</h3>
                <div className="tbl-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th>Operator</th>
                        <th>Đã xử lý</th>
                        <th>Thời gian TB</th>
                        <th>Lâu nhất</th>
                      </tr>
                    </thead>
                    <tbody>
                      {ops.map(([name, o]) => (
                        <tr key={name}>
                          <td>{name}</td>
                          <td className="num">{o.n}</td>
                          <td className="num">{durF(o.sum / o.n)}</td>
                          <td className="num">{durF(o.max)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
              <div>
                <h3 className="sub-h">Thời gian xử lý TB theo loại sự cố</h3>
                <Html
                  html={sim.hBars({
                    rows: types.map((x) => ({ l: sim.INC[x.k] || x.k, sub: `${x.n} sự cố`, tf: '', segs: [{ v: x.avg, name: 'Thời gian xử lý TB', color: 'var(--accent)', fmt: durF(x.avg) }], val: durF(x.avg) })),
                    max: Math.max(1, ...types.map((x) => x.avg)),
                  })}
                />
              </div>
            </div>
          ) : (
            <div className="empty">Chưa có sự cố nào do Operator xử lý trong khoảng này.</div>
          )}
          <p className="ch-foot">
            Gộp theo Operator và theo loại sự cố. Thời gian xử lý = lúc Operator xác nhận trừ lúc hệ thống phát hiện. Sự cố hệ thống tự đóng không tính cho Operator nào.
          </p>
        </section>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (OperationsReportLive.jsx)
export function OperationsReportPage() {
  return USE_MOCK ? <OperationsReportSim /> : <OperationsReportLive />
}

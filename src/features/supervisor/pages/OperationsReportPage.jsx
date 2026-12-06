import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Chip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { GoalKpi, Mini, SecHead } from '../../../components/ui/Report'
import { GOAL } from '../../../constants/goals'
import { Resource } from '../../../components/ui/States'
import { ChartLegend, ColumnChart, HBars, LineChart } from '../../../components/charts/Charts'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { usePolling } from '../../../hooks/usePolling'
import { USE_MOCK } from '../../../services/api/apiClient'
import { durF, fnum, minS, pctS } from '../../../utils/format'

const DIST_SERIES = [
  { name: 'Kế hoạch AI', color: 'var(--accent)', area: true },
  { name: 'Theo thứ tự nhập', color: 'var(--gray-mark)' },
]
const DIST_ARIA = 'Quãng đường mỗi ngày: AI và theo thứ tự nhập'

// pgReport() của engine. Ở mock các ngày trước hôm nay là dữ liệu mẫu (sampleDays), backend thật chỉ có số liệu thật.
export function OperationsReportPage() {
  const [n, setN] = useState(7)
  const state = useResource('supervisor.report', { days: n })
  usePolling(state.reload, 4000)
  const run = useCommand()
  const exportAs = (format) => run('reports.export', { days: n, format }).catch(() => {})

  return (
    <>
      <PageHeader
        screen="opsReport"
        actions={
          <>
            <button type="button" className="btn" onClick={() => exportAs('csv')}>
              Xuất báo cáo (.csv)
            </button>
            <button type="button" className="btn" onClick={() => exportAs('xlsx')}>
              Xuất báo cáo (.xlsx)
            </button>
          </>
        }
      >
        {USE_MOCK
          ? 'Hiệu quả điều phối, nguyên nhân giao trễ và thời gian xử lý sự cố. Hôm nay lấy từ số liệu thật của mô phỏng; các ngày trước là dữ liệu mẫu.'
          : 'Hiệu quả điều phối, nguyên nhân giao trễ và thời gian xử lý sự cố.'}
      </PageHeader>
      <div className="fbar">
        <span className="lbl">Khoảng thời gian</span>
        <div className="seg-tabs" role="group" aria-label="Khoảng thời gian">
          {[7, 14, 30].map((v) => (
            <button key={v} type="button" className={n === v ? 'on' : ''} onClick={() => setN(v)}>
              {v} ngày
            </button>
          ))}
        </div>
        {state.data?.sampleDays > 0 && <span className="muted" style={{ fontSize: 12.5 }}>{state.data.sampleDays} ngày trước hôm nay là dữ liệu mẫu</span>}
      </div>
      <Resource state={state}>{(r) => <Report r={r} />}</Resource>
    </>
  )
}

function Report({ r }) {
  const days = r.days
  const n = days.length
  const A = r.totals
  const I = r.incidents
  const cats = days.map((d, i) => ({
    l: n > 14 ? d.label.slice(0, 2) : d.label,
    full: `${d.dow} ${d.label}${d.sample ? ' · dữ liệu mẫu' : d.today ? ' · hôm nay' : ''}`,
    now: i === days.length - 1,
    f: `Tiết kiệm ${pctS(d.save)}`,
  }))
  const topC = r.causes[0].count ? r.causes[0] : null
  const topD = r.departments[0]

  return (
    <>
      <div className="kpis">
        <Kpi label="Tổng nhiệm vụ" value={fnum(A.tasks)} sub={`${fnum(A.deliv)} giao hàng · TB ${fnum(A.tasks / n, 1)}/ngày`} />
        <GoalKpi label="Hoàn thành" value={pctS(A.completion)} sub={`mục tiêu ${pctS(GOAL.done)}`} ratio={A.completion} goal={GOAL.done} />
        <GoalKpi label="Giao đúng hạn" value={pctS(A.ontime)} sub={`mục tiêu ${pctS(GOAL.ontime)}`} ratio={A.ontime} goal={GOAL.ontime} />
        <Kpi label="Thời gian giao TB" value={minS(A.avgMin == null ? null : A.avgMin * 60)} sub="từ lúc nhập tới lúc giao" />
      </div>

      <section className="card sec">
        <SecHead n={1} title="Điều phối" sub="AI so với xếp theo thứ tự nhập, mức phải dùng thuật toán dự phòng và phải chỉnh tay." />
        <div className="rd-grid">
          <Mini l="Quãng đường tiết kiệm" v={pctS(A.save)} sub={`${fnum(A.sim - A.ai)} m so với thứ tự nhập`} />
          <Mini l="Lô dùng thuật toán dự phòng" v={pctS(A.fbRate)} sub={`${A.fb}/${A.bat} lô`} />
          <Mini l="Lô phải chỉnh tay" v={pctS(A.adjRate)} sub={`${A.adjB}/${A.bat} lô`} />
          <Mini l="Số lần chỉnh tay" v={fnum(A.adj)} sub={`TB ${fnum(A.adj / Math.max(1, A.bat), 1)} lần mỗi lô`} />
        </div>
        <ChartLegend items={DIST_SERIES.map((se, j) => ({ name: se.name, color: se.color, val: fnum(j ? A.sim : A.ai) + ' m' }))} />
        <div className="ch-plot">
          {n <= 14 ? (
            <ColumnChart cats={cats.map((c, i) => ({ ...c, v: [days[i].ai, days[i].sim] }))} series={DIST_SERIES} aria={DIST_ARIA} />
          ) : (
            <LineChart cats={cats} series={DIST_SERIES.map((se, j) => ({ ...se, vals: days.map((d) => (j ? d.sim : d.ai)) }))} aria={DIST_ARIA} />
          )}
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
                  <tr key={d.date}>
                    <td className="nw">
                      {d.dow} {d.label}{' '}
                      {d.today && (
                        <Chip tone="accent" plain>
                          hôm nay
                        </Chip>
                      )}
                    </td>
                    <td className="num">{d.tasks}</td>
                    <td className="num">{d.bat}</td>
                    <td className="num">{d.fb ? <b style={{ color: 'var(--warn)' }}>{d.fb}</b> : 0}</td>
                    <td className="num">{d.adj}</td>
                    <td className="num">{d.ai} m</td>
                    <td className="num">
                      <b>{pctS(d.save)}</b>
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
        <SecHead n={2} title="Giao trễ: vì đâu, ở khoa nào" sub="Chỉ tính đơn giao có hạn chót đã xong. Mỗi đơn trễ được gán một nguyên nhân chính." />
        <div className="rd-grid">
          <Mini l="Đơn giao trễ" v={A.late} sub={A.dl ? `${pctS(A.late / A.dl)} trong ${fnum(A.dl)} đơn có hạn` : 'chưa có đơn có hạn'} />
          <Mini l="Nguyên nhân chính" v={topC ? topC.label : '—'} sub={topC ? `${topC.count} đơn · ${pctS(topC.count / A.late)} số đơn trễ` : 'không có đơn trễ'} />
          <Mini
            l="Khoa trễ nhiều nhất"
            v={topD ? topD.label : '—'}
            sub={topD ? `${topD.late} đơn trễ${topD.rate == null ? '' : ` · ${pctS(topD.rate)} đơn của khoa`}` : 'không có đơn trễ'}
          />
        </div>
        {A.late ? (
          <div className="grid g2">
            <div>
              <h3 className="sub-h">Nguyên nhân</h3>
              <HBars
                rows={r.causes.map((x) => ({ l: x.label, sub: x.hint, tf: '', segs: [{ v: x.count, name: 'Số đơn trễ', color: 'var(--accent)' }], val: String(x.count) }))}
                max={Math.max(1, ...r.causes.map((x) => x.count))}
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
                    {r.departments.map((d) => (
                      <tr key={d.code}>
                        <td>{d.label}</td>
                        <td className="num">{d.n}</td>
                        <td className="num">
                          <b>{d.late}</b>
                        </td>
                        <td className="num">{pctS(d.rate)}</td>
                        <td>{d.causeLabel}</td>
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
        <SecHead n={3} title="Xử lý sự cố" sub="Mất bao lâu từ lúc hệ thống phát hiện đến lúc Operator xử lý, và ai xử lý." />
        <div className="rd-grid">
          <Mini l="Sự cố" v={fnum(A.incN)} sub={`${A.incOpen} đang mở · ${I.op} do Operator xử lý`} />
          <Mini l="Thời gian xử lý TB" v={I.avgOp == null ? '—' : durF(I.avgOp)} sub={I.maxOp == null ? 'chưa có sự cố đã xử lý' : `lâu nhất ${durF(I.maxOp)}`} />
          <Mini l="Hệ thống tự đóng" v={I.auto} sub="robot kết nối lại, không cần Operator" />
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
                    {I.byOperator.map((o) => (
                      <tr key={o.name}>
                        <td>{o.name}</td>
                        <td className="num">{o.n}</td>
                        <td className="num">{durF(o.avg)}</td>
                        <td className="num">{durF(o.max)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
            <div>
              <h3 className="sub-h">Thời gian xử lý TB theo loại sự cố</h3>
              <HBars
                rows={I.byType.map((x) => ({ l: x.label, sub: `${x.n} sự cố`, tf: '', segs: [{ v: x.avg, name: 'Thời gian xử lý TB', color: 'var(--accent)', fmt: durF(x.avg) }], val: durF(x.avg) }))}
                max={Math.max(1, ...I.byType.map((x) => x.avg))}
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
}

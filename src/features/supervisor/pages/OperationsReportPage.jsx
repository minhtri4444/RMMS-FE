import { useState } from 'react'
import { Building2, CalendarRange, CheckCircle2, Clock, Download, Layers, Timer } from 'lucide-react'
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
import { durF, durS, finishGap, fnum, minS, pctS } from '../../../utils/format'

const TIME_SERIES = [
  { name: 'Kế hoạch đã phát', color: 'var(--accent)', area: true },
  { name: 'Nếu xếp tuần tự', color: 'var(--gray-mark)' },
]
const TIME_ARIA = 'Tổng số phút để chạy xong các lô mỗi ngày: kế hoạch đã phát và nếu xếp tuần tự'
const minutes = (seconds) => Math.round(seconds / 60)

export function OperationsReportPage() {
  const [n, setN] = useState(7)
  const floors = useResource('floors').data?.items || []
  const [picked, setPicked] = useState('all')
  const floor = picked !== 'all' && floors.length && !floors.some((f) => f.code === picked) ? 'all' : picked
  const state = useResource('supervisor.report', { days: n, floor })
  usePolling(state.reload, 4000)
  const run = useCommand()
  const exportAs = (format) => run('reports.export', { days: n, floor, format }).catch(() => {})

  return (
    <>
      <PageHeader
        screen="opsReport"
        actions={
          <>
            <button type="button" className="btn" onClick={() => exportAs('csv')}>
              <Download size={14} />
              CSV
            </button>
            <button type="button" className="btn pri" onClick={() => exportAs('xlsx')}>
              <Download size={14} />
              Excel (.xlsx)
            </button>
          </>
        }
      >
        {USE_MOCK
          ? 'Hiệu quả điều phối, nguyên nhân giao trễ và thời gian xử lý sự cố (hôm nay là dữ liệu mô phỏng thật, ngày trước là dữ liệu mẫu).'
          : 'Thống kê hiệu quả điều phối AI, nguyên nhân giao trễ và tốc độ xử lý sự cố.'}
      </PageHeader>
      <div className="sup-toolbar">
        <span className="sup-tb-lbl">
          <CalendarRange size={15} aria-hidden="true" />
          Khoảng thời gian
        </span>
        <div className="seg-tabs" role="group" aria-label="Khoảng thời gian">
          {[1, 7, 14, 30].map((v) => (
            <button key={v} type="button" className={n === v ? 'on' : ''} onClick={() => setN(v)}>
              {v === 1 ? 'Hôm nay' : `${v} ngày`}
            </button>
          ))}
        </div>
        {/* dữ liệu mẫu của mock không chia theo tầng */}
        {!USE_MOCK && (
          <>
            <span className="sup-tb-lbl">
              <Building2 size={15} aria-hidden="true" />
              Tầng
            </span>
            <div className="seg-tabs" role="group" aria-label="Tầng">
              {[['all', 'Tất cả'], ...floors.map((f) => [f.code, f.code])].map(([k, v]) => (
                <button key={k} type="button" className={floor === k ? 'on' : ''} onClick={() => setPicked(k)}>
                  {v}
                </button>
              ))}
            </div>
          </>
        )}
        {state.data?.sampleDays > 0 && (
          <span className="chip plain" style={{ marginLeft: 'auto' }}>
            {state.data.sampleDays} ngày trước là dữ liệu mẫu
          </span>
        )}
      </div>
      <Resource state={state}>{(r) => <Report r={r} />}</Resource>
    </>
  )
}

function Report({ r }) {
  const days = r.days
  const n = days.length
  const A = r.totals
  const P = A.plans
  const I = r.incidents
  const cats = days.map((d, i) => ({
    l: n > 14 ? d.label.slice(0, 2) : d.label,
    full: `${d.dow} ${d.label}${d.sample ? ' · mẫu' : d.today ? ' · hôm nay' : ''}`,
    now: i === days.length - 1,
    f: finishGap(d.plans)?.text,
  }))
  const topC = r.causes[0].count ? r.causes[0] : null
  const topD = r.departments[0]

  return (
    <>
      <div className="kpis">
        <Kpi icon={Layers} tone="accent" label="Tổng nhiệm vụ" value={fnum(A.tasks)} sub={`${fnum(A.deliv)} giao hàng${n > 1 ? ` · TB ${fnum(A.tasks / n, 1)}/ngày` : ''}`} />
        <GoalKpi icon={CheckCircle2} label="Hoàn thành" value={pctS(A.completion)} sub={`mục tiêu ${pctS(GOAL.done)}`} ratio={A.completion} goal={GOAL.done} />
        <GoalKpi icon={Clock} label="Giao đúng hạn" value={pctS(A.ontime)} sub={`mục tiêu ${pctS(GOAL.ontime)}`} ratio={A.ontime} goal={GOAL.ontime} />
        <Kpi icon={Timer} tone="accent" label="Thời gian giao TB" value={minS(A.avgMin == null ? null : A.avgMin * 60)} sub="từ lúc tạo đến khi giao" />
      </div>

      <section className="card sec">
        <SecHead n={1} title="Hiệu quả điều phối" sub="So thời gian chạy xong các lô với cách xếp tuần tự: cùng số đơn, lấy theo thứ tự tạo, đầy robot này mới tới robot kế." />
        <div className="rd-grid">
          <Mini
            l={P.saving < 0 ? 'Xong muộn hơn xếp tuần tự' : 'Xong sớm hơn xếp tuần tự'}
            v={P.saving == null ? '—' : pctS(Math.abs(P.saving))}
            sub={finishGap(P)?.text}
            tone={P.saving > 0 ? 'ok' : undefined}
          />
          <Mini l="Phút trễ dự kiến" v={fnum(P.late)} sub={`xếp tuần tự ${fnum(P.baseLate)}, nhân mức ưu tiên`} tone={P.late < P.baseLate ? 'ok' : undefined} />
          <Mini l="Dùng dự phòng" v={pctS(A.fbRate)} sub={`${A.fb}/${A.bat} lô`} tone={A.fb > 0 ? 'warn' : undefined} />
          <Mini l="Lô chỉnh tay" v={pctS(A.adjRate)} sub={`${A.adjB}/${A.bat} lô`} />
          <Mini l="Lượt chỉnh tay" v={fnum(A.adj)} sub={`TB ${fnum(A.adj / Math.max(1, A.bat), 1)}/lô`} />
        </div>
        <ChartLegend items={TIME_SERIES.map((se, j) => ({ name: se.name, color: se.color, val: durS(j ? P.baseDuration : P.duration) }))} />
        <div className="ch-plot">
          {n <= 14 ? (
            <ColumnChart
              cats={cats.map((c, i) => ({ ...c, v: [minutes(days[i].plans.duration), minutes(days[i].plans.baseDuration)] }))}
              series={TIME_SERIES}
              aria={TIME_ARIA}
            />
          ) : (
            <LineChart
              cats={cats}
              series={TIME_SERIES.map((se, j) => ({ ...se, vals: days.map((d) => minutes(j ? d.plans.baseDuration : d.plans.duration)) }))}
              aria={TIME_ARIA}
            />
          )}
        </div>
        <p className="ch-foot">
          Đơn vị: phút. Quãng đường của các lô {fnum(P.distance)} m, xếp tuần tự {fnum(P.baseDistance)} m; nhiều robot chạy song song thì tổng mét có thể dài hơn mà vẫn xong
          sớm hơn.
        </p>
        <div className="tbl-wrap scroll-y">
          <table>
            <thead>
              <tr>
                <th>Ngày</th>
                <th>Nhiệm vụ</th>
                <th>Lô</th>
                <th>Dự phòng</th>
                <th>Chỉnh tay</th>
                <th>Thời gian chạy</th>
                <th>So với xếp tuần tự</th>
              </tr>
            </thead>
            <tbody>
              {days
                .slice()
                .reverse()
                .map((d) => (
                  <tr key={d.date} className={d.today ? 'row-today' : undefined}>
                    <td className="nw">
                      {d.dow} {d.label}{' '}
                      {d.today && <Chip tone="accent" plain>hôm nay</Chip>}
                    </td>
                    <td className="num">{d.tasks}</td>
                    <td className="num">{d.bat}</td>
                    <td className="num">{d.fb ? <b style={{ color: 'var(--warn)' }}>{d.fb}</b> : 0}</td>
                    <td className="num">{d.adj}</td>
                    <td className="num">{d.bat ? durS(d.plans.duration) : '—'}</td>
                    <td className="num">
                      {d.bat ? <b style={d.plans.saving > 0 ? { color: 'var(--ok)' } : undefined}>{finishGap(d.plans).text}</b> : '—'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </section>

      <section className="card sec">
        <SecHead n={2} title="Phân tích giao trễ" sub="Theo nguyên nhân chính và khoa nhận." />
        <div className="rd-grid">
          <Mini l="Đơn giao trễ" v={A.late} sub={A.dl ? `${pctS(A.late / A.dl)} / ${fnum(A.dl)} đơn có hạn` : 'chưa có đơn có hạn'} tone={A.late > 0 ? 'warn' : 'ok'} />
          <Mini l="Nguyên nhân chính" v={topC ? topC.label : '—'} sub={topC ? `${topC.count} đơn (${pctS(topC.count / A.late)})` : 'không có'} />
          <Mini l="Khoa trễ nhiều nhất" v={topD ? topD.label : '—'} sub={topD ? `${topD.late} đơn${topD.rate == null ? '' : ` · ${pctS(topD.rate)}`}` : 'không có'} />
        </div>
        {A.late ? (
          <div className="grid g2">
            <div>
              <h3 className="sub-h">Theo nguyên nhân</h3>
              <HBars
                rows={r.causes.map((x) => ({ l: x.label, sub: x.hint, tf: '', segs: [{ v: x.count, name: 'Số đơn trễ', color: 'var(--accent)' }], val: String(x.count) }))}
                max={Math.max(1, ...r.causes.map((x) => x.count))}
              />
            </div>
            <div>
              <h3 className="sub-h">Theo khoa nhận</h3>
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
                        <td className="num"><b>{d.late}</b></td>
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
      </section>

      <section className="card sec">
        <SecHead n={3} title="Xử lý sự cố" sub="Tốc độ phản hồi theo Operator và loại sự cố." />
        <div className="rd-grid">
          <Mini l="Tổng sự cố" v={fnum(A.incN)} sub={`${A.incOpen} mở · ${I.op} Operator xử lý`} tone={A.incOpen > 0 ? 'crit' : undefined} />
          <Mini l="Thời gian xử lý TB" v={I.avgOp == null ? '—' : durF(I.avgOp)} sub={I.maxOp == null ? 'chưa có dữ liệu' : `lâu nhất ${durF(I.maxOp)}`} />
          <Mini l="Tự đóng" v={I.auto} sub="robot kết nối lại" tone={I.auto > 0 ? 'ok' : undefined} />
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
                      <th>TB</th>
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
              <h3 className="sub-h">TB theo loại sự cố</h3>
              <HBars
                rows={I.byType.map((x) => ({ l: x.label, sub: `${x.n} sự cố`, tf: '', segs: [{ v: x.avg, name: 'TB', color: 'var(--accent)', fmt: durF(x.avg) }], val: durF(x.avg) }))}
                max={Math.max(1, ...I.byType.map((x) => x.avg))}
              />
            </div>
          </div>
        ) : (
          <div className="empty">Chưa có sự cố do Operator xử lý trong khoảng này.</div>
        )}
      </section>
    </>
  )
}

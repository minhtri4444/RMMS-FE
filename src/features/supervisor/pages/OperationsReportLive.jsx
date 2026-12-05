import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { reportService } from '../reportService'
import { saveBlob } from '../../../utils/download'
import { formatDuration, formatPct, isoDay } from '../../../utils/format'
import { notify } from '../../../utils/notify'

const RANGES = [7, 14, 30]
const REASONS = { NO_RECIPIENT: 'Khoa không nhận hàng', LOCATION_CLOSED: 'Khoa đóng cửa', OTHER: 'Lý do khác' }

const add = (a, b) => Object.fromEntries(Object.keys(a).map((k) => [k, a[k] + b[k]]))

export function OperationsReportLive() {
  const [days, setDays] = useState(7)
  const range = { from: isoDay(-(days - 1)), to: isoDay() }
  const report = useResource('reports.operations', range)
  const missionTypes = useResource('missionTypes')
  const typeName = (code) => missionTypes.data?.items.find((m) => m.code === code)?.name || code

  const exportCsv = () =>
    reportService
      .exportOperations(range.from, range.to)
      .then((blob) => saveBlob(blob, `bao-cao-van-hanh-${range.from}-${range.to}.csv`))
      .catch((e) => notify(e.message, 'crit'))

  return (
    <>
      <PageHeader
        screen="opsReport"
        actions={
          <button type="button" className="btn" onClick={exportCsv}>
            Xuất báo cáo (.csv)
          </button>
        }
      >
        Nhiệm vụ theo loại và kết quả, tỉ lệ đúng hạn, thời gian giao trung bình, lý do giao không thành công. Số liệu lấy từ backend.
      </PageHeader>
      <div className="fbar">
        <span className="lbl">Khoảng thời gian</span>
        <div className="seg-tabs" role="group">
          {RANGES.map((v) => (
            <button key={v} type="button" className={days === v ? 'on' : ''} onClick={() => setDays(v)}>
              {v} ngày
            </button>
          ))}
        </div>
        <span className="muted" style={{ fontSize: 12.5 }}>
          {range.from} → {range.to}
        </span>
      </div>
      <Resource state={report}>
        {(r) => {
          const b = r.buckets
          const zero = { completed: 0, completedByHuman: 0, deliveryFailed: 0, cancelled: 0, pending: 0, assigned: 0, inProgress: 0, rescheduled: 0 }
          const out = b.reduce((a, x) => add(a, x.outcomes), zero)
          const total = Object.values(out).reduce((a, n) => a + n, 0)
          const done = out.completed + out.completedByHuman
          const eligible = b.reduce((a, x) => a + x.onTime.eligible, 0)
          const onTime = b.reduce((a, x) => a + x.onTime.onTime, 0)
          // trung bình có trọng số theo số đơn xong của từng ngày
          const timed = b.filter((x) => x.averageDeliverySeconds != null)
          const doneOf = (x) => x.outcomes.completed + x.outcomes.completedByHuman || 1
          const weight = timed.reduce((a, x) => a + doneOf(x), 0)
          const avg = timed.length ? timed.reduce((a, x) => a + x.averageDeliverySeconds * doneOf(x), 0) / weight : null
          const reasons = {}
          b.forEach((x) => x.failureReasons.forEach((f) => (reasons[f.reason] = (reasons[f.reason] || 0) + f.count)))
          const types = {}
          b.forEach((x) => x.missionTypes.forEach((t) => (types[t.code] = (types[t.code] || 0) + t.total)))
          return (
            <>
              <div className="kpis">
                <Kpi label="Tổng nhiệm vụ" value={total} sub={`${b.length} ngày có dữ liệu`} />
                <Kpi label="Hoàn thành" value={formatPct(done + out.deliveryFailed ? done / (done + out.deliveryFailed) : null)} sub={`${done} xong · ${out.completedByHuman} giao tay · ${out.deliveryFailed} không thành công`} />
                <Kpi label="Giao đúng hạn" value={formatPct(eligible ? onTime / eligible : null)} sub={eligible ? `${onTime}/${eligible} đơn có hạn` : 'chưa có đơn có hạn'} />
                <Kpi label="Thời gian giao TB" value={avg == null ? '—' : formatDuration(avg)} sub="từ lúc robot nhận tới lúc giao xong" />
              </div>
              <div className="card tbl-wrap">
                <h2>Theo ngày</h2>
                <table>
                  <thead>
                    <tr>
                      <th>Ngày</th>
                      <th>Nhiệm vụ</th>
                      <th>Hoàn thành</th>
                      <th>Không thành công</th>
                      <th>Đã huỷ</th>
                      <th>Đúng hạn</th>
                      <th>Giao TB</th>
                    </tr>
                  </thead>
                  <tbody>
                    {b.map((x) => {
                      const n = Object.values(x.outcomes).reduce((a, v) => a + v, 0)
                      return (
                        <tr key={x.startAt}>
                          <td className="nw">{x.startAt.slice(0, 10)}</td>
                          <td className="num">{n}</td>
                          <td className="num">{x.outcomes.completed + x.outcomes.completedByHuman}</td>
                          <td className="num">{x.outcomes.deliveryFailed}</td>
                          <td className="num">{x.outcomes.cancelled}</td>
                          <td className="num">{formatPct(x.onTime.rate)}</td>
                          <td className="num">{x.averageDeliverySeconds == null ? '—' : formatDuration(x.averageDeliverySeconds)}</td>
                        </tr>
                      )
                    })}
                    {!b.length && (
                      <tr>
                        <td colSpan="7" className="muted">Không có nhiệm vụ trong khoảng này.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
              <div className="grid g2">
                <div className="card tbl-wrap">
                  <h2>Theo loại nhiệm vụ</h2>
                  <table>
                    <tbody>
                      {Object.entries(types).map(([k, n]) => (
                        <tr key={k}>
                          <td>{typeName(k)}</td>
                          <td className="num">{n}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="card tbl-wrap">
                  <h2>Lý do giao không thành công</h2>
                  <table>
                    <tbody>
                      {Object.entries(reasons).map(([k, n]) => (
                        <tr key={k}>
                          <td>{REASONS[k] || k}</td>
                          <td className="num">{n}</td>
                        </tr>
                      ))}
                      {!Object.keys(reasons).length && (
                        <tr>
                          <td className="muted">Không có.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )
        }}
      </Resource>
    </>
  )
}

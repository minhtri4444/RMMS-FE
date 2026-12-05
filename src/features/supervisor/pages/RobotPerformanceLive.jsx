import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { RobotLink } from '../../../components/ui/RobotLink'
import { useResource } from '../../../hooks/useResource'
import { formatPct, isoDay } from '../../../utils/format'

const RANGES = [
  [0, 'Hôm nay'],
  [6, '7 ngày'],
  [29, '30 ngày'],
]

const rating = (score) =>
  score == null ? null : score >= 90 ? ['Tốt', 'ok'] : score >= 75 ? ['Ổn định', 'accent'] : score >= 60 ? ['Cần theo dõi', 'warn'] : ['Kém', 'crit']

function Rating({ score }) {
  const r = rating(score)
  return r ? <Chip tone={r[1]} plain>{r[0]}</Chip> : null
}

const sum = (list, key) => list.reduce((a, x) => a + x[key], 0)

export function RobotPerformanceLive() {
  const [days, setDays] = useState(0)
  const [floor, setFloor] = useState('')
  const floors = useResource('floors')
  const perf = useResource('reports.robots', { from: isoDay(-days), to: isoDay(), floor })

  return (
    <>
      <PageHeader screen="robotPerf">Mỗi robot một dòng: số chuyến, đơn xong / không thành công, giao đúng hạn, sự cố, lần sạc. Xếp điểm thấp lên đầu để thấy robot cần theo dõi.</PageHeader>
      <div className="fbar">
        <span className="lbl">Khoảng thời gian</span>
        <div className="seg-tabs" role="group">
          {RANGES.map(([v, l]) => (
            <button key={v} type="button" className={days === v ? 'on' : ''} onClick={() => setDays(v)}>
              {l}
            </button>
          ))}
        </div>
        <span className="lbl">Tầng</span>
        <div className="seg-tabs" role="group">
          {[['', 'Tất cả'], ...(floors.data?.items || []).map((f) => [f.code, f.code])].map(([k, v]) => (
            <button key={k} type="button" className={floor === k ? 'on' : ''} onClick={() => setFloor(k)}>
              {v}
            </button>
          ))}
        </div>
      </div>
      <Resource state={perf}>
        {(data) => {
          const list = [...data.items].sort((a, b) => (a.score ?? 101) - (b.score ?? 101) || a.robotCode.localeCompare(b.robotCode))
          const scored = list.filter((x) => x.score != null)
          const done = sum(list, 'done')
          const failed = sum(list, 'failed')
          const dl = sum(list, 'deadlineCount')
          const onTime = sum(list, 'onTimeCount')
          const avg = scored.length ? Math.round(sum(scored, 'score') / scored.length) : null
          return (
            <>
              <div className="kpis">
                <Kpi label="Điểm hiệu suất TB" value={avg ?? '—'} sub={<>{scored.length}/{list.length} robot có điểm</>} />
                <Kpi label="Hoàn thành" value={formatPct(done + failed ? done / (done + failed) : null)} sub={`${done} xong · ${failed} không thành công`} />
                <Kpi label="Giao đúng hạn" value={formatPct(dl ? onTime / dl : null)} sub={dl ? `${onTime}/${dl} đơn có hạn` : 'chưa có đơn có hạn'} />
                <Kpi label="Chuyến" value={sum(list, 'trips')} sub={`${sum(list, 'incidents')} sự cố · ${sum(list, 'chargingSessions')} lần sạc`} />
              </div>
              <section className="card tbl-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Robot</th>
                      <th>Điểm</th>
                      <th>Hoàn thành</th>
                      <th>Giao đúng hạn</th>
                      <th>Chuyến</th>
                      <th>Sự cố</th>
                      <th>Lần sạc</th>
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((x) => (
                      <tr key={x.robotCode}>
                        <td>
                          <RobotLink id={x.robotCode} />
                          <div className="muted" style={{ fontSize: 12 }}>
                            {x.type} · {x.floor}
                          </div>
                        </td>
                        <td className="num">
                          {x.score == null ? <span className="muted">—</span> : <b>{x.score}</b>}
                          <div>
                            <Rating score={x.score} />
                          </div>
                        </td>
                        <td className="num">
                          {formatPct(x.completion)}
                          <div className="muted" style={{ fontSize: 12 }}>
                            {x.done}/{x.done + x.failed}
                          </div>
                        </td>
                        <td className="num">
                          {formatPct(x.onTime)}
                          <div className="muted" style={{ fontSize: 12 }}>{x.deadlineCount ? `${x.onTimeCount}/${x.deadlineCount} đơn` : ''}</div>
                        </td>
                        <td className="num">{x.trips}</td>
                        <td className="num">
                          {x.incidents} {x.openIncidents ? <Chip tone="crit" plain>{x.openIncidents} mở</Chip> : null}
                        </td>
                        <td className="num">{x.chargingSessions}</td>
                      </tr>
                    ))}
                    {!list.length && (
                      <tr>
                        <td colSpan="7" className="muted">Không có robot ở tầng này.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>
            </>
          )
        }}
      </Resource>
    </>
  )
}

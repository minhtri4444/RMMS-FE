import { useSelector } from 'react-redux'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, RobotStateChips, RobotTag } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { selectRobots } from '../../live/liveSlice'

export function RobotsLive() {
  const robots = useSelector(selectRobots)
  const types = useResource('robotTypes')
  const run = useCommand()
  const count = (s) => robots.filter((r) => r.status === s).length
  const attention = count('MAINTENANCE') + count('ERROR')

  const remove = (r) => window.confirm(`Xoá robot ${r.id}? Chỉ được khi robot không có chuyến; lịch sử vẫn được giữ.`) && run('robots.remove', { id: r.id })

  return (
    <>
      <PageHeader screen="robots">Danh sách robot và các thao tác quản lý: tạm ngưng, kích hoạt lại, xoá. Robot mới gửi trạng thái đầu tiên thì chuyển sang Sẵn sàng.</PageHeader>
      <div className="kpis">
        <Kpi label="Tổng robot" value={robots.length} sub={`${types.data?.items.length ?? '…'} loại`} />
        <Kpi label="Đang làm việc" value={count('ON_TRIP')} sub={`${count('AVAILABLE')} sẵn sàng · ${count('CHARGING')} đang sạc`} />
        <Kpi label="Tạm ngưng" value={robots.filter((r) => r.suspended).length} />
        <Kpi label="Cần chú ý" value={attention} sub={attention ? `${count('ERROR')} lỗi · ${count('MAINTENANCE')} bảo trì` : 'không có'} color={count('ERROR') ? 'var(--crit)' : undefined} />
      </div>
      <div className="card tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Robot</th>
              <th>Tầng · trạm sạc</th>
              <th>Pin</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {robots.map((r) => (
              <tr key={r.id}>
                <td>
                  <b className="nw">{r.id}</b>
                  <div>
                    <RobotTag color={r.color} label={r.typeName} />
                  </div>
                </td>
                <td>
                  {r.floor}
                  <div className="muted" style={{ fontSize: 12 }}>
                    {r.homeName}
                    {r.station ? ` · đang sạc tại ${r.station}` : ''}
                  </div>
                </td>
                <td style={{ width: 100 }}>
                  <BatteryBar value={r.battery} />
                  <div className="muted num" style={{ fontSize: 12 }}>{Math.round(r.battery)}%</div>
                </td>
                <td>
                  <RobotStateChips robot={r} />
                </td>
                <td>
                  <div className="t-act">
                    {r.suspended || r.status === 'INACTIVE' ? (
                      <button type="button" className="btn sm pri" onClick={() => run('robots.resume', { id: r.id })}>
                        Kích hoạt lại
                      </button>
                    ) : (
                      <button type="button" className="btn sm" onClick={() => run('robots.suspend', { id: r.id })}>
                        Tạm ngưng
                      </button>
                    )}
                    <button type="button" className="btn sm danger" onClick={() => remove(r)} disabled={!!r.tripId}>
                      Xoá
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Resource state={types}>
        {(data) => (
          <div className="card tbl-wrap">
            <h2>Loại robot</h2>
            <table>
              <thead>
                <tr>
                  <th>Loại</th>
                  <th>Số ngăn</th>
                  <th>Tải mỗi ngăn</th>
                  <th>Tải trọng</th>
                  <th>Tốc độ</th>
                  <th>Robot đang dùng</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((t) => (
                  <tr key={t.code}>
                    <td>
                      <RobotTag color={t.color} label={t.name} />
                      <div className="muted" style={{ fontSize: 12 }}>{t.description}</div>
                    </td>
                    <td className="num">
                      {t.slots || '—'}
                      {t.slots ? <div className="muted" style={{ fontSize: 12 }}>{t.slotSize}</div> : null}
                    </td>
                    <td className="num">{t.slots ? `${t.slotKg} kg` : '—'}</td>
                    <td className="num">
                      {t.payload} {t.payloadUnit}
                    </td>
                    <td className="num">{t.speed} m/s</td>
                    <td className="num">{robots.filter((r) => r.type === t.code).length}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
    </>
  )
}

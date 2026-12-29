import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { TripCard } from '../components/TripCard'

export function TripsPage() {
  const trips = useResource('trips')
  usePolling(trips.reload, 1500)

  return (
    <>
      <PageHeader screen="trips">Theo dõi từng điểm dừng và trạng thái ngăn hàng (có hàng / trống) của các chuyến đang chạy.</PageHeader>
      <Resource state={trips}>
        {(data) => (
          <>
            <div className="grid gtrip">
              {data.active.length ? data.active.map((t) => <TripCard key={t.id} trip={t} lowBattery={data.lowBattery} />) : <div className="empty">Không có chuyến nào đang chạy.</div>}
            </div>
            <div className="card tbl-wrap">
              <h2>Chuyến đã kết thúc gần đây ({data.finished.length})</h2>
              <table>
                <thead>
                  <tr>
                    <th>Chuyến</th>
                    <th>Robot</th>
                    <th>Loại</th>
                    <th>Bắt đầu</th>
                    <th>Kết thúc</th>
                    <th>Điểm dừng</th>
                    <th>Kết quả</th>
                  </tr>
                </thead>
                <tbody>
                  {data.finished.map((t) => (
                    <tr key={t.id}>
                      <td className="mono">{t.id}</td>
                      <td>{t.robotId}</td>
                      <td>{t.kindName}</td>
                      <td className="num nw">{t.start || '—'}</td>
                      <td className="num nw">{t.end || '—'}</td>
                      <td className="num">{t.stops || '—'}</td>
                      <td>{t.status === 'COMPLETED' ? <Chip tone="ok">Hoàn thành</Chip> : <Chip tone="crit">Dừng do sự cố</Chip>}</td>
                    </tr>
                  ))}
                  {!data.finished.length && (
                    <tr>
                      <td colSpan="7" className="muted">Chưa có chuyến kết thúc.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Resource>
    </>
  )
}

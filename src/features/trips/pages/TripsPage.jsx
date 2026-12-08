import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, Chip, RobotStateChips, RobotTag } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'

const SLOT_CLASS = { EMPTY: '', LOADED: 'f', FAILED_ONBOARD: 'x' }

function TripCard({ trip, lowBattery }) {
  const r = trip.robot
  return (
    <div className="trip">
      <div className="trip-h">
        <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
          <b className="mono">{trip.id}</b>
          <RobotTag color={r.color} label={r.id} />
          <span className="muted" style={{ fontSize: 12.5 }}>
            {trip.kindName} · {r.floor}
          </span>
          {trip.replacesBrokenRobot && <Chip tone="accent" plain>thay robot lỗi</Chip>}
        </div>
        <div className="actions">
          <RobotStateChips robot={r} />
          <div style={{ width: 96 }}>
            <BatteryBar value={r.battery} threshold={lowBattery} showPct />
          </div>
        </div>
      </div>
      {trip.slots && (
        <div className="trip-meta">
          <span>Ngăn hàng</span>
          <div className="slots">
            {trip.slots.map((s) => (
              <i key={s.slot} className={SLOT_CLASS[s.state]} title={s.title} />
            ))}
          </div>
          <span>{trip.sensorText}</span>
        </div>
      )}
      <div className="seq">
        {trip.stops.map((s) => (
          <div key={s.seq} className={`s ${s.done ? 'done' : s.current ? 'cur' : ''}`}>
            <span className="n">{s.done ? '✓' : s.seq}</span>
            <span>
              {s.label} · <b>{s.locationName}</b>
              {s.slotsCount != null && (
                <>
                  <br />
                  <span className="muted" style={{ fontSize: 12 }}>{s.slotsCount} ngăn</span>
                </>
              )}
              {s.tasks.length > 0 && (
                <>
                  <br />
                  <span className="muted" style={{ fontSize: 12 }}>
                    {s.tasks.map((t, i) => (
                      <span key={i}>
                        {i > 0 && <br />}
                        {t}
                      </span>
                    ))}
                  </span>
                </>
              )}
            </span>
            <span className="muted" style={{ fontSize: 12, textAlign: 'right' }}>{s.showRobotState ? <RobotStateChips robot={r} /> : s.now}</span>
          </div>
        ))}
      </div>
    </div>
  )
}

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
              <h2>Chuyến đã kết thúc ({data.finished.length})</h2>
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
                      <td className="num">{t.start || '—'}</td>
                      <td className="num">{t.end || '—'}</td>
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

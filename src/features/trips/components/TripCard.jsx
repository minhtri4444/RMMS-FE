import { BatteryBar, Chip, RobotStateChips, RobotTag } from '../../../components/ui/Chips'
import { robotBattery } from '../../../utils/robot'

const SLOT_CLASS = { EMPTY: '', LOADED: 'f', FAILED_ONBOARD: 'x' }

export function TripCard({ trip, lowBattery }) {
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
            <BatteryBar value={robotBattery(r)} threshold={lowBattery} showPct />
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

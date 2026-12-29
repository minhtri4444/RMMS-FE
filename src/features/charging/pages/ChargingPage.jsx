import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { AlertTriangle, BatteryCharging, BatteryLow, Clock, Settings2 } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, Chip, RobotStateChips } from '../../../components/ui/Chips'
import { robotBattery } from '../../../utils/robot'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { SCREENS } from '../../../constants/navigation'
import { ROLES } from '../../../constants/roles'
import { LOCATION_KIND } from '../../../constants/locations'
import { BATTERY } from '../../../constants/battery'
import { selectRole } from '../../auth/authSlice'
import { selectRobots } from '../../live/liveSlice'

const STATE_VN = { moving: 'đang chạy', stopped: 'đang dừng', returning: 'về trạm', idle: 'ở trạm', fault: 'lỗi', maintenance: 'bảo trì', suspended: 'tạm ngưng', waiting: 'chờ kết nối' }
const durS = (s) => {
  s = Math.max(0, Math.round(s))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h}g ${m}p` : m ? `${m} phút` : `${s} s`
}
const secondsToFull = (r) => Math.max(0, (BATTERY.full - r.battery) / BATTERY.chargePerSecond)

export function ChargingPage() {
  const navigate = useNavigate()
  const openRobot = (id) => navigate(`${SCREENS.robotDetail.path}?id=${encodeURIComponent(id)}`)
  const admin = useSelector(selectRole) === ROLES.ADMIN
  const robots = useSelector(selectRobots)
  const floors = useResource('floors').data?.items || []
  const lowBat = useResource('config').data?.lowBat ?? 20
  const stations = useResource('charging.stations')
  const [tab, setTab] = useState(null)
  const floor = floors.some((f) => f.code === tab) ? tab : floors[0]?.code

  return (
    <>
      <PageHeader
        screen="charging"
        actions={
          admin && (
            <button type="button" className="btn" onClick={() => navigate(SCREENS.locations.path)}>
              <Settings2 size={14} />
              Cấu hình cổng sạc
            </button>
          )
        }
      >
        Trạng thái cổng sạc theo tầng. Robot luôn sạc ở trạm nhà của mình và tự sạc tới {BATTERY.full}%. Trạm nhà hết cổng thì robot chờ tới lượt.
      </PageHeader>
      <Resource state={stations}>
        {(data) => {
          const all = data.items
          const name = (code) => all.find((s) => s.code === code)?.name || code
          // Lượt sạc còn xếp hàng ở trạm đã hết cổng là đang chờ cổng, ở trạm còn cổng là đang trên đường tới
          const waiting = all.filter((s) => s.used >= s.ports).flatMap((s) => s.queued.map((q) => q.robot))
          const isWaiting = (r) => r.waitingForPort || waiting.includes(r.id)
          const isCharging = (r) => r.displayState === 'charging' && !isWaiting(r)
          const at = (code) => robots.filter((r) => isCharging(r) && r.station === code)
          const tot = all.reduce((a, s) => a + s.ports, 0)
          const charging = robots.filter(isCharging)
          const wait = robots.filter(isWaiting)
          const full = all.filter((s) => s.ports - at(s.code).length <= 0).length
          const toward = (r) => all.find((s) => s.queued.some((q) => q.robot === r.id))
          const L = all.filter((s) => s.floor === floor)
          return (
            <>
              <div className="kpis">
                <Kpi icon={BatteryCharging} label="Cổng đang dùng" value={`${charging.length} / ${tot}`} sub={`${all.length} trạm · ${floors.length} tầng`} />
                <Kpi icon={AlertTriangle} label="Trạm đã đầy" value={full} sub={full ? 'robot tới sau chờ ở trạm nhà' : 'tất cả còn cổng'} color={full ? 'var(--warn)' : undefined} />
                <Kpi icon={Clock} label="Chờ cổng sạc" value={wait.length} sub={wait.length ? wait.map((r) => r.id).join(', ') : 'không có'} />
                <Kpi icon={BatteryLow} label={`Pin thấp (< ${lowBat}%)`} value={robots.filter((r) => r.battery < lowBat).length} sub="tự về sạc" />
              </div>
              {floors.length > 1 && (
                <div className="tabs">
                  {floors.map((f) => (
                    <button key={f.code} type="button" className={floor === f.code ? 'on' : ''} onClick={() => setTab(f.code)}>
                      {f.name}
                    </button>
                  ))}
                </div>
              )}
              <div className="grid g2">
                {L.map((s) => {
                  const g = at(s.code)
                  const fr = s.ports - g.length
                  const homeOf = robots.filter((r) => r.home === s.code && r.displayState !== 'charging')
                  return (
                    <div key={s.code} className="stn">
                      <div className="trip-h">
                        <div>
                          <b>{s.name}</b> <span className="mono muted">{s.code}</span>
                          <div className="muted" style={{ fontSize: 12 }}>
                            {LOCATION_KIND[s.kind]}
                          </div>
                        </div>
                        <Chip tone={fr <= 0 ? 'warn' : g.length ? 'accent' : 'ok'}>{fr <= 0 ? 'Đầy' : g.length ? 'Đang dùng' : 'Trống'}</Chip>
                      </div>
                      <div className="ports">
                        {Array.from({ length: s.ports }, (_, k) => (
                          <i key={k} className={k < g.length ? 'f' : ''} />
                        ))}
                        <span className="muted num" style={{ marginLeft: 6, fontSize: 12.5 }}>
                          {g.length}/{s.ports} cổng
                        </span>
                      </div>
                      {g.map((r) => (
                        <div key={r.id} className="actions" style={{ justifyContent: 'space-between' }}>
                          <span>
                            <a
                              href="#"
                              onClick={(e) => {
                                e.preventDefault()
                                openRobot(r.id)
                              }}
                            >
                              <b>{r.id}</b>
                            </a>{' '}
                            <span className="muted" style={{ fontSize: 12.5 }}>
                              {r.typeName}
                              {r.home !== s.code ? ' · từ ' + (r.homeName || name(r.home)) : ''}
                            </span>
                          </span>
                          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span style={{ width: 92 }}>
                              <BatteryBar value={robotBattery(r)} threshold={lowBat} showPct />
                            </span>
                            <span className="num muted" style={{ fontSize: 12 }}>
                              ~{durS(secondsToFull(r))}
                            </span>
                          </span>
                        </div>
                      ))}
                      {!g.length && <div className="muted" style={{ fontSize: 12.5 }}>Chưa có robot đang sạc.</div>}
                      {s.queued.length > 0 && <div className="muted" style={{ fontSize: 12.5 }}>Đang tới: {s.queued.map((q) => q.robot).join(', ')}</div>}
                      {homeOf.length > 0 && (
                        <div className="muted" style={{ fontSize: 12 }}>
                          Trạm nhà của: {homeOf.map((r) => `${r.id} (${STATE_VN[r.displayState] || r.stateLabel})`).join(', ')}
                        </div>
                      )}
                    </div>
                  )
                })}
                {!L.length && <div className="empty">Tầng này chưa có trạm sạc.</div>}
              </div>
              <div className="card tbl-wrap">
                <h2>Tình trạng pin toàn đội</h2>
                <table>
                  <thead>
                    <tr>
                      <th>Robot</th>
                      <th>Tầng</th>
                      <th>Trạm nhà</th>
                      <th>Đang sạc tại</th>
                      <th>Pin</th>
                      <th>Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody>
                    {robots.map((r) => {
                      const to = toward(r)
                      return (
                        <tr key={r.id} className="click" onClick={() => openRobot(r.id)}>
                          <td>
                            <b className="nw">{r.id}</b>
                            <div className="muted" style={{ fontSize: 12 }}>{r.typeName}</div>
                          </td>
                          <td>{r.floor}</td>
                          <td>{r.homeName || name(r.home)}</td>
                          <td>
                            {isWaiting(r) ? (
                              <Chip tone="warn" plain>chờ cổng</Chip>
                            ) : r.displayState === 'charging' && r.station ? (
                              <>
                                <b>{name(r.station)}</b> {r.station !== r.home && <Chip tone="warn" plain>trạm khác</Chip>}
                              </>
                            ) : to ? (
                              <span className="muted">tới {to.name}</span>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                          <td style={{ width: 112 }}>
                            <BatteryBar value={robotBattery(r)} threshold={lowBat} showPct />
                          </td>
                          <td>
                            <RobotStateChips robot={r} />
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            </>
          )
        }}
      </Resource>
    </>
  )
}

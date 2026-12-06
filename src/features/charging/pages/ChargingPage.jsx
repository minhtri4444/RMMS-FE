import { useState } from 'react'
import { useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, Chip, RobotStateChips } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { SCREENS } from '../../../constants/navigation'
import { ROLES } from '../../../constants/roles'
import { LOCATION_KIND } from '../../../constants/locations'
import { selectRole } from '../../auth/authSlice'
import { selectRobots } from '../../live/liveSlice'
import { loadEngine } from '../../../sim/engine'

const STATE_VN = { moving: 'đang chạy', stopped: 'đang dừng', returning: 'về trạm', idle: 'ở trạm', fault: 'lỗi', maintenance: 'bảo trì', suspended: 'tạm ngưng', waiting: 'chờ kết nối' }
const openRobot = (id) => loadEngine().then((sim) => sim.A.robot({ id }))
const durS = (s) => {
  s = Math.max(0, Math.round(s))
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  return h ? `${h} giờ ${m} phút` : m ? `${m} phút` : `${s} giây`
}
const etaTo90 = (r) => Math.max(0, (90 - r.battery) / 0.05)

export function ChargingPage() {
  const navigate = useNavigate()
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
              Sửa số cổng sạc
            </button>
          )
        }
      >
        Mỗi trạm sạc có số cổng cố định. Hệ thống ghi robot nào đang sạc ở trạm nào. Trạm nhà đầy thì robot sang trạm khác còn cổng trống cùng tầng; hết cổng thì chờ. Robot sạc
        tới 90% rồi nhận việc lại.
      </PageHeader>
      <Resource state={stations}>
        {(data) => {
          const all = data.items
          const name = (code) => all.find((s) => s.code === code)?.name || code
          const at = (code) => robots.filter((r) => r.displayState === 'charging' && r.station === code)
          const tot = all.reduce((a, s) => a + s.ports, 0)
          const charging = robots.filter((r) => r.displayState === 'charging')
          const wait = robots.filter((r) => r.waitingForPort)
          const full = all.filter((s) => s.ports - at(s.code).length <= 0).length
          const toward = (r) => all.find((s) => s.queued.some((q) => q.robot === r.id))
          const L = all.filter((s) => s.floor === floor)
          return (
            <>
              <div className="kpis">
                <Kpi
                  label="Cổng sạc đang dùng"
                  value={`${charging.length} / ${tot}`}
                  sub={floors.length > 1 ? `${all.length} trạm trên ${floors.length} tầng` : `${all.length} trạm của ${floors[0]?.name || 'tầng'}`}
                />
                <Kpi label="Trạm đã đầy" value={full} sub={full ? 'robot sau phải đi trạm khác' : 'còn cổng ở mọi trạm'} color={full ? 'var(--warn)' : undefined} />
                <Kpi label="Robot chờ cổng sạc" value={wait.length} sub={wait.length ? wait.map((r) => r.id).join(', ') : 'không có'} />
                <Kpi label={`Pin thấp (dưới ${lowBat}%)`} value={robots.filter((r) => r.battery < lowBat).length} sub="không nhận chuyến mới" />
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
                            {s.kind === 'CLEAN_STATION' ? ' · chỉ robot lau hành lang' : ' · xe thuốc, vật tư, gom rác'}
                          </div>
                        </div>
                        <Chip tone={fr <= 0 ? 'warn' : g.length ? 'accent' : 'ok'}>{fr <= 0 ? 'Đầy' : g.length ? 'Đang dùng' : 'Trống'}</Chip>
                      </div>
                      <div className="ports">
                        {Array.from({ length: s.ports }, (_, k) => (
                          <i key={k} className={k < g.length ? 'f' : ''} />
                        ))}
                        <span className="muted num" style={{ marginLeft: 6, fontSize: 12.5 }}>
                          {g.length}/{s.ports} cổng đang sạc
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
                            <span className="muted">
                              {r.typeName}
                              {r.home !== s.code ? ' · trạm nhà: ' + (r.homeName || name(r.home)) : ''}
                            </span>
                          </span>
                          <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <span style={{ width: 70 }}>
                              <BatteryBar value={r.battery} threshold={lowBat} />
                            </span>
                            <span className="num muted" style={{ fontSize: 12.5 }}>
                              {Math.round(r.battery)}% · đủ 90% sau {durS(etaTo90(r))}
                            </span>
                          </span>
                        </div>
                      ))}
                      {!g.length && <div className="muted" style={{ fontSize: 12.5 }}>Không có robot nào đang sạc ở đây.</div>}
                      {s.queued.length > 0 && <div className="muted" style={{ fontSize: 12.5 }}>Đang tới: {s.queued.map((q) => q.robot).join(', ')}</div>}
                      <div className="muted" style={{ fontSize: 12 }}>
                        Robot lấy trạm này làm nhà:{' '}
                        {homeOf.length ? homeOf.map((r) => `${r.id} (${STATE_VN[r.displayState] || r.stateLabel})`).join(', ') : 'không có / đang sạc tại chỗ'}
                      </div>
                    </div>
                  )
                })}
                {!L.length && <div className="empty">Tầng này chưa có trạm sạc. Administrator thêm ở màn Vị trí &amp; điểm dừng.</div>}
              </div>
              <div className="card tbl-wrap">
                <h2>Robot và trạm sạc</h2>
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
                            {r.displayState === 'charging' && r.station ? (
                              <>
                                <b>{name(r.station)}</b> {r.station !== r.home && <Chip tone="warn" plain>trạm khác</Chip>}
                              </>
                            ) : to ? (
                              <span className="muted">đang tới {to.name}</span>
                            ) : r.waitingForPort ? (
                              <Chip tone="warn" plain>chờ cổng sạc</Chip>
                            ) : (
                              <span className="muted">—</span>
                            )}
                          </td>
                          <td style={{ width: 100 }}>
                            <BatteryBar value={r.battery} threshold={lowBat} />
                            <div className="muted num" style={{ fontSize: 12 }}>{Math.round(r.battery)}%</div>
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
              <div className="note">
                Giả định: sạc 3% mỗi phút, từ {lowBat}% lên 90% mất khoảng {Math.round((90 - lowBat) / 3)} phút. Robot dưới {lowBat}% không nhận chuyến và tự về sạc. Số cổng
                sạc do Administrator đặt ở màn Vị trí &amp; điểm dừng.
              </div>
            </>
          )
        }}
      </Resource>
    </>
  )
}

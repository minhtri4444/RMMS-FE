import { useState } from 'react'
import { useSelector } from 'react-redux'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { BatteryBar, Chip, RobotStateChips } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { RobotLink } from '../../../components/ui/RobotLink'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { usePolling } from '../../../hooks/usePolling'
import { selectRobots } from '../../live/liveSlice'
import { selectRole } from '../../auth/authSlice'
import { formatClock, formatDuration } from '../../../utils/format'

function PortsModal({ station, onClose }) {
  const run = useCommand()
  const [value, setValue] = useState(station.capacity)
  const [error, setError] = useState('')
  const save = () =>
    run('charging.setPorts', { code: station.code, capacity: +value }, { silent: true })
      .then(onClose)
      .catch((e) => setError(e.message))
  return (
    <Modal title={`Số cổng sạc · ${station.name}`} onClose={onClose}>
      <label className="f">
        Số cổng
        <input type="number" min="1" max="10" value={value} onChange={(e) => setValue(e.target.value)} />
      </label>
      <ModalFooter error={error} onClose={onClose} onSubmit={save} submitLabel="Lưu" />
    </Modal>
  )
}

export function ChargingLive() {
  const stations = useResource('charging.stations')
  const sessions = useResource('charging.sessions')
  const config = useResource('config')
  const robots = useSelector(selectRobots)
  const admin = useSelector(selectRole) === 'ADMIN'
  const [edit, setEdit] = useState(null)
  usePolling(stations.reload, 3000)
  const lowBat = config.data?.lowBat ?? 20

  return (
    <>
      <PageHeader screen="charging">
        Mỗi trạm sạc có số cổng cố định. Trạm nhà đầy thì robot sang trạm khác còn cổng trống cùng tầng; hết cổng thì chờ. Robot sạc đủ rồi mới nhận việc lại.
      </PageHeader>
      <Resource state={stations}>
        {(data) => {
          const all = data.items
          const total = all.reduce((a, s) => a + s.capacity, 0)
          const used = all.reduce((a, s) => a + s.usedPorts, 0)
          const waiting = all.flatMap((s) => s.queuedRobots)
          const full = all.filter((s) => s.freePorts <= 0).length
          return (
            <>
              <div className="kpis">
                <Kpi label="Cổng sạc đang dùng" value={`${used} / ${total}`} sub={`${all.length} trạm`} />
                <Kpi label="Trạm đã đầy" value={full} sub={full ? 'robot sau phải đi trạm khác' : 'còn cổng ở mọi trạm'} color={full ? 'var(--warn)' : undefined} />
                <Kpi label="Robot chờ cổng sạc" value={waiting.length} sub={waiting.length ? waiting.map((r) => r.robotCode).join(', ') : 'không có'} />
                <Kpi label={`Pin thấp (dưới ${lowBat}%)`} value={robots.filter((r) => r.battery < lowBat).length} sub="không nhận chuyến mới" />
              </div>
              <div className="grid g2">
                {all.map((s) => (
                  <div key={s.code} className="stn">
                    <div className="trip-h">
                      <div>
                        <b>{s.name}</b> <span className="mono muted">{s.code}</span>
                        <div className="muted" style={{ fontSize: 12 }}>
                          {s.floorName} · {s.stationType === 'CLEAN' ? 'chỉ robot lau hành lang' : 'xe thuốc, vật tư, gom rác'}
                        </div>
                      </div>
                      <div className="actions">
                        <Chip tone={s.freePorts <= 0 ? 'warn' : s.usedPorts ? 'accent' : 'ok'}>{s.freePorts <= 0 ? 'Đầy' : s.usedPorts ? 'Đang dùng' : 'Trống'}</Chip>
                        {admin && (
                          <button type="button" className="btn sm" onClick={() => setEdit(s)}>
                            Sửa số cổng
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="ports">
                      {Array.from({ length: s.capacity }, (_, k) => (
                        <i key={k} className={k < s.usedPorts ? 'f' : ''} />
                      ))}
                      <span className="muted num" style={{ marginLeft: 6, fontSize: 12.5 }}>
                        {s.usedPorts}/{s.capacity} cổng đang sạc
                      </span>
                    </div>
                    {s.chargingRobots.map((r) => (
                      <div key={r.id} className="actions" style={{ justifyContent: 'space-between' }}>
                        <RobotLink id={r.robotCode} />
                        <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                          <span style={{ width: 70 }}>
                            <BatteryBar value={r.battery} threshold={lowBat} />
                          </span>
                          <span className="num muted" style={{ fontSize: 12.5 }}>
                            {r.battery}% · sạc từ {formatClock(r.startedAt)}
                          </span>
                        </span>
                      </div>
                    ))}
                    {!s.chargingRobots.length && <div className="muted" style={{ fontSize: 12.5 }}>Không có robot nào đang sạc ở đây.</div>}
                    {s.queuedRobots.length > 0 && <div className="muted" style={{ fontSize: 12.5 }}>Đang chờ: {s.queuedRobots.map((r) => r.robotCode).join(', ')}</div>}
                  </div>
                ))}
              </div>
            </>
          )
        }}
      </Resource>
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
            {robots.map((r) => (
              <tr key={r.id}>
                <td>
                  <RobotLink id={r.id} />
                  <div className="muted" style={{ fontSize: 12 }}>{r.typeName}</div>
                </td>
                <td>{r.floor}</td>
                <td>{r.homeName}</td>
                <td>{r.station ? <b>{r.station}</b> : r.waitingForPort ? <Chip tone="warn" plain>chờ cổng sạc</Chip> : <span className="muted">—</span>}</td>
                <td style={{ width: 100 }}>
                  <BatteryBar value={r.battery} threshold={lowBat} />
                  <div className="muted num" style={{ fontSize: 12 }}>{Math.round(r.battery)}%</div>
                </td>
                <td>
                  <RobotStateChips robot={r} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Resource state={sessions}>
        {(data) => (
          <div className="card tbl-wrap">
            <h2>Lần sạc gần đây</h2>
            <table>
              <thead>
                <tr>
                  <th>Robot</th>
                  <th>Trạm</th>
                  <th>Vào</th>
                  <th>Ra</th>
                  <th>Pin</th>
                  <th>Chờ cổng</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((s) => (
                  <tr key={s.id}>
                    <td>
                      <RobotLink id={s.robotCode} />
                    </td>
                    <td>{s.station}</td>
                    <td className="num">{formatClock(s.startedAt || s.queuedAt)}</td>
                    <td className="num">{formatClock(s.endedAt)}</td>
                    <td className="num">
                      {s.batteryAtStart ?? '—'}% → {s.batteryAtEnd ?? '…'}%
                    </td>
                    <td className="num">{formatDuration(s.waitingDurationSeconds)}</td>
                  </tr>
                ))}
                {!data.items.length && (
                  <tr>
                    <td colSpan="6" className="muted">Chưa có lần sạc nào.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
      {edit && <PortsModal station={edit} onClose={() => setEdit(null)} />}
    </>
  )
}

import { useState } from 'react'
import { useSelector } from 'react-redux'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { selectUser } from '../../auth/authSlice'
import { formatDateTime } from '../../../utils/format'

const TYPES = { WASTE_COLLECTION: 'Gom rác', CORRIDOR_CLEANING: 'Lau hành lang' }
const DAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const RESULT = { MISSION_CREATED: 'Đã tạo chuyến', WAITING_FOR_ROBOT: 'Chờ robot', SKIPPED: 'Bỏ qua', FAILED: 'Không chạy được' }
// Điểm dừng của lịch: mọi điểm gom rác + trạm rác, hoặc mọi đoạn hành lang của tầng
const STOP_KINDS = { WASTE_COLLECTION: ['WASTE_POINT', 'WASTE_STATION'], CORRIDOR_CLEANING: ['CORRIDOR'] }

function CreateModal({ floor, onClose }) {
  const run = useCommand()
  const locations = useResource('locations', { floor })
  const [type, setType] = useState('WASTE_COLLECTION')
  const [time, setTime] = useState('16:00')
  const [days, setDays] = useState([1, 2, 3, 4, 5, 6, 7])
  const [error, setError] = useState('')
  const stops = (locations.data?.items || []).filter((l) => STOP_KINDS[type].includes(l.kind)).map((l) => l.code)
  const toggleDay = (d) => setDays((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()))
  const save = () =>
    run('schedules.create', { name: `${TYPES[type]} ${floor} ${time}`, missionTypeCode: type, floor, daysOfWeek: days, runTime: time, stops, isActive: true }, { silent: true })
      .then(onClose)
      .catch((e) => setError(e.message))
  return (
    <Modal title="Tạo lịch" onClose={onClose}>
      <div className="form">
        <label className="f">
          Loại việc
          <select value={type} onChange={(e) => setType(e.target.value)}>
            {Object.entries(TYPES).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          Giờ chạy
          <input type="time" value={time} onChange={(e) => setTime(e.target.value)} />
        </label>
      </div>
      <div className="actions" style={{ margin: '8px 0' }}>
        {DAYS.map((d, i) => (
          <button key={d} type="button" className={`btn sm ${days.includes(i + 1) ? 'pri' : ''}`} onClick={() => toggleDay(i + 1)}>
            {d}
          </button>
        ))}
      </div>
      <p className="muted" style={{ fontSize: 12.5 }}>Điểm dừng ({floor}): {stops.length ? stops.join(', ') : 'đang tải…'}</p>
      <ModalFooter error={error} onClose={onClose} onSubmit={save} submitLabel="Tạo lịch" disabled={!stops.length || !days.length} />
    </Modal>
  )
}

export function SchedulesLive() {
  const schedules = useResource('schedules')
  const user = useSelector(selectUser)
  const run = useCommand()
  const [creating, setCreating] = useState(false)
  const op = user?.role === 'OPERATOR'

  const remove = (s) => window.confirm(`Xoá lịch "${s.name}"?`) && run('schedules.remove', { id: s.id })

  return (
    <>
      <PageHeader
        screen="schedules"
        actions={
          op && (
            <button type="button" className="btn pri" onClick={() => setCreating(true)}>
              Tạo lịch
            </button>
          )
        }
      >
        {op ? 'Robot gom rác và robot lau hành lang chỉ chạy theo lịch ở đây. Tới giờ hệ thống tự tạo chuyến và giao cho robot của tầng.' : 'Lịch chạy của robot gom rác và robot lau hành lang. Bạn đang xem ở chế độ chỉ xem.'}
      </PageHeader>
      <Resource state={schedules}>
        {(list) => (
          <div className="card tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Tên</th>
                  <th>Loại</th>
                  <th>Tầng</th>
                  <th>Giờ chạy</th>
                  <th>Lặp lại</th>
                  <th>Lần gần nhất</th>
                  <th>Lần tới</th>
                  <th>{op ? 'Bật' : 'Trạng thái'}</th>
                  {op && <th />}
                </tr>
              </thead>
              <tbody>
                {list.map((s) => (
                  <tr key={s.id} className={s.isActive ? '' : 'off'}>
                    <td>
                      <b>{s.name}</b>
                      <div className="muted" style={{ fontSize: 12 }}>{s.stops.length} điểm dừng</div>
                    </td>
                    <td>{TYPES[s.missionTypeCode] || s.missionTypeCode}</td>
                    <td>{s.floor}</td>
                    <td className="num">
                      <b>{s.runTime}</b>
                    </td>
                    <td>{s.daysOfWeek.length === 7 ? 'Hằng ngày' : s.daysOfWeek.map((d) => DAYS[d - 1]).join(', ')}</td>
                    <td className="muted">
                      {s.lastRunAt ? `${formatDateTime(s.lastRunAt)} · ${RESULT[s.lastResult] || s.lastResult || ''}` : 'chưa chạy'}
                    </td>
                    <td className="muted">{s.isActive ? formatDateTime(s.nextRunAt) : '—'}</td>
                    <td>
                      {op ? (
                        <button type="button" className="btn sm" onClick={() => run('schedules.setActive', { id: s.id, isActive: !s.isActive })}>
                          {s.isActive ? 'Đang bật' : 'Đang tắt'}
                        </button>
                      ) : (
                        <Chip tone={s.isActive ? 'ok' : 'muted'}>{s.isActive ? 'Đang bật' : 'Đang tắt'}</Chip>
                      )}
                    </td>
                    {op && (
                      <td>
                        <div className="t-act">
                          <button type="button" className="btn sm" onClick={() => run('schedules.run', { id: s.id })}>
                            Chạy ngay
                          </button>
                          <button type="button" className="btn sm danger" onClick={() => remove(s)}>
                            Xoá
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
                {!list.length && (
                  <tr>
                    <td colSpan={op ? 9 : 8} className="muted">Chưa có lịch nào.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
      {creating && <CreateModal floor={user.floor} onClose={() => setCreating(false)} />}
    </>
  )
}

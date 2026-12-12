import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Pencil, Play, PlusCircle } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip, RobotTag } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { USE_MOCK } from '../../../services/api/apiClient'
import { selectRole } from '../../auth/authSlice'
import { selectClock } from '../../live/liveSlice'
import { ROLES } from '../../../constants/roles'
import { ScheduleModal } from '../components/ScheduleModal'

const suggestTime = (clock) => {
  const [h, m] = clock ? clock.split(':').map(Number) : [new Date().getHours(), new Date().getMinutes()]
  const t = (h * 60 + m + 3) % 1440
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`
}

export function SchedulesPage() {
  const op = useSelector(selectRole) === ROLES.OPERATOR
  const clock = useSelector(selectClock).time
  const state = useResource('schedules')
  const types = useResource('missionTypes').data?.items || []
  const robotTypes = useResource('robotTypes').data?.items || []
  const floors = useResource('floors').data?.items || []
  const run = useCommand()
  const [open, setOpen] = useState(false)
  const [editing, setEditing] = useState(null)
  const color = (code) => (robotTypes.find((t) => t.code === code) || {}).color

  return (
    <>
      <PageHeader
        screen="schedules"
        actions={
          op && (
            <button type="button" className="btn pri" onClick={() => setOpen(true)}>
              <PlusCircle size={15} />
              Tạo lịch
            </button>
          )
        }
      >
        {op
          ? 'Lịch tự động chạy cho robot gom rác và lau hành lang. Tới giờ hệ thống tự phát nhiệm vụ.'
          : 'Lịch chạy định kỳ của robot gom rác và lau hành lang (chế độ chỉ xem).'}
      </PageHeader>
      <Resource state={state}>
        {(data) => (
          <div className="card tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Lịch</th>
                  <th>Loại &amp; Tầng</th>
                  <th>Robot</th>
                  <th>Giờ chạy</th>
                  <th>Trạng thái</th>
                  {op && <th style={{ textAlign: 'right' }}>Thao tác</th>}
                </tr>
              </thead>
              <tbody>
                {data.items.map((s) => (
                  <tr key={s.id}>
                    <td className="mono nw"><b>{s.id}</b></td>
                    <td>
                      <RobotTag color={color(s.robotType)} label={s.typeName} /> {!s.typeEnabled && <Chip tone="warn" plain>loại tắt</Chip>}
                      <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{s.floor}</div>
                    </td>
                    <td className="nw">{s.robot ? <span className="mono">{s.robot}</span> : <Chip tone="warn" plain>chưa có robot</Chip>}</td>
                    <td>
                      <b className="num nw">{s.time}</b> <span className="muted" style={{ fontSize: 12 }}>· {s.rec}</span>
                      <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>Gần nhất: {s.last}</div>
                    </td>
                    <td className="nw">
                      {op ? (
                        <button type="button" className="btn sm" onClick={() => run('schedules.toggle', { id: s.id, active: !s.on })}>
                          <Chip tone={s.on ? 'ok' : 'muted'}>{s.on ? 'Đang bật' : 'Đã tắt'}</Chip>
                        </button>
                      ) : (
                        <Chip tone={s.on ? 'ok' : 'muted'}>{s.on ? 'Đang bật' : 'Đã tắt'}</Chip>
                      )}
                    </td>
                    {op && (
                      <td className="nw">
                        <div className="t-act">
                          <button type="button" className="btn sm" onClick={() => setEditing(s)}>
                            <Pencil size={12} />
                            Sửa
                          </button>
                          <button type="button" className="btn sm sim" onClick={() => run('schedules.run', { id: s.id })}>
                            <Play size={12} />
                            Chạy ngay
                          </button>
                        </div>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
      {editing && (
        <ScheduleModal types={types} floors={floors} schedule={editing} onClose={() => setEditing(null)} />
      )}
      {open && (
        <ScheduleModal
          types={types.filter((m) => m.mode === 'SCHEDULE' && m.enabled)}
          floors={floors}
          clock={suggestTime(USE_MOCK ? clock : null)}
          hint={USE_MOCK && clock ? clock.slice(0, 5) : null}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}

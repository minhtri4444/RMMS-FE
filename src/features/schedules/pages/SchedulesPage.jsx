import { useState } from 'react'
import { useSelector } from 'react-redux'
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

// giờ hiện tại + 3 phút, như modal của engine (đồng hồ giả lập ở mock, giờ máy ở backend thật)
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
  const config = useResource('config').data
  const run = useCommand()
  const [open, setOpen] = useState(false)
  const color = (code) => (robotTypes.find((t) => t.code === code) || {}).color

  return (
    <>
      <PageHeader
        screen="schedules"
        actions={
          op && (
            <button type="button" className="btn pri" onClick={() => setOpen(true)}>
              Tạo lịch
            </button>
          )
        }
      >
        {op
          ? 'Robot gom rác và robot lau hành lang chỉ chạy theo lịch ở đây. Tới giờ hệ thống tự tạo nhiệm vụ và giao cho robot của tầng.'
          : 'Lịch chạy của robot gom rác và robot lau hành lang. Bạn đang xem ở chế độ chỉ xem.'}
      </PageHeader>
      <Resource state={state}>
        {(data) => (
          <div className="card tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Loại</th>
                  <th>Tầng</th>
                  <th>Robot</th>
                  <th>Giờ chạy</th>
                  <th>Lặp lại</th>
                  <th>Lần gần nhất</th>
                  <th>{op ? 'Bật' : 'Trạng thái'}</th>
                  {op && <th />}
                </tr>
              </thead>
              <tbody>
                {data.items.map((s) => (
                  <tr key={s.id}>
                    <td className="mono">{s.id}</td>
                    <td>
                      <RobotTag color={color(s.robotType)} label={s.typeName} /> {!s.typeEnabled && <Chip tone="warn" plain>loại đang tắt</Chip>}
                    </td>
                    <td>{s.floor}</td>
                    <td>{s.robot || <Chip tone="warn" plain>chưa có robot</Chip>}</td>
                    <td className="num">
                      <b>{s.time}</b>
                    </td>
                    <td>{s.rec}</td>
                    <td className="muted">{s.last}</td>
                    <td>
                      {op ? (
                        <button type="button" className="btn sm" onClick={() => run('schedules.toggle', { id: s.id, active: !s.on })}>
                          {s.on ? 'Đang bật' : 'Đang tắt'}
                        </button>
                      ) : (
                        <Chip tone={s.on ? 'ok' : 'muted'}>{s.on ? 'Đang bật' : 'Đang tắt'}</Chip>
                      )}
                    </td>
                    {op && (
                      <td>
                        <button type="button" className="btn sm sim" onClick={() => run('schedules.run', { id: s.id })}>
                          Chạy thử ngay
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
      {config && (
        <div className="note">
          Nếu tới giờ mà robot đang bận hoặc pin dưới {config.lowBat}%, nhiệm vụ chờ tối đa {config.schedWait} phút rồi báo Operator (BR-21).
          {op && USE_MOCK && (
            <>
              {' '}
              Lịch <b>LD-04</b> (gom rác F3 lúc 09:20) sẽ tự chạy khi đồng hồ giả lập tới giờ.
            </>
          )}
        </div>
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

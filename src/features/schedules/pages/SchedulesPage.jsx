import { useSim } from '../../../sim/useSim'
import { Head, TypeTag } from '../../../sim/SimUi'
import { Chip } from '../../../components/ui/Chips'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { SchedulesLive } from './SchedulesLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function SchedulesSim() {
  const sim = useSim('sc15')
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S } = sim
    const op = sim.can()
    return (
      <>
        <Head
          screen="schedules"
          sub={
            op
              ? 'Robot gom rác và robot lau hành lang chỉ chạy theo lịch ở đây. Tới giờ hệ thống tự tạo nhiệm vụ và giao cho robot của tầng.'
              : 'Lịch chạy của robot gom rác và robot lau hành lang. Bạn đang xem ở chế độ chỉ xem.'
          }
        >
          {op && (
            <button type="button" className="btn pri" data-act="modal" data-k="sched">
              Tạo lịch
            </button>
          )}
        </Head>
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
              {S.schedules.map((s) => {
                const r = sim.schedRobot(s)
                const m = sim.MTYPE[s.type]
                return (
                  <tr key={s.id}>
                    <td className="mono">{s.id}</td>
                    <td>
                      <TypeTag sim={sim} type={m.robot} label={m.name} /> {!m.enabled && <Chip tone="warn" plain>loại đang tắt</Chip>}
                    </td>
                    <td>{s.floor}</td>
                    <td>{r ? r.id : <Chip tone="warn" plain>chưa có robot</Chip>}</td>
                    <td className="num">
                      <b>{s.time}</b>
                    </td>
                    <td>{s.rec}</td>
                    <td className="muted">{s.last}</td>
                    <td>
                      {op ? (
                        <button type="button" className="btn sm" data-act="schedToggle" data-id={s.id}>
                          {s.on ? 'Đang bật' : 'Đang tắt'}
                        </button>
                      ) : (
                        <Chip tone={s.on ? 'ok' : 'muted'}>{s.on ? 'Đang bật' : 'Đang tắt'}</Chip>
                      )}
                    </td>
                    {op && (
                      <td>
                        <button type="button" className="btn sm sim" data-act="schedRun" data-id={s.id}>
                          Chạy thử ngay
                        </button>
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
        <div className="note">
          Nếu tới giờ mà robot đang bận hoặc pin dưới {S.config.lowBat}%, nhiệm vụ chờ tối đa {S.config.schedWait} phút rồi báo Operator (BR-21).
          {op && (
            <>
              {' '}
              Lịch <b>LD-04</b> (gom rác F3 lúc 09:20) sẽ tự chạy khi đồng hồ giả lập tới giờ.
            </>
          )}
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (SchedulesLive.jsx)
export function SchedulesPage() {
  return USE_MOCK ? <SchedulesSim /> : <SchedulesLive />
}

import { useResource } from '../../../hooks/useResource'
import { Chip } from '../../../components/ui/Chips'
import { durF, finishGap } from '../../../utils/format'

const today = () => new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' })

// Backend trả các lô gần nhất, có cả hôm trước: lô không thuộc hôm nay ghi thêm ngày để khỏi hiểu nhầm.
export function PlanHistory({ open = false }) {
  const history = useResource('plans.history').data
  const items = history?.items || []
  const now = today()
  const todayCount = items.filter((b) => !b.date || b.date === now).length
  return (
    <details className="card hist" open={open}>
      <summary>
        <b>Lịch sử phát lệnh gần đây</b> <span className="muted">· hôm nay {todayCount} lô{items.length > todayCount ? `, trước đó ${items.length - todayCount}` : ''}</span>
      </summary>
      <div className="tbl-wrap" style={{ marginTop: 10 }}>
        <table>
          <thead>
            <tr>
              <th>Lô</th>
              <th>Giờ</th>
              <th>Nguồn</th>
              <th>Chuyến</th>
              <th>Nhiệm vụ</th>
              <th>Xong trong</th>
              <th>So với xếp tuần tự</th>
              <th>Kết quả</th>
            </tr>
          </thead>
          <tbody>
            {items.map((b) => (
              <tr key={b.id}>
                <td className="mono">{b.id}</td>
                <td className="num nw">{b.date && b.date !== now ? `${b.date} ${b.time}` : b.time}</td>
                <td>
                  {b.source === 'AI' ? <Chip tone="accent" plain>AI</Chip> : <Chip tone="warn" plain>Dự phòng</Chip>}
                  {b.adjust > 0 && (
                    <span className="muted" style={{ fontSize: 12 }}>
                      {' '}
                      · sửa {b.adjust}
                    </span>
                  )}
                </td>
                <td className="num">{b.trips}</td>
                <td className="num">{b.tasks}</td>
                <td className="num">{b.duration == null ? '—' : durF(b.duration)}</td>
                <td>
                  <span style={finishGap(b)?.sooner ? { color: 'var(--ok)', fontWeight: 600 } : undefined}>{finishGap(b)?.text ?? '—'}</span>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {b.distance} m, tuần tự {b.baseDistance} m
                  </div>
                </td>
                <td>{b.result}</td>
              </tr>
            ))}
            {!items.length && (
              <tr>
                <td colSpan="8" className="muted">Chưa phát lệnh lần nào.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </details>
  )
}

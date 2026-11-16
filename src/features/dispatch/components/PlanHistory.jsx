import { useResource } from '../../../hooks/useResource'
import { Chip } from '../../../components/ui/Chips'

export function PlanHistory({ open = false }) {
  const history = useResource('plans.history').data
  const items = history?.items || []
  return (
    <details className="card hist" open={open}>
      <summary>
        <b>Các lần phát lệnh hôm nay ({items.length})</b> <span className="muted">· chỉ để xem lại, không liên quan tới kế hoạch đang soạn</span>
      </summary>
      <div className="tbl-wrap" style={{ marginTop: 10 }}>
        <table>
          <thead>
            <tr>
              <th>Lô</th>
              <th>Giờ</th>
              <th>Cách xếp</th>
              <th>Chuyến</th>
              <th>Nhiệm vụ</th>
              <th>Quãng đường</th>
              <th>Theo thứ tự nhập</th>
              <th>Kết quả</th>
            </tr>
          </thead>
          <tbody>
            {items.map((b) => (
              <tr key={b.id}>
                <td className="mono">{b.id}</td>
                <td className="num">{b.time}</td>
                <td>
                  {b.source === 'AI' ? <Chip tone="accent" plain>AI Scheduler</Chip> : <Chip tone="warn" plain>Dự phòng</Chip>}
                  {b.adjust > 0 && (
                    <span className="muted" style={{ fontSize: 12 }}>
                      {' '}
                      chỉnh {b.adjust} lần
                    </span>
                  )}
                </td>
                <td className="num">{b.trips}</td>
                <td className="num">{b.tasks}</td>
                <td className="num">{b.distance} m</td>
                <td className="num">{b.baseDistance} m</td>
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

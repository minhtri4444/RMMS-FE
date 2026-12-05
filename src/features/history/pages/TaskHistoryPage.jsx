import { useSim } from '../../../sim/useSim'
import { Head, TaskState } from '../../../sim/SimUi'
import { Chip } from '../../../components/ui/Chips'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { TaskHistoryLive } from './TaskHistoryLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function TaskHistorySim() {
  const sim = useSim('sc19', 3000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, mst, MTYPE } = sim
    const f = S.hf || 'all'
    const pool = S.tasks.filter((t) => ['completed', 'cancelled'].includes(t.status) || t.status === 'failed' || t.requeued || (t.fails && t.fails.length))
    const F = [
      ['all', 'Tất cả', pool],
      ['COMPLETED', 'Hoàn thành', pool.filter((t) => mst(t)[2] === 'COMPLETED')],
      ['COMPLETED_BY_HUMAN', 'Người giao tay', pool.filter((t) => mst(t)[2] === 'COMPLETED_BY_HUMAN')],
      ['DELIVERY_FAILED', 'Từng giao không thành công', pool.filter((t) => t.deliveryFail || (t.fails && t.fails.length))],
      ['RESCHEDULED', 'Chờ giao lại', pool.filter((t) => mst(t)[2] === 'RESCHEDULED')],
      ['CANCELLED', 'Đã huỷ', pool.filter((t) => t.status === 'cancelled')],
      ['sched', 'Theo lịch', pool.filter((t) => MTYPE[t.type] && MTYPE[t.type].mode !== 'BATCH')],
    ]
    const cur = F.find((x) => x[0] === f) || F[0]
    const rows = [...cur[2]].sort((a, b) => (b.doneT || b.createdT) - (a.doneT || a.createdT))
    return (
      <>
        <Head screen="taskHistory" sub="Nhiệm vụ đã xong, đã huỷ, giao không thành công hoặc phải giao lại trong ngày. Bấm một dòng để xem các lần đổi trạng thái." />
        <div className="tabs">
          {F.map(([k, v, ar]) => (
            <button key={k} type="button" className={f === k ? 'on' : ''} data-act="hf" data-k={k}>
              {v} <span className="muted">{ar.length}</span>
            </button>
          ))}
        </div>
        <div className="card tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Nhiệm vụ</th>
                <th>Loại</th>
                <th>Nội dung</th>
                <th>Giao tới</th>
                <th>Robot</th>
                <th>Tạo lúc</th>
                <th>Xong lúc</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((t) => (
                <tr key={t.id} className="click" data-act="mInfo" data-id={t.id}>
                  <td className="mono nw">{t.id}</td>
                  <td>{MTYPE[t.type] ? MTYPE[t.type].name : t.type}</td>
                  <td>{sim.tItem(t) || t.note || ''}</td>
                  <td>{sim.locName(t.dest)}</td>
                  <td>{t.robotId || '—'}</td>
                  <td className="num">{sim.hhmm(t.createdT)}</td>
                  <td className="num">{t.doneT != null && t.status !== 'pending' ? sim.hhmm(t.doneT) : '—'}</td>
                  <td>
                    <TaskState sim={sim} task={t} /> {(t.failCount || 0) > 0 && t.status !== 'failed' && <Chip tone="warn" plain>{t.failCount} lần không thành công</Chip>}
                  </td>
                </tr>
              ))}
              {!rows.length && (
                <tr>
                  <td colSpan="8">
                    <div className="empty">Không có nhiệm vụ nào.</div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (TaskHistoryLive.jsx)
export function TaskHistoryPage() {
  return USE_MOCK ? <TaskHistorySim /> : <TaskHistoryLive />
}

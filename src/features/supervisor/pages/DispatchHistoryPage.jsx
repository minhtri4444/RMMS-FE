import { Fragment } from 'react'
import { useSim } from '../../../sim/useSim'
import { Head, TaskChips } from '../../../sim/SimUi'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { DispatchHistoryLive } from './DispatchHistoryLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function DispatchHistorySim() {
  const sim = useSim('sc22', 3000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S } = sim
    return (
      <>
        <Head screen="dispatchHistory" sub="Mọi lần phát lệnh: ai phát, lúc nào, nguồn kế hoạch (AI hay dự phòng), có chỉnh tay không, kết quả." />
        <div className="card tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Lô</th>
                <th>Phát lệnh</th>
                <th>Bởi</th>
                <th>Nhiệm vụ</th>
                <th>Chuyến</th>
                <th>Nguồn</th>
                <th>Chỉnh tay</th>
                <th>Quãng đường</th>
                <th>Kết quả</th>
              </tr>
            </thead>
            <tbody>
              {S.batches
                .slice()
                .reverse()
                .map((b) => {
                  const tasks = S.histOpen === b.id ? S.tasks.filter((t) => t.batchId === b.id) : null
                  return (
                    <Fragment key={b.id}>
                      <tr className="click" data-act="hist" data-id={b.id}>
                        <td className="mono">{b.id}</td>
                        <td className="num">{sim.hhmm(b.time)}</td>
                        <td>{b.by}</td>
                        <td className="num">{b.tasks}</td>
                        <td className="num">{b.trips}</td>
                        <td>{b.source === 'AI' ? <Chip tone="accent">AI</Chip> : <Chip tone="warn">Dự phòng</Chip>}</td>
                        <td className="num">{b.adjust}</td>
                        <td className="num">
                          {b.aiDist} m <span className="muted">/ {b.simpleDist}</span>
                        </td>
                        <td>{b.result}</td>
                      </tr>
                      {tasks && (
                        <tr>
                          <td colSpan="9" style={{ background: 'var(--surface-2)' }}>
                            {tasks.length ? (
                              tasks.map((t) => (
                                <div key={t.id} className="actions" style={{ padding: '3px 0' }}>
                                  <span className="mono">{t.id}</span> {sim.locName(t.dest)} <PriorityChip priority={t.priority} /> <span className="muted">{t.robotId || ''}</span>{' '}
                                  <TaskChips sim={sim} task={t} />
                                </div>
                              ))
                            ) : (
                              <span className="muted">Không có chi tiết.</span>
                            )}
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  )
                })}
            </tbody>
          </table>
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (DispatchHistoryLive.jsx)
export function DispatchHistoryPage() {
  return USE_MOCK ? <DispatchHistorySim /> : <DispatchHistoryLive />
}

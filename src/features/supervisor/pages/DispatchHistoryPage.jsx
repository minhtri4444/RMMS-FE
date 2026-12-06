import { Fragment, useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { Loading, Resource } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { USE_MOCK } from '../../../services/api/apiClient'

const today = () => new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' })

// Các nhiệm vụ của một lô: chip trạng thái như TaskChips
function BatchTasks({ id }) {
  const { data } = useResource('plans.detail', { id })
  if (!data) return <Loading />
  if (!data.tasks.length) return <span className="muted">Không có chi tiết.</span>
  return data.tasks.map((t) => (
    <div key={t.id} className="actions" style={{ padding: '3px 0' }}>
      <span className="mono">{t.id}</span> {t.destName} <PriorityChip priority={t.priority} /> <span className="muted">{t.robotId || ''}</span>{' '}
      {t.chips.map((c, i) => (
        <Fragment key={i}>
          {i > 0 && ' '}
          <Chip tone={c.tone} plain={c.plain} title={c.title || undefined}>
            {c.text}
          </Chip>
        </Fragment>
      ))}
    </div>
  ))
}

// planHistory() / pgHist() của engine. Backend thật có lô của các ngày trước: lô không thuộc hôm nay ghi thêm ngày.
export function DispatchHistoryPage() {
  const [open, setOpen] = useState(null)
  const state = useResource('plans.history', { pageSize: 100 })
  usePolling(state.reload, 3000)
  const now = today()

  return (
    <>
      <PageHeader screen="dispatchHistory">Mọi lần phát lệnh: ai phát, lúc nào, nguồn kế hoạch (AI hay dự phòng), có chỉnh tay không, kết quả.</PageHeader>
      <Resource state={state}>
        {(data) => (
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
                {data.items.map((b) => (
                  <Fragment key={b.id}>
                    <tr className="click" onClick={() => setOpen(open === b.id ? null : b.id)}>
                      <td className="mono">{b.id}</td>
                      <td className="num">{!USE_MOCK && b.date && b.date !== now ? `${b.date} ${b.time}` : b.time}</td>
                      <td>{b.by}</td>
                      <td className="num">{b.tasks}</td>
                      <td className="num">{b.trips}</td>
                      <td>{b.source === 'AI' ? <Chip tone="accent">AI</Chip> : <Chip tone="warn">Dự phòng</Chip>}</td>
                      <td className="num">{b.adjust}</td>
                      <td className="num">
                        {b.distance} m <span className="muted">/ {b.baseDistance}</span>
                      </td>
                      <td>{b.result}</td>
                    </tr>
                    {open === b.id && (
                      <tr>
                        <td colSpan="9" style={{ background: 'var(--surface-2)' }}>
                          <BatchTasks id={b.id} />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
    </>
  )
}

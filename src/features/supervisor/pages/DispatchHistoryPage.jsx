import { Fragment, useState } from 'react'
import { ChevronDown, ChevronRight, Cpu, Route, Send } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading, Resource } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { USE_MOCK } from '../../../services/api/apiClient'
import { fnum, pctS } from '../../../utils/format'

const today = () => new Date().toLocaleDateString('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', day: '2-digit', month: '2-digit' })

// Các nhiệm vụ của một lô: chip trạng thái như TaskChips
function BatchTasks({ id }) {
  const { data } = useResource('plans.detail', { id })
  if (!data) return <Loading />
  if (!data.tasks.length) return <span className="muted">Không có chi tiết.</span>
  return (
    <div className="batch-detail">
      {data.tasks.map((t) => (
        <div key={t.id} className="batch-task-row">
          <span className="mono">{t.id}</span>
          <b>{t.destName}</b>
          <PriorityChip priority={t.priority} />
          {t.robotId && <span className="chip plain">{t.robotId}</span>}
          <span className="batch-task-chips">
            {t.chips.map((c, i) => (
              <Chip key={i} tone={c.tone} plain={c.plain} title={c.title || undefined}>
                {c.text}
              </Chip>
            ))}
          </span>
        </div>
      ))}
    </div>
  )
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
        {(data) => {
          const items = data.items || []
          const totalBatches = items.length
          const aiCount = items.filter((b) => b.source === 'AI').length
          const totalDist = items.reduce((s, b) => s + (Number(b.distance) || 0), 0)
          const totalBase = items.reduce((s, b) => s + (Number(b.baseDistance) || 0), 0)
          const savedM = Math.max(0, totalBase - totalDist)
          const savedRatio = totalBase > 0 ? savedM / totalBase : null
          const aiRatio = totalBatches > 0 ? aiCount / totalBatches : null

          return (
            <>
              <div className="kpis">
                <Kpi
                  icon={Send}
                  tone="accent"
                  label="Tổng lô đã phát"
                  value={fnum(totalBatches)}
                  sub={`${fnum(items.reduce((s, b) => s + (Number(b.tasks) || 0), 0))} nhiệm vụ · ${fnum(items.reduce((s, b) => s + (Number(b.trips) || 0), 0))} chuyến`}
                />
                <Kpi
                  icon={Cpu}
                  tone={aiRatio == null || aiRatio >= 0.8 ? 'ok' : 'warn'}
                  label="Tỉ lệ kế hoạch AI"
                  value={aiRatio == null ? '—' : pctS(aiRatio)}
                  sub={`${aiCount}/${totalBatches} lô dùng AI · ${totalBatches - aiCount} dự phòng`}
                  meter={aiRatio == null ? null : aiRatio * 100}
                  meterClass={aiRatio == null || aiRatio >= 0.8 ? 'ok' : 'warn'}
                />
                <Kpi
                  icon={Route}
                  tone={savedM > 0 ? 'ok' : 'accent'}
                  label="Tiết kiệm quãng đường"
                  value={savedRatio == null ? '—' : pctS(savedRatio)}
                  sub={savedM > 0 ? `giảm ${fnum(savedM)} m so với xếp tuần tự` : 'chưa có chênh lệch'}
                />
              </div>

              <section className="card">
                <div className="ch-head" style={{ marginBottom: 12 }}>
                  <div>
                    <h2>Danh sách lô điều phối ({totalBatches})</h2>
                    <p>Bấm vào từng dòng để xem chi tiết các nhiệm vụ trong lô.</p>
                  </div>
                </div>
                <div className="tbl-wrap">
                  <table>
                    <thead>
                      <tr>
                        <th style={{ width: 28 }} aria-label="Mở rộng" />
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
                      {items.map((b) => {
                        const isOpen = open === b.id
                        const pctSave = b.baseDistance > 0 && b.baseDistance > b.distance ? Math.round(((b.baseDistance - b.distance) / b.baseDistance) * 100) : 0
                        return (
                          <Fragment key={b.id}>
                            <tr className={`click${isOpen ? ' sel' : ''}`} onClick={() => setOpen(isOpen ? null : b.id)}>
                              <td className="row-chev">{isOpen ? <ChevronDown size={15} /> : <ChevronRight size={15} />}</td>
                              <td className="mono nw">
                                <b>{b.id}</b>
                              </td>
                              <td className="num nw">{!USE_MOCK && b.date && b.date !== now ? `${b.date} ${b.time}` : b.time}</td>
                              <td className="nw">{b.by}</td>
                              <td className="num">{b.tasks}</td>
                              <td className="num">{b.trips}</td>
                              <td>{b.source === 'AI' ? <Chip tone="accent">AI</Chip> : <Chip tone="warn">Dự phòng</Chip>}</td>
                              <td className="num">{b.adjust}</td>
                              <td className="num nw">
                                <b>{b.distance} m</b> <span className="muted">/ {b.baseDistance}</span>{' '}
                                {pctSave > 0 && <Chip tone="ok" plain>-{pctSave}%</Chip>}
                              </td>
                              <td>{b.result}</td>
                            </tr>
                            {isOpen && (
                              <tr>
                                <td colSpan="10" style={{ padding: '10px 14px', background: 'color-mix(in srgb, var(--surface-2) 60%, var(--surface))' }}>
                                  <BatchTasks id={b.id} />
                                </td>
                              </tr>
                            )}
                          </Fragment>
                        )
                      })}
                      {!items.length && (
                        <tr>
                          <td colSpan="10" className="muted">Chưa có lô điều phối nào.</td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>
            </>
          )
        }}
      </Resource>
    </>
  )
}

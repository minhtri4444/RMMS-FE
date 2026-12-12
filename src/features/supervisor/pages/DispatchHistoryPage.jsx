import { useState } from 'react'
import { ChevronLeft, ChevronRight, Cpu, Route, Send } from 'lucide-react'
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

const PAGE = 12

// planHistory() / pgHist() của engine. Backend thật có lô của các ngày trước: lô không thuộc hôm nay ghi thêm ngày.
// Nhiều lô: danh sách gọn có phân trang bên trái, chi tiết lô đang chọn ở khung bên phải (góp ý review 1:1).
export function DispatchHistoryPage() {
  const [open, setOpen] = useState(null)
  const [page, setPage] = useState(0)
  const [source, setSource] = useState('ALL')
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
          const filtered = source === 'ALL' ? items : items.filter((b) => (source === 'AI') === (b.source === 'AI'))
          const pages = Math.max(1, Math.ceil(filtered.length / PAGE))
          const shown = filtered.slice(Math.min(page, pages - 1) * PAGE, (Math.min(page, pages - 1) + 1) * PAGE)
          const sel = items.find((b) => b.id === open) || shown[0] || null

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

              <div className="hist-split">
                <section className="card hist-list">
                  <div className="ch-head" style={{ marginBottom: 10 }}>
                    <div>
                      <h2>Danh sách lô ({filtered.length}{items.length >= 100 ? ', 100 lô gần nhất' : ''})</h2>
                      <p>Bấm một lô để xem chi tiết ở khung bên phải.</p>
                    </div>
                    <div className="hist-seg" role="group" aria-label="Lọc theo nguồn">
                      {[['ALL', 'Tất cả'], ['AI', 'AI'], ['FALLBACK', 'Dự phòng']].map(([k, label]) => (
                        <button key={k} type="button" className={`btn sm${source === k ? ' pri' : ''}`} onClick={() => { setSource(k); setPage(0) }}>
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="tbl-wrap">
                    <table className="compact">
                      <thead>
                        <tr>
                          <th>Lô</th>
                          <th>Phát lệnh</th>
                          <th>NV · chuyến</th>
                          <th>Nguồn</th>
                          <th>Kết quả</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shown.map((b) => (
                          <tr key={b.id} className={`click${sel?.id === b.id ? ' sel' : ''}`} onClick={() => setOpen(b.id)}>
                            <td className="mono nw"><b>{b.id}</b></td>
                            <td className="num nw">{!USE_MOCK && b.date && b.date !== now ? `${b.date} ${b.time}` : b.time}</td>
                            <td className="num nw">{b.tasks} · {b.trips}</td>
                            <td>{b.source === 'AI' ? <Chip tone="accent">AI</Chip> : <Chip tone="warn">Dự phòng</Chip>}</td>
                            <td className="ellipsis" title={b.result}>{b.result}</td>
                          </tr>
                        ))}
                        {!filtered.length && (
                          <tr>
                            <td colSpan="5" className="muted">Chưa có lô điều phối nào.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                  {pages > 1 && (
                    <div className="pager">
                      <button type="button" className="btn sm" disabled={page === 0} onClick={() => setPage(page - 1)} aria-label="Trang trước">
                        <ChevronLeft size={14} />
                      </button>
                      <span className="muted">Trang {page + 1}/{pages}</span>
                      <button type="button" className="btn sm" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} aria-label="Trang sau">
                        <ChevronRight size={14} />
                      </button>
                    </div>
                  )}
                </section>

                <aside className="card hist-detail">
                  {sel ? (
                    <>
                      <h2 className="mono">{sel.id}</h2>
                      <dl className="hist-kv">
                        <dt>Phát lệnh</dt><dd>{sel.date && sel.date !== now ? `${sel.date} ${sel.time}` : sel.time} · {sel.by}</dd>
                        <dt>Nguồn</dt><dd>{sel.source === 'AI' ? 'AI Scheduler' : 'Dự phòng (luật cố định)'}</dd>
                        <dt>Nhiệm vụ / chuyến</dt><dd>{sel.tasks} nhiệm vụ · {sel.trips} chuyến</dd>
                        <dt>Chỉnh tay</dt><dd>{sel.adjust}</dd>
                        <dt>Quãng đường</dt><dd><b>{sel.distance} m</b> <span className="muted">/ xếp tuần tự {sel.baseDistance} m</span></dd>
                        <dt>Kết quả</dt><dd>{sel.result}</dd>
                      </dl>
                      <h3 style={{ margin: '14px 0 8px', fontSize: 13 }}>Nhiệm vụ trong lô</h3>
                      <BatchTasks id={sel.id} />
                    </>
                  ) : (
                    <p className="muted">Chọn một lô để xem chi tiết.</p>
                  )}
                </aside>
              </div>
            </>
          )
        }}
      </Resource>
    </>
  )
}

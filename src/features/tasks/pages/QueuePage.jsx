import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { AlertCircle, Clock, History, PlayCircle, Sparkles, XCircle } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { selectRole } from '../../auth/authSlice'
import { ROLES } from '../../../constants/roles'
import { SCREENS } from '../../../constants/navigation'
import { formatDuration } from '../../../utils/format'
import { CancelTaskModal, EditTaskModal } from '../components/TaskModals'

function RowActions({ task, onEdit, onCancel, onRedeliver }) {
  const can = (a) => task.actions.includes(a)
  if (can('EDIT'))
    return (
      <div className="t-act">
        <button type="button" className="btn sm" onClick={onEdit}>Sửa</button>
        <button type="button" className="btn sm danger" onClick={onCancel}>Huỷ</button>
      </div>
    )
  if (task.status === 'DELIVERY_FAILED') {
    if (task.onboard) return <span className="muted" style={{ fontSize: 12 }}>Đang mang về điểm lấy</span>
    return (
      <div className="t-act">
        {task.failCount >= 2 && (
          <Chip tone="warn" plain title="Đã thất bại 2 lần, không tự giao lại">
            2 lần lỗi
          </Chip>
        )}
        <button type="button" className="btn sm pri" onClick={onRedeliver}>Giao lại</button>
        <button type="button" className="btn sm danger" onClick={onCancel}>Huỷ</button>
      </div>
    )
  }
  return <span className="muted" style={{ fontSize: 12 }}>Đã phát lệnh</span>
}

export function QueuePage() {
  const role = useSelector(selectRole)
  const readOnly = role !== ROLES.OPERATOR
  const run = useCommand()
  const [filter, setFilter] = useState('all')
  const [modal, setModal] = useState(null)
  const queue = useResource('tasks.queue', { filter })

  return (
    <>
      <PageHeader
        screen="queue"
        actions={
          <>
            <Link className="btn" to={SCREENS.taskHistory.path}>
              <History size={15} />
              Lịch sử
            </Link>
            {!readOnly && (
              <Link className="btn pri" to={SCREENS.dispatch.path}>
                <Sparkles size={15} />
                Điều phối ({queue.data?.pendingCount ?? 0})
              </Link>
            )}
          </>
        }
      >
        {readOnly
          ? 'Danh sách nhiệm vụ đang chờ, đang chạy và giao không thành công (chế độ chỉ xem).'
          : 'Đơn Khẩn luôn đứng đầu, còn lại tự sắp xếp theo điểm ưu tiên (mức ưu tiên, hạn giao và thời gian chờ). Chỉ sửa hoặc huỷ được khi chưa phát lệnh.'}
      </PageHeader>

      <Resource state={queue}>
        {(q) => (
          <>
            {readOnly && (
              <div className="kpis">
                <Kpi icon={Clock} label="Chờ điều phối" value={q.stats.waiting} sub={q.stats.waiting ? `lâu nhất ${formatDuration(q.stats.oldestWaitSeconds)}` : 'không có đơn chờ'} />
                <Kpi icon={PlayCircle} label="Đang chạy" value={q.stats.running} sub="đã giao cho robot" />
                <Kpi icon={AlertCircle} label="Quá hạn" value={q.stats.overdue} sub={q.stats.overdue ? 'chưa hoàn thành' : 'đúng tiến độ'} color={q.stats.overdue ? 'var(--crit)' : undefined} />
                <Kpi icon={XCircle} label="Giao thất bại" value={q.stats.failedOpen} sub="chờ xử lý lại" />
              </div>
            )}

            <div className="tabs">
              {q.filters.map((f) => (
                <button key={f.key} type="button" className={f.key === filter ? 'on' : ''} onClick={() => setFilter(f.key)}>
                  {f.label}
                  <span className="tab-n">{f.count}</span>
                </button>
              ))}
            </div>

            <div className="card tbl-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Nhiệm vụ</th>
                    <th>Nội dung &amp; Khoa nhận</th>
                    <th title="Điểm ưu tiên tự tính từ mức ưu tiên, hạn giao, thời gian chờ và số lần giao lại">Ưu tiên</th>
                    <th>Hạn / Đã chờ</th>
                    <th>Trạng thái</th>
                    {!readOnly && <th style={{ textAlign: 'right' }}>Thao tác</th>}
                  </tr>
                </thead>
                <tbody>
                  {q.items.map((t) => (
                    <tr key={t.id}>
                      <td className="nw">
                        <b className="mono">{t.id}</b>
                        <div className="mono muted" style={{ fontSize: 11.5 }}>
                          {t.requestCode || '—'}
                          {t.parts > 1 ? ` · ${t.part}/${t.parts}` : ''}
                        </div>
                      </td>
                      <td>
                        <div><b>{t.itemText}</b></div>
                        <div className="muted" style={{ fontSize: 12.5 }}>
                          → {t.departmentName} · {t.floor}
                        </div>
                      </td>
                      <td
                        className="nw"
                        title={t.score ? `Điểm ưu tiên ${t.score.total}: Mức ${t.score.level} + hạn ${t.score.deadline} + chờ ${t.score.wait}${t.score.requeue ? ` + giao lại ${t.score.requeue}` : ''}` : 'Chưa xếp điểm ưu tiên'}
                      >
                        <PriorityChip priority={t.priority} />
                        {t.score && (
                          <div className="muted num" style={{ fontSize: 12, marginTop: 3 }}>
                            Điểm: <b style={{ color: 'var(--fg)' }}>{t.score.total}</b>
                          </div>
                        )}
                      </td>
                      <td className="num nw">
                        <div>
                          {t.deadlineText || t.deadline || '—'} {t.late && <Chip tone="crit" plain>trễ</Chip>}
                        </div>
                        {t.status !== 'DELIVERY_FAILED' && (
                          <div className="muted" style={{ fontSize: 12 }}>
                            chờ {formatDuration(t.waitedSeconds)}
                          </div>
                        )}
                      </td>
                      <td>
                        <Chip tone={t.statusTone}>{t.statusLabel}</Chip>
                        {t.robotId && (
                          <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>
                            {t.robotId}
                            {t.slot ? ` · ngăn ${t.slot}` : ''}
                          </div>
                        )}
                        {t.failReason && <div className="muted" style={{ fontSize: 12, marginTop: 2 }}>{t.failReason}</div>}
                      </td>
                      {!readOnly && (
                        <td className="nw">
                          <RowActions
                            task={t}
                            onEdit={() => setModal({ kind: 'edit', task: t })}
                            onCancel={() => setModal({ kind: 'cancel', task: t })}
                            onRedeliver={() => run('tasks.redeliver', { id: t.id }).catch(() => {})}
                          />
                        </td>
                      )}
                    </tr>
                  ))}
                  {!q.items.length && (
                    <tr>
                      <td colSpan="10">
                        <div className="empty">Không có nhiệm vụ nào trong mục này.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Resource>

      {modal?.kind === 'edit' && <EditTaskModal task={modal.task} onClose={() => setModal(null)} />}
      {modal?.kind === 'cancel' && <CancelTaskModal task={modal.task} onClose={() => setModal(null)} />}
    </>
  )
}

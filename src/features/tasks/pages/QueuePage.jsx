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
          : 'Nhiệm vụ tự sắp xếp theo điểm ưu tiên (mức ưu tiên, hạn giao và thời gian chờ). Chỉ sửa hoặc huỷ được khi chưa phát lệnh.'}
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
                    <th>Yêu cầu</th>
                    <th>Món hàng</th>
                    <th>Giao tới</th>
                    <th>Ưu tiên</th>
                    <th>Điểm</th>
                    <th>Hạn</th>
                    <th>Đã chờ</th>
                    <th>Trạng thái</th>
                    {!readOnly && <th />}
                  </tr>
                </thead>
                <tbody>
                  {q.items.map((t) => (
                    <tr key={t.id}>
                      <td className="mono nw">{t.id}</td>
                      <td className="mono muted nw">
                        {t.requestCode || '—'}
                        {t.parts > 1 && <div style={{ fontSize: 11 }}>{t.part}/{t.parts}</div>}
                      </td>
                      <td>{t.itemText}</td>
                      <td>
                        {t.departmentName}
                        <div className="muted" style={{ fontSize: 12 }}>{t.floor}</div>
                      </td>
                      <td>
                        <PriorityChip priority={t.priority} />
                      </td>
                      <td
                        className="num"
                        title={t.score ? `Mức ${t.score.level} + hạn ${t.score.deadline} + chờ ${t.score.wait}${t.score.requeue ? ` + giao lại ${t.score.requeue}` : ''}` : undefined}
                      >
                        <b>{t.score ? t.score.total : '—'}</b>
                      </td>
                      <td className="num nw">
                        {t.deadline || '—'} {t.late && <Chip tone="crit" plain>trễ</Chip>}
                      </td>
                      <td className="num muted nw">{formatDuration(t.waitedSeconds)}</td>
                      <td>
                        <Chip tone={t.statusTone}>{t.statusLabel}</Chip>
                        {t.robotId && (
                          <span className="muted" style={{ fontSize: 12 }}>
                            {' '}
                            {t.robotId}
                            {t.slot ? ` · ngăn ${t.slot}` : ''}
                          </span>
                        )}
                        {t.failReason && <div className="muted" style={{ fontSize: 12 }}>{t.failReason}</div>}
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

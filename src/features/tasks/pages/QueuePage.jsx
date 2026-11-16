import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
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
      <>
        <button type="button" className="btn sm" onClick={onEdit}>Sửa</button>{' '}
        <button type="button" className="btn sm danger" onClick={onCancel}>Huỷ</button>
      </>
    )
  if (task.status === 'DELIVERY_FAILED') {
    if (task.onboard) return <span className="muted" style={{ fontSize: 12 }}>Robot đang mang hàng về điểm lấy</span>
    return (
      <>
        {task.failCount >= 2 && (
          <Chip tone="warn" plain wrap style={{ marginBottom: 4 }}>
            Đã thất bại 2 lần, không tự giao lại
          </Chip>
        )}
        <button type="button" className="btn sm pri" onClick={onRedeliver}>Giao lại</button>{' '}
        <button type="button" className="btn sm danger" onClick={onCancel}>Huỷ</button>
      </>
    )
  }
  return <span className="muted" style={{ fontSize: 12 }}>Đã phát lệnh</span>
}

export function QueuePage() {
  const role = useSelector(selectRole)
  const readOnly = role !== ROLES.OPERATOR
  const run = useCommand()
  const [filter, setFilter] = useState('all')
  const [modal, setModal] = useState(null) // { kind: 'edit' | 'cancel', task }
  const queue = useResource('tasks.queue', { filter })

  return (
    <>
      <PageHeader
        screen="queue"
        actions={
          !readOnly && (
            <Link className="btn pri" to={SCREENS.dispatch.path}>
              Điều phối {queue.data?.pendingCount ?? 0} nhiệm vụ
            </Link>
          )
        }
      >
        {readOnly
          ? 'Nhiệm vụ đang chờ, đang chạy và đơn giao không thành công. Bạn đang xem ở chế độ chỉ xem.'
          : 'Sắp theo điểm ưu tiên: mức ưu tiên, hạn giao và thời gian chờ. Chỉ sửa hoặc huỷ được khi chưa phát lệnh (C4). Đơn giao không thành công: khi hàng đã về điểm lấy, chọn giao lại hoặc huỷ (A1).'}
      </PageHeader>

      <Resource state={queue}>
        {(q) => (
          <>
            {readOnly && (
              <div className="kpis">
                <Kpi label="Đang chờ điều phối" value={q.stats.waiting} sub={q.stats.waiting ? `lâu nhất ${formatDuration(q.stats.oldestWaitSeconds)}` : 'không có đơn chờ'} />
                <Kpi label="Đang chạy" value={q.stats.running} sub="đã giao cho robot" />
                <Kpi label="Quá hạn" value={q.stats.overdue} sub={q.stats.overdue ? 'chưa xong mà đã quá hạn' : 'không có đơn trễ'} color={q.stats.overdue ? 'var(--crit)' : undefined} />
                <Kpi label="Giao không thành công" value={q.stats.failedOpen} sub="chờ Operator giao lại hoặc huỷ" />
              </div>
            )}

            <div className="tabs">
              {q.filters.map((f) => (
                <button key={f.key} type="button" className={f.key === filter ? 'on' : ''} onClick={() => setFilter(f.key)}>
                  {f.label} <span className="muted">{f.count}</span>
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
                        {t.parts > 1 && (
                          <div style={{ fontSize: 11 }}>
                            phần {t.part}/{t.parts}
                          </div>
                        )}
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
                        title={t.score ? `Mức ưu tiên ${t.score.level} + hạn ${t.score.deadline} + chờ ${t.score.wait}${t.score.requeue ? ` + giao lại ${t.score.requeue}` : ''}` : undefined}
                      >
                        <b>{t.score ? t.score.total : '—'}</b>
                      </td>
                      <td className="num">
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
                        <td className="nw" style={{ textAlign: 'right' }}>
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
                        <div className="empty">Không có nhiệm vụ nào.</div>
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
            <p className="muted" style={{ fontSize: 12.5 }}>
              Nhiệm vụ đã xong hoặc đã huỷ nằm ở <Link to={SCREENS.taskHistory.path}>Lịch sử nhiệm vụ</Link>. Không có robot rảnh thì nhiệm vụ nằm chờ ở đây và điểm ưu
              tiên tăng dần theo thời gian chờ (C5).
            </p>
          </>
        )}
      </Resource>

      {modal?.kind === 'edit' && <EditTaskModal task={modal.task} onClose={() => setModal(null)} />}
      {modal?.kind === 'cancel' && <CancelTaskModal task={modal.task} onClose={() => setModal(null)} />}
    </>
  )
}

import { useState } from 'react'
import { useSelector } from 'react-redux'
import { RotateCcw } from 'lucide-react'
import { Modal } from '../../../components/ui/Modal'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { selectRole } from '../../auth/authSlice'
import { ROLES } from '../../../constants/roles'
import { cleanUiText } from '../../../utils/format'

// mInfoModal() của engine
export function TaskInfoModal({ task: t, onClose }) {
  const role = useSelector(selectRole)
  const run = useCommand()
  const [busy, setBusy] = useState(false)
  const timeline = useResource('tasks.timeline', { id: t.id }).data?.items || []
  const canRedeliver = role === ROLES.OPERATOR && t.status === 'DELIVERY_FAILED' && !t.onboard

  const redeliver = async () => {
    setBusy(true)
    try {
      await run('tasks.redeliver', { id: t.id })
      onClose()
    } catch {
      setBusy(false)
    }
  }

  return (
    <Modal title={`${t.id} · ${t.itemText}`} onClose={onClose}>
      <div className="actions">
        <Chip tone={t.statusTone} title={t.failReason || undefined}>
          {t.statusLabel}
        </Chip>
        <PriorityChip priority={t.priority} />
        {t.requestCode && (
          <span className="mono muted">
            {t.requestCode}
            {t.parts > 1 ? ` · phần ${t.part}/${t.parts}` : ''}
          </span>
        )}
      </div>
      <div className="tbl-wrap">
        <table>
          <tbody>
            <tr>
              <td className="muted">Lấy tại</td>
              <td>{t.pickupName || '—'}</td>
            </tr>
            <tr>
              <td className="muted">Giao tới</td>
              <td>
                {t.departmentName || t.department} · {t.floor}
              </td>
            </tr>
            <tr>
              <td className="muted">Robot · ngăn</td>
              <td>
                {t.robotId || '—'}
                {t.slot ? ' · ngăn ' + t.slot : ''}
              </td>
            </tr>
            {t.deadline && (
              <tr>
                <td className="muted">Hạn giao</td>
                <td>{t.deadlineText || t.deadline}</td>
              </tr>
            )}
            {t.userNote && (
              <tr>
                <td className="muted">Ghi chú</td>
                <td>{t.userNote}</td>
              </tr>
            )}
            {t.failReason && (
              <tr>
                <td className="muted">Lý do giao không thành công</td>
                <td>{cleanUiText(t.failReason)}</td>
              </tr>
            )}
            {t.cancelReason && (
              <tr>
                <td className="muted">Lý do huỷ</td>
                <td>{cleanUiText(t.cancelReason)}</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <h2 style={{ fontSize: 14, margin: '4px 0 0' }}>Các lần đổi trạng thái</h2>
      <div className="seq">
        {timeline.map((e, i) => (
          <div key={i} className="s tl">
            <span className="mono muted">{e.t}</span>
            <span>
              <b>{cleanUiText(e.text)}</b>
              {e.detail && <span className="muted"> · {cleanUiText(e.detail)}</span>}
            </span>
          </div>
        ))}
      </div>
      <div className="actions" style={{ justifyContent: 'flex-end' }}>
        {canRedeliver && (
          <button type="button" className="btn pri" disabled={busy} onClick={redeliver}>
            <RotateCcw size={14} />
            {busy ? 'Đang đưa lại hàng chờ…' : 'Giao lại'}
          </button>
        )}
        <button type="button" className="btn" onClick={onClose}>
          Đóng
        </button>
      </div>
    </Modal>
  )
}

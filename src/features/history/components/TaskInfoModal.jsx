import { Modal } from '../../../components/ui/Modal'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'

// mInfoModal() của engine
export function TaskInfoModal({ task: t, onClose }) {
  const timeline = useResource('tasks.timeline', { id: t.id }).data?.items || []
  return (
    <Modal title={`${t.id} · ${t.itemText}`} onClose={onClose}>
      <div className="actions">
        <Chip tone={t.statusTone} title={t.status + (t.failReason ? ' · ' + t.failReason : '')}>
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
                <td>{t.deadline}</td>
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
                <td>{t.failReason}</td>
              </tr>
            )}
            {t.cancelReason && (
              <tr>
                <td className="muted">Lý do huỷ</td>
                <td>{t.cancelReason}</td>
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
              <b>{e.text}</b>
              {e.detail && <span className="muted"> · {e.detail}</span>}
            </span>
          </div>
        ))}
      </div>
      <div className="actions" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn" onClick={onClose}>
          Đóng
        </button>
      </div>
    </Modal>
  )
}

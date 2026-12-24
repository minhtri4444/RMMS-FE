import { useState } from 'react'
import { Modal, ModalFooter } from '../../../components/ui/Modal'

// Robot mất mạng vẫn chạy và giao tiếp nên hệ thống không biết hàng đang ở đâu.
// Trước khi coi robot là hỏng, Operator tới xem rồi trả lời; đơn được ghi theo câu trả lời này.
export function CargoModal({ incident: i, onClose, onConfirm }) {
  const { pickupName, canBeAtPickup, tasks } = i.decision.cargoCheck
  const [cargo, setCargo] = useState(canBeAtPickup ? '' : 'ONBOARD')
  const [ticked, setTicked] = useState([])
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const received = tasks.map((t) => t.id).filter((id) => ticked.includes(id))
  const left = tasks.length - received.length
  const toggle = (id) => setTicked((ids) => (ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]))
  const submit = async () => {
    setBusy(true)
    try {
      await onConfirm(cargo === 'ONBOARD' ? { cargo, received } : { cargo })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal title={`Hàng đang ở đâu? — ${i.id}`} onClose={onClose}>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        Hệ thống không có tin mới từ {i.robotLabel} nên không tự biết. Tới chỗ robot xem các ngăn, gọi khoa, rồi chọn đúng như đang thấy.
      </p>
      {canBeAtPickup && (
        <label className="f">
          Robot đã lấy hàng chưa?
          <select value={cargo} onChange={(e) => setCargo(e.target.value)}>
            <option value="" disabled>
              Chọn…
            </option>
            <option value="PICKUP">Chưa, hàng còn ở {pickupName || 'điểm lấy hàng'}</option>
            <option value="ONBOARD">Rồi, robot đã lấy hàng</option>
          </select>
        </label>
      )}
      {cargo === 'ONBOARD' && (
        <fieldset style={{ border: 0, margin: 0, padding: 0, display: 'grid', gap: 8 }}>
          <legend className="muted" style={{ fontSize: 13, fontWeight: 500, padding: 0, marginBottom: 6 }}>
            Đánh dấu khoa đã nhận hàng:
          </legend>
          {tasks.map((t) => (
            <label key={t.id} style={{ display: 'flex', gap: 8, alignItems: 'center', cursor: 'pointer' }}>
              <input type="checkbox" checked={ticked.includes(t.id)} onChange={() => toggle(t.id)} />
              <span>
                <b>{t.departmentName}</b>
                {t.itemName ? ` · ${t.itemName} × ${t.quantity} ${t.unit || ''}` : ''} <span className="mono muted">{t.id}</span>
                {t.slot ? <span className="muted"> · ngăn {t.slot}</span> : null}
              </span>
            </label>
          ))}
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            {left ? `Còn ${left} đơn trong robot: hệ thống sẽ đề xuất cử người lấy ra giao tay.` : 'Robot hết hàng: không cần cử người giao tay.'}
          </p>
        </fieldset>
      )}
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Coi như robot hỏng" closeLabel="Quay lại" busy={busy} disabled={!cargo} />
    </Modal>
  )
}

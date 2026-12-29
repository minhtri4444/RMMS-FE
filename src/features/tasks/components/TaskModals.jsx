import { useState } from 'react'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useCommand } from '../../../hooks/useCommand'
import { PRIORITIES, PRIORITY_LABEL } from '../../../constants/roles'

// Sửa nhiệm vụ: chỉ khi chưa phát lệnh (C4)
export function EditTaskModal({ task, onClose }) {
  const run = useCommand()
  const [form, setForm] = useState({ quantity: task.quantity ?? '', priority: task.priority, deadline: task.deadline || '', note: task.userNote || '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await run('tasks.update', { id: task.id, ...form, quantity: Number(form.quantity) }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={`Sửa ${task.id}`} onClose={onClose}>
      <p className="muted" style={{ margin: '-6px 0 0' }}>
        {task.itemText} → {task.departmentName} · chỉ sửa được khi chưa phát lệnh cho robot.
      </p>
      <div className="form">
        {task.capPerSlot != null && (
          <label className="f">
            Số lượng (tối đa {task.capPerSlot} {task.unit}/ngăn)
            <input type="number" min="1" max={task.capPerSlot} value={form.quantity} onChange={set('quantity')} />
          </label>
        )}
        <label className="f">
          Ưu tiên
          <select value={form.priority} onChange={set('priority')}>
            {PRIORITIES.map((p) => (
              <option key={p} value={p}>
                {PRIORITY_LABEL[p]}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          Hạn giao
          <input type="time" value={form.deadline} onChange={set('deadline')} />
          {task.deadlineText && task.deadlineText !== task.deadline && form.deadline === task.deadline && <span className="muted" style={{ fontSize: 12 }}>Hiện là {task.deadlineText}</span>}
        </label>
        <label className="f" style={{ gridColumn: '1/-1' }}>
          Ghi chú
          <input value={form.note} onChange={set('note')} />
        </label>
      </div>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Lưu" busy={busy} />
    </Modal>
  )
}

export function CancelTaskModal({ task, onClose }) {
  const run = useCommand()
  const failed = task.status === 'DELIVERY_FAILED'
  const [reason, setReason] = useState(failed ? 'Khoa báo không cần nữa' : 'Operator tạo nhầm')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async () => {
    setBusy(true)
    try {
      await run('tasks.cancel', { id: task.id, reason }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={`Huỷ ${task.id}?`} onClose={onClose}>
      <p className="muted" style={{ margin: '-6px 0 0' }}>
        {task.itemText} → {task.departmentName}.{' '}
        {failed ? 'Hàng đã về điểm lấy; huỷ khi khoa báo không cần nữa.' : 'Chỉ huỷ được khi chưa phát lệnh cho robot.'}
      </p>
      <label className="f">
        Lý do
        <input value={reason} onChange={(e) => setReason(e.target.value)} />
      </label>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Huỷ nhiệm vụ" closeLabel="Không huỷ" busy={busy} danger />
    </Modal>
  )
}

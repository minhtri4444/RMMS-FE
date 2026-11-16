import { useState } from 'react'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useCommand } from '../../../hooks/useCommand'
import { useResource } from '../../../hooks/useResource'
import { ROLES, ROLE_LABEL } from '../../../constants/roles'

// Thêm hoặc sửa tài khoản. Chỉ có một Administrator cố định nên không chọn được vai trò này cho tài khoản khác.
export function UserFormModal({ user, onClose, onCreated }) {
  const run = useCommand()
  const floors = useResource('floors').data?.items || []
  const edit = !!user
  const [form, setForm] = useState({
    fullName: user?.fullName || '',
    username: user?.username || '',
    role: user?.role || ROLES.OPERATOR,
    floor: user?.floor || '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const roleLocked = edit && (user.isMe || user.fixed)
  const roles = [ROLES.OPERATOR, ROLES.SUPERVISOR, ...(edit && user.role === ROLES.ADMIN ? [ROLES.ADMIN] : [])]
  const floor = form.floor || floors[0]?.code || ''

  const submit = async () => {
    setBusy(true)
    setError('')
    const body = { fullName: form.fullName, role: form.role, floor: form.role === ROLES.OPERATOR ? floor : null }
    try {
      if (edit) {
        await run('users.update', { id: user.id, ...body }, { silent: true })
        onClose()
      } else {
        const res = await run('users.create', { ...body, username: form.username }, { silent: true })
        onCreated(res)
      }
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={edit ? 'Sửa người dùng' : 'Thêm người dùng'} onClose={onClose}>
      <div className="form">
        <label className="f">
          Họ tên
          <input value={form.fullName} onChange={set('fullName')} maxLength={60} placeholder="VD: Võ Minh Tâm" />
        </label>
        <label className="f">
          Tên đăng nhập{edit ? ' (không đổi)' : ''}
          <input value={form.username} onChange={set('username')} readOnly={edit} maxLength={32} placeholder="VD: Operator4" autoComplete="off" />
        </label>
        <label className="f">
          Vai trò
          <select value={form.role} onChange={set('role')} disabled={roleLocked}>
            {roles.map((r) => (
              <option key={r} value={r}>
                {ROLE_LABEL[r]}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          Tầng phụ trách (chỉ Operator)
          <select value={floor} onChange={set('floor')} disabled={form.role !== ROLES.OPERATOR}>
            {floors.map((f) => (
              <option key={f.code} value={f.code}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
        Mỗi Operator chỉ thấy và điều phối tầng được gán. Supervisor và Administrator thấy mọi tầng.
      </p>
      {roleLocked && (
        <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
          {user.isMe ? 'Đây là tài khoản bạn đang đăng nhập nên không tự đổi vai trò được.' : 'Đây là tài khoản Administrator cố định của hệ thống nên không đổi vai trò được.'}
        </p>
      )}
      {!edit && (
        <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
          Sau khi bấm Thêm, hệ thống tự sinh mật khẩu tạm và hiện một lần. Người dùng phải đổi mật khẩu ở lần đăng nhập đầu.
        </p>
      )}
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel={edit ? 'Lưu' : 'Thêm'} busy={busy} />
    </Modal>
  )
}

// Mật khẩu tạm chỉ hiện một lần, ngay sau khi tạo tài khoản hoặc đặt lại mật khẩu
export function TempPasswordModal({ result, reason, onClose }) {
  const [copied, setCopied] = useState(false)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(result.tempPassword)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <Modal title={`${reason === 'reset' ? 'Đã đặt lại mật khẩu' : 'Đã tạo tài khoản'} ${result.user.username}`} onClose={onClose}>
      <p style={{ margin: 0 }}>
        Mật khẩu tạm của {result.user.fullName}, chỉ hiện <b>một lần</b>:
      </p>
      <div className="pwbox">{result.tempPassword}</div>
      <p className="muted" style={{ fontSize: 13, margin: 0 }}>
        Đưa tên đăng nhập và mật khẩu tạm này cho người dùng. Lần đăng nhập tới, hệ thống bắt họ đặt mật khẩu riêng trước khi vào làm việc. Nếu làm mất, bấm “Đặt lại
        mật khẩu” để cấp mật khẩu tạm khác.
      </p>
      <div className="actions" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn" onClick={copy}>
          {copied ? 'Đã sao chép' : 'Sao chép'}
        </button>
        <button type="button" className="btn pri" onClick={onClose}>
          Đã ghi lại
        </button>
      </div>
    </Modal>
  )
}

// Hộp xác nhận cho thao tác không hoàn tác được (đặt lại mật khẩu, xoá tài khoản)
export function ConfirmModal({ title, children, confirmLabel, danger, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async () => {
    setBusy(true)
    try {
      await onConfirm()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      {children}
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel={confirmLabel} busy={busy} danger={danger} />
    </Modal>
  )
}

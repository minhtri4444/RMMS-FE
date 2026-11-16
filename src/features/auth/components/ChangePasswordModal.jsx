import { useState } from 'react'
import { useSelector } from 'react-redux'
import { selectAuth } from '../authSlice'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useCommand } from '../../../hooks/useCommand'

export function ChangePasswordModal({ onClose }) {
  const run = useCommand()
  const { passwordRules } = useSelector(selectAuth)
  const [form, setForm] = useState({ current: '', next: '', confirm: '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    if (form.next !== form.confirm) return setError('Hai lần nhập mật khẩu mới không giống nhau')
    setBusy(true)
    setError('')
    try {
      await run('auth.changePassword', { currentPassword: form.current, newPassword: form.next }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Đổi mật khẩu" onClose={onClose}>
      <div className="form" style={{ gridTemplateColumns: '1fr' }}>
        <label className="f">
          Mật khẩu hiện tại
          <input type="password" value={form.current} onChange={set('current')} autoComplete="current-password" />
        </label>
        <label className="f">
          Mật khẩu mới
          <input type="password" value={form.next} onChange={set('next')} autoComplete="new-password" />
        </label>
        <label className="f">
          Nhập lại mật khẩu mới
          <input type="password" value={form.confirm} onChange={set('confirm')} autoComplete="new-password" />
        </label>
      </div>
      <ul className="pwrules">
        {passwordRules.map((r) => (
          <li key={r}>{r}</li>
        ))}
      </ul>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Đổi mật khẩu" busy={busy} />
    </Modal>
  )
}

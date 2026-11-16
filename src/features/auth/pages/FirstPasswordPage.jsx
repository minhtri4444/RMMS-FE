import { useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { authActions, selectAuth } from '../authSlice'
import { AuthLayout } from '../components/AuthLayout'
import { ROLE_LABEL } from '../../../constants/roles'

// Bắt buộc đổi mật khẩu tạm ở lần đăng nhập đầu, và sau mỗi lần Administrator đặt lại
export function FirstPasswordPage() {
  const dispatch = useDispatch()
  const { user, loading, error, firstLoginReason, passwordRules } = useSelector(selectAuth)
  const [newPassword, setNewPassword] = useState('')
  const [confirm, setConfirm] = useState('')

  const submit = (e) => {
    e.preventDefault()
    dispatch(authActions.firstPasswordSubmitted({ newPassword, confirm }))
  }

  return (
    <AuthLayout title="Đặt mật khẩu mới">
      <p style={{ margin: 0 }}>
        Xin chào <b>{user.fullName}</b> ({ROLE_LABEL[user.role]}
        {user.floorName ? ` · ${user.floorName}` : ''}).{' '}
        {firstLoginReason === 'RESET' ? 'Administrator vừa đặt lại mật khẩu của bạn.' : 'Đây là lần đăng nhập đầu bằng mật khẩu tạm do Administrator cấp.'} Hãy đặt
        mật khẩu riêng để tiếp tục.
      </p>
      <form onSubmit={submit} style={{ display: 'contents' }}>
        <label className="f">
          Mật khẩu mới
          <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} autoComplete="new-password" autoFocus />
        </label>
        <label className="f">
          Nhập lại mật khẩu mới
          <input type="password" value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="new-password" />
        </label>
        <ul className="pwrules">
          {passwordRules.map((r) => (
            <li key={r}>{r}</li>
          ))}
        </ul>
        {error && (
          <p className="m-err" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn pri" disabled={loading}>
          {loading ? 'Đang lưu…' : 'Lưu và vào hệ thống'}
        </button>
      </form>
      <button type="button" className="linklike" style={{ fontSize: 13 }} onClick={() => dispatch(authActions.logoutRequested())}>
        Quay lại đăng nhập
      </button>
    </AuthLayout>
  )
}

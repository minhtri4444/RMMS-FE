import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AuthLayout } from '../components/AuthLayout'
import { useCommand } from '../../../hooks/useCommand'

// Web nội bộ không gửi email: yêu cầu đặt lại mật khẩu đi tới Administrator
export function ForgotPasswordPage() {
  const run = useCommand()
  const [username, setUsername] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [sentFor, setSentFor] = useState(null)

  const submit = async (e) => {
    e.preventDefault()
    if (!username.trim()) return setError('Nhập tên đăng nhập')
    setBusy(true)
    setError('')
    try {
      await run('auth.forgotPassword', { username: username.trim(), note: note.trim() }, { silent: true })
      setSentFor(username.trim())
    } catch (err) {
      setError(err.message)
    } finally {
      setBusy(false)
    }
  }

  if (sentFor) {
    return (
      <AuthLayout title="Quên mật khẩu">
        <div className="note ok">
          Đã ghi nhận yêu cầu cho tài khoản <b className="mono">{sentFor}</b>.
        </div>
        <p style={{ margin: 0 }}>
          Nếu tên đăng nhập đúng và tài khoản đang hoạt động, Administrator sẽ thấy yêu cầu này. Hãy gặp hoặc gọi Administrator để nhận mật khẩu tạm; lần đăng
          nhập tới bạn sẽ đặt mật khẩu mới.
        </p>
        <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
          Nếu bạn nhớ lại mật khẩu, cứ đăng nhập như thường; yêu cầu sẽ tự huỷ.
        </p>
        <Link to="/login" className="btn pri" style={{ textAlign: 'center', textDecoration: 'none' }}>
          Quay lại đăng nhập
        </Link>
      </AuthLayout>
    )
  }

  return (
    <AuthLayout title="Quên mật khẩu">
      <p style={{ margin: 0 }}>
        Hệ thống nội bộ không gửi email đặt lại. Nhập tên đăng nhập, yêu cầu sẽ được gửi tới Administrator; Administrator đặt lại và đưa bạn một mật khẩu tạm.
      </p>
      <form onSubmit={submit} style={{ display: 'contents' }}>
        <label className="f">
          Tên đăng nhập
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={32} autoFocus />
        </label>
        <label className="f">
          Ghi chú cho Administrator (không bắt buộc)
          <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="VD: ca sáng, quầy điều phối tầng 2" />
        </label>
        {error && (
          <p className="m-err" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn pri" disabled={busy}>
          {busy ? 'Đang gửi…' : 'Gửi yêu cầu'}
        </button>
      </form>
      <Link to="/login" style={{ fontSize: 13 }}>
        Quay lại đăng nhập
      </Link>
    </AuthLayout>
  )
}

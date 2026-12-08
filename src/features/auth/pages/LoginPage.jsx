import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { LogIn } from 'lucide-react'
import { authActions, selectAuth } from '../authSlice'
import { AuthLayout } from '../components/AuthLayout'
import { USE_MOCK } from '../../../services/api/apiClient'

const DEMO_ACCOUNTS = [
  ['Administrator', 'Admin12345', 'admin123!@'],
  ['Supervisor', 'Supervisor1', 'supervisor123!@'],
  ['Operator T2', 'Operator1', 'operator123!@'],
  ['Operator T3', 'Operator2', 'operator123!@'],
]

export function LoginPage() {
  const dispatch = useDispatch()
  const { loading, error } = useSelector(selectAuth)
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')

  useEffect(() => () => dispatch(authActions.errorCleared()), [dispatch])

  const submit = (e) => {
    e.preventDefault()
    dispatch(authActions.loginRequested({ username, password }))
  }

  return (
    <AuthLayout title="Đăng nhập">
      <form onSubmit={submit} style={{ display: 'contents' }}>
        <label className="f">
          Tên đăng nhập
          <input value={username} onChange={(e) => setUsername(e.target.value)} placeholder="Nhập tên đăng nhập" autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus />
        </label>
        <label className="f">
          Mật khẩu
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
        </label>
        {error && (
          <p className="m-err" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn pri" disabled={loading} style={{ width: '100%', padding: '9px 14px' }}>
          <LogIn size={15} />
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 12.5 }}>
        <Link to="/forgot-password">Quên mật khẩu?</Link>
        <span className="muted">Tài khoản nội bộ do Admin cấp</span>
      </div>
      {USE_MOCK && (
        <>
          <div className="muted" style={{ fontSize: 12, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            Chế độ mô phỏng — chọn nhanh tài khoản:
          </div>
          <div className="tbl-wrap">
            <table className="demoacc">
              <thead>
                <tr>
                  <th>Vai trò</th>
                  <th>Tài khoản</th>
                  <th>Mật khẩu</th>
                </tr>
              </thead>
              <tbody>
                {DEMO_ACCOUNTS.map(([role, u, p]) => (
                  <tr
                    key={u}
                    className="click"
                    onClick={() => {
                      setUsername(u)
                      setPassword(p)
                    }}
                  >
                    <td>{role}</td>
                    <td className="mono">{u}</td>
                    <td className="mono">{p}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </AuthLayout>
  )
}

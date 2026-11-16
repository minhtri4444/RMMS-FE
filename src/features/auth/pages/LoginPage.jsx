import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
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
          <input value={username} onChange={(e) => setUsername(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} autoFocus />
        </label>
        <label className="f">
          Mật khẩu
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoComplete="current-password" />
        </label>
        {error && (
          <p className="m-err" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="btn pri" disabled={loading}>
          {loading ? 'Đang đăng nhập…' : 'Đăng nhập'}
        </button>
      </form>
      <Link to="/forgot-password" style={{ fontSize: 13, alignSelf: 'flex-start' }}>
        Quên mật khẩu?
      </Link>
      <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
        Hệ thống nội bộ, không có đăng ký. Chưa có tài khoản: liên hệ Administrator để được cấp.
      </p>
      {USE_MOCK && (
        <>
          <div className="muted" style={{ fontSize: 12.5, borderTop: '1px solid var(--line)', paddingTop: 12 }}>
            Đang chạy dữ liệu mô phỏng. Bấm một dòng để điền sẵn:
          </div>
          <div className="tbl-wrap">
            <table className="demoacc">
              <thead>
                <tr>
                  <th>Tài khoản mẫu</th>
                  <th>Tên đăng nhập</th>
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

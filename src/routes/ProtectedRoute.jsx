import { useSelector } from 'react-redux'
import { Navigate, useLocation } from 'react-router-dom'
import { selectAuth } from '../features/auth/authSlice'
import { homePath } from '../constants/navigation'

// Chỉ cho vào khi đã đăng nhập; roles: vai trò được mở màn hình này (BR-30)
export function ProtectedRoute({ roles, children }) {
  const { status, user } = useSelector(selectAuth)
  const location = useLocation()

  if (status !== 'authed') return <Navigate to="/login" state={{ from: location }} replace />
  if (roles && !roles.includes(user.role)) return <Navigate to={homePath(user.role)} replace />
  return children
}

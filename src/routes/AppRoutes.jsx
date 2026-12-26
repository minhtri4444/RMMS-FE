import { lazy, Suspense, useEffect } from 'react'
import { useSelector } from 'react-redux'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { ProtectedRoute } from './ProtectedRoute'
import { AppShell } from '../components/layout/AppShell'
import { Loading, LoadError } from '../components/ui/States'
import { SCREENS, homePath } from '../constants/navigation'
import { selectAuth } from '../features/auth/authSlice'
import { setNotifyNavigator } from '../utils/notify'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage'
import { FirstPasswordPage } from '../features/auth/pages/FirstPasswordPage'
import { setSimNavigator } from '../sim/engine'

// Mỗi màn là một file riêng, mở màn nào mới tải màn đó. Không tải được (mất mạng) thì báo tại chỗ, không trắng cả trang.
function ScreenFailed() {
  return <LoadError message="Không tải được màn hình này. Kiểm tra mạng rồi thử lại." onRetry={() => window.location.reload()} />
}

const screen = (load, name) =>
  lazy(() =>
    load().then(
      (file) => ({ default: file[name] }),
      () => ({ default: ScreenFailed }),
    ),
  )

const PAGES = {
  live: screen(() => import('../features/live/pages/LiveMapPage'), 'LiveMapPage'),
  taskNew: screen(() => import('../features/tasks/pages/CreateTaskPage'), 'CreateTaskPage'),
  queue: screen(() => import('../features/tasks/pages/QueuePage'), 'QueuePage'),
  dispatch: screen(() => import('../features/dispatch/pages/DispatchPage'), 'DispatchPage'),
  users: screen(() => import('../features/users/pages/UsersPage'), 'UsersPage'),
  trips: screen(() => import('../features/trips/pages/TripsPage'), 'TripsPage'),
  incidents: screen(() => import('../features/incidents/pages/IncidentsPage'), 'IncidentsPage'),
  schedules: screen(() => import('../features/schedules/pages/SchedulesPage'), 'SchedulesPage'),
  taskHistory: screen(() => import('../features/history/pages/TaskHistoryPage'), 'TaskHistoryPage'),
  charging: screen(() => import('../features/charging/pages/ChargingPage'), 'ChargingPage'),
  robotDetail: screen(() => import('../features/robots/pages/RobotDetailPage'), 'RobotDetailPage'),
  floors: screen(() => import('../features/admin/pages/FloorsPage'), 'FloorsPage'),
  locations: screen(() => import('../features/admin/pages/LocationsPage'), 'LocationsPage'),
  robots: screen(() => import('../features/admin/pages/RobotsPage'), 'RobotsPage'),
  items: screen(() => import('../features/admin/pages/ItemsPage'), 'ItemsPage'),
  config: screen(() => import('../features/admin/pages/ConfigPage'), 'ConfigPage'),
  logs: screen(() => import('../features/admin/pages/LogsPage'), 'LogsPage'),
  mqtt: screen(() => import('../features/admin/pages/MqttPage'), 'MqttPage'),
  dashboard: screen(() => import('../features/supervisor/pages/DashboardPage'), 'DashboardPage'),
  robotPerf: screen(() => import('../features/supervisor/pages/RobotPerformancePage'), 'RobotPerformancePage'),
  opsReport: screen(() => import('../features/supervisor/pages/OperationsReportPage'), 'OperationsReportPage'),
  dispatchHistory: screen(() => import('../features/supervisor/pages/DispatchHistoryPage'), 'DispatchHistoryPage'),
}

// Màn chưa đăng nhập: đã đăng nhập thì về trang chủ của vai trò, đang phải đổi mật khẩu tạm thì sang màn đổi
function GuestOnly({ children }) {
  const { status, user } = useSelector(selectAuth)
  if (status === 'authed') return <Navigate to={homePath(user.role)} replace />
  if (status === 'firstPassword') return <Navigate to="/first-password" replace />
  return children
}

function FirstPasswordOnly({ children }) {
  const { status, user } = useSelector(selectAuth)
  if (status === 'authed') return <Navigate to={homePath(user.role)} replace />
  if (status !== 'firstPassword') return <Navigate to="/login" replace />
  return children
}

function Home() {
  const { user } = useSelector(selectAuth)
  return <Navigate to={homePath(user.role)} replace />
}

export function AppRoutes() {
  const { status } = useSelector(selectAuth)
  const navigate = useNavigate()

  useEffect(() => {
    setNotifyNavigator(navigate)
    setSimNavigator(navigate)
  }, [navigate])

  if (status === 'checking') return <div className="boot">Đang mở RMMS…</div>

  return (
    <Routes>
      <Route path="/login" element={<GuestOnly><LoginPage /></GuestOnly>} />
      <Route path="/forgot-password" element={<GuestOnly><ForgotPasswordPage /></GuestOnly>} />
      <Route path="/first-password" element={<FirstPasswordOnly><FirstPasswordPage /></FirstPasswordOnly>} />

      <Route path="/" element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
        <Route index element={<Home />} />
        {Object.entries(SCREENS).map(([key, sc]) => {
          const Page = PAGES[key]
          if (!Page) return null
          return (
            <Route
              key={key}
              path={sc.path.slice(1)}
              element={<ProtectedRoute roles={sc.roles}><Suspense fallback={<Loading />}><Page /></Suspense></ProtectedRoute>}
            />
          )
        })}
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  )
}

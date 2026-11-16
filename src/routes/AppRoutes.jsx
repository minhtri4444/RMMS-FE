import { useEffect } from 'react'
import { useSelector } from 'react-redux'
import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { ProtectedRoute } from './ProtectedRoute'
import { AppShell } from '../components/layout/AppShell'
import { SCREENS, homePath } from '../constants/navigation'
import { selectAuth } from '../features/auth/authSlice'
import { setNotifyNavigator } from '../utils/notify'
import { LoginPage } from '../features/auth/pages/LoginPage'
import { ForgotPasswordPage } from '../features/auth/pages/ForgotPasswordPage'
import { FirstPasswordPage } from '../features/auth/pages/FirstPasswordPage'
import { LiveMapPage } from '../features/live/pages/LiveMapPage'
import { CreateTaskPage } from '../features/tasks/pages/CreateTaskPage'
import { QueuePage } from '../features/tasks/pages/QueuePage'
import { DispatchPage } from '../features/dispatch/pages/DispatchPage'
import { UsersPage } from '../features/users/pages/UsersPage'
import { TripsPage } from '../features/trips/pages/TripsPage'
import { IncidentsPage } from '../features/incidents/pages/IncidentsPage'
import { SchedulesPage } from '../features/schedules/pages/SchedulesPage'
import { TaskHistoryPage } from '../features/history/pages/TaskHistoryPage'
import { ChargingPage } from '../features/charging/pages/ChargingPage'
import { RobotDetailPage } from '../features/robots/pages/RobotDetailPage'
import { FloorsPage } from '../features/admin/pages/FloorsPage'
import { LocationsPage } from '../features/admin/pages/LocationsPage'
import { RobotsPage } from '../features/admin/pages/RobotsPage'
import { ItemsPage } from '../features/admin/pages/ItemsPage'
import { ConfigPage } from '../features/admin/pages/ConfigPage'
import { LogsPage } from '../features/admin/pages/LogsPage'
import { MqttPage } from '../features/admin/pages/MqttPage'
import { DashboardPage } from '../features/supervisor/pages/DashboardPage'
import { RobotPerformancePage } from '../features/supervisor/pages/RobotPerformancePage'
import { OperationsReportPage } from '../features/supervisor/pages/OperationsReportPage'
import { DispatchHistoryPage } from '../features/supervisor/pages/DispatchHistoryPage'
import { setSimNavigator } from '../sim/engine'

const PAGES = {
  live: LiveMapPage,
  taskNew: CreateTaskPage,
  queue: QueuePage,
  dispatch: DispatchPage,
  users: UsersPage,
  trips: TripsPage,
  incidents: IncidentsPage,
  schedules: SchedulesPage,
  taskHistory: TaskHistoryPage,
  charging: ChargingPage,
  robotDetail: RobotDetailPage,
  floors: FloorsPage,
  locations: LocationsPage,
  robots: RobotsPage,
  items: ItemsPage,
  config: ConfigPage,
  logs: LogsPage,
  mqtt: MqttPage,
  dashboard: DashboardPage,
  robotPerf: RobotPerformancePage,
  opsReport: OperationsReportPage,
  dispatchHistory: DispatchHistoryPage,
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
              element={<ProtectedRoute roles={sc.roles}><Page /></ProtectedRoute>}
            />
          )
        })}
        <Route path="*" element={<Home />} />
      </Route>
    </Routes>
  )
}

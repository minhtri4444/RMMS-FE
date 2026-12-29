import { NavLink } from 'react-router-dom'
import { useSelector } from 'react-redux'
import {
  Activity,
  AlertTriangle,
  BarChart3,
  BatteryCharging,
  CalendarClock,
  ClipboardList,
  Cpu,
  FileBarChart2,
  FileClock,
  History,
  Layers,
  LayoutDashboard,
  ListChecks,
  Map as MapIcon,
  MapPin,
  Package,
  PlusCircle,
  Radio,
  Route,
  SlidersHorizontal,
  Sparkles,
  Users,
} from 'lucide-react'
import { NAV, SCREENS } from '../../constants/navigation'
import { ROLES, ROLE_LABEL } from '../../constants/roles'
import { selectUser } from '../../features/auth/authSlice'
import { useResource } from '../../hooks/useResource'
import { selectRobots } from '../../features/live/liveSlice'
import { BrandLogo } from '../ui/BrandLogo'

const SCREEN_ICON = {
  live: MapIcon,
  taskNew: PlusCircle,
  queue: ListChecks,
  dispatch: Sparkles,
  trips: Route,
  incidents: AlertTriangle,
  schedules: CalendarClock,
  taskHistory: History,
  charging: BatteryCharging,
  dashboard: LayoutDashboard,
  robotPerf: BarChart3,
  opsReport: FileBarChart2,
  dispatchHistory: FileClock,
  logs: ClipboardList,
  floors: Layers,
  locations: MapPin,
  robots: Cpu,
  items: Package,
  config: SlidersHorizontal,
  users: Users,
  mqtt: Radio,
  robotDetail: Activity,
}

const initialsOf = (name) => {
  const parts = String(name || 'U').trim().split(/\s+/)
  return parts.length >= 2 ? (parts[0][0] + parts[parts.length - 1][0]).toUpperCase() : parts[0].slice(0, 2).toUpperCase()
}

// Số nhắc việc cạnh tên màn hình: file bệnh viện chưa mở, kế hoạch chờ phát lệnh, yêu cầu đặt lại mật khẩu, sự cố đang mở
function useBadges(role) {
  const isOp = role === ROLES.OPERATOR
  const files = useResource('hospitalFiles', undefined, { skip: !isOp }).data
  const plan = useResource('plans.current', undefined, { skip: !isOp }).data
  const resets = useResource('users.resetRequests', undefined, { skip: role !== ROLES.ADMIN }).data
  // Sự cố của robot có ngay theo robot trực tiếp; sự cố của hệ thống (AI, broker, lịch) không gắn robot nào nên phải hỏi danh sách
  const open = useResource('incidents', undefined, { skip: role === ROLES.ADMIN }).data?.stats?.open ?? 0
  const incidents = Math.max(open, useSelector(selectRobots).filter((r) => r.incident).length)
  const newFiles = files ? files.items.filter((f) => !f.imported).length : 0
  return {
    incidents: incidents ? { text: incidents } : null,
    taskNew: newFiles ? { text: newFiles } : null,
    dispatch: plan && plan.trips.length ? { text: 'chờ', accent: true } : null,
    users: resets && resets.items.length ? { text: resets.items.length } : null,
  }
}

const OP_STEP_NUM = { taskNew: 1, queue: 2, dispatch: 3, live: 4 }

export function Sidebar() {
  const user = useSelector(selectUser)
  const badges = useBadges(user.role)

  return (
    <aside className="side">
      <div className="brand">
        <BrandLogo size={40} className="brand-logo" />
        <div className="brand-txt">
          <b>
            RMMS<span className="brand-dot">.</span>
          </b>
          <span>MedBot Dispatch</span>
        </div>
      </div>
      <nav>
        {NAV[user.role].map(([group, keys]) => (
          <div key={group}>
            <div className="nav-group">{group}</div>
            <div className="nav">
              {keys.map((k) => {
                const sc = SCREENS[k]
                const b = badges[k]
                const Icon = SCREEN_ICON[k] || Activity
                const stepNum = user.role === ROLES.OPERATOR ? OP_STEP_NUM[k] : null
                return (
                  <NavLink key={k} to={sc.path} className={({ isActive }) => (isActive ? 'on' : '')}>
                    <span className="nav-l">
                      {stepNum ? (
                        <span className="nav-step" aria-hidden="true">{stepNum}</span>
                      ) : (
                        <Icon size={16} strokeWidth={1.9} className="nav-ic" aria-hidden="true" />
                      )}
                      <span>{sc.title}</span>
                    </span>
                    {b && (
                      <span className="badge" style={b.accent ? { background: 'var(--accent)', color: 'var(--accent-fg)' } : undefined}>
                        {b.text}
                      </span>
                    )}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="side-foot">
        <div className="user-card">
          <div className="user-av" aria-hidden="true">
            {initialsOf(user.fullName)}
          </div>
          <div className="user-meta">
            <b>{user.fullName}</b>
            <span>
              {ROLE_LABEL[user.role]}
              {user.floorName ? ` · ${user.floorName}` : ''}
            </span>
          </div>
        </div>
      </div>
    </aside>
  )
}

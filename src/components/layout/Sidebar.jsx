import { NavLink } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { NAV, SCREENS } from '../../constants/navigation'
import { ROLES, ROLE_LABEL } from '../../constants/roles'
import { selectUser } from '../../features/auth/authSlice'
import { useResource } from '../../hooks/useResource'
import { selectRobots } from '../../features/live/liveSlice'

// Số nhắc việc cạnh tên màn hình: file bệnh viện chưa mở, kế hoạch chờ phát lệnh, yêu cầu đặt lại mật khẩu
function useBadges(role) {
  const isOp = role === ROLES.OPERATOR
  const files = useResource('hospitalFiles', undefined, { skip: !isOp }).data
  const plan = useResource('plans.current', undefined, { skip: !isOp }).data
  const resets = useResource('users.resetRequests', undefined, { skip: role !== ROLES.ADMIN }).data
  const incidents = useSelector(selectRobots).filter((r) => r.incident).length
  const newFiles = files ? files.items.filter((f) => !f.imported).length : 0
  return {
    incidents: incidents ? { text: incidents } : null,
    taskNew: newFiles ? { text: newFiles } : null,
    dispatch: plan && plan.trips.length ? { text: 'chờ', accent: true } : null,
    users: resets && resets.items.length ? { text: resets.items.length } : null,
  }
}

export function Sidebar() {
  const user = useSelector(selectUser)
  const badges = useBadges(user.role)

  return (
    <aside className="side">
      <div className="brand">
        <b>RMMS</b>
        <span>Điều phối robot · Bệnh viện mẫu</span>
      </div>
      <nav>
        {NAV[user.role].map(([group, keys]) => (
          <div key={group}>
            <div className="nav-group">{group}</div>
            <div className="nav">
              {keys.map((k) => {
                const sc = SCREENS[k]
                const b = badges[k]
                return (
                  <NavLink key={k} to={sc.path} className={({ isActive }) => (isActive ? 'on' : '')}>
                    <span>{sc.title}</span>
                    {b ? (
                      <span className="badge" style={b.accent ? { background: 'var(--accent)', color: 'var(--accent-fg)' } : undefined}>
                        {b.text}
                      </span>
                    ) : (
                      <span className="code">{sc.code}</span>
                    )}
                  </NavLink>
                )
              })}
            </div>
          </div>
        ))}
      </nav>
      <div className="side-foot">
        <span>
          <b>{user.fullName}</b>
          <br />
          <span className="muted">
            {ROLE_LABEL[user.role]} · {user.floorName || 'mọi tầng'}
          </span>
        </span>
      </div>
    </aside>
  )
}

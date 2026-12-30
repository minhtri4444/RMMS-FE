import { Link, NavLink, useLocation } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { AlertTriangle, ArrowRight, ChevronRight } from 'lucide-react'
import { SCREENS } from '../../constants/navigation'
import { ROLES } from '../../constants/roles'
import { selectUser } from '../../features/auth/authSlice'
import { selectRobots } from '../../features/live/liveSlice'
import { useResource } from '../../hooks/useResource'

// Thanh luồng 4 bước cố định cho Operator: nhìn vào là biết đang ở đâu và bấm bước nào tiếp theo.
export function OperatorFlowBar() {
  const user = useSelector(selectUser)
  const { pathname } = useLocation()
  const isOp = user?.role === ROLES.OPERATOR

  const files = useResource('hospitalFiles', undefined, { skip: !isOp }).data
  const queue = useResource('tasks.queue', { filter: 'wait' }, { skip: !isOp }).data
  const plan = useResource('plans.current', undefined, { skip: !isOp }).data
  const robots = useSelector(selectRobots)

  if (!isOp) return null

  const newFiles = files ? files.items.filter((f) => !f.imported).length : 0
  const pending = queue?.pendingCount ?? 0
  const failedCount = queue?.filters?.find((f) => f.key === 'fail')?.count ?? 0
  const planTrips = plan?.trips?.length ?? 0
  const activeRobots = robots.filter((r) => (!user.floor || r.floor === user.floor) && (r.tripId || ['moving', 'stopped', 'returning'].includes(r.displayState))).length
  const incidentRobots = robots.filter((r) => (!user.floor || r.floor === user.floor) && r.incident)
  const openIncidents = incidentRobots.length
  const firstIncidentId = incidentRobots[0]?.incident?.id
  const incidentHref = firstIncidentId ? `${SCREENS.incidents.path}?id=${encodeURIComponent(firstIncidentId)}` : SCREENS.incidents.path

  // Bước được gợi ý làm tiếp theo theo trạng thái thật
  let nextStep = 'taskNew'
  let cta = { label: 'Tạo nhiệm vụ', to: SCREENS.taskNew.path, tone: 'pri' }
  if (openIncidents > 0) {
    nextStep = 'incidents'
    cta = { label: `Xử lý ${openIncidents} sự cố`, to: incidentHref, tone: 'crit' }
  } else if (planTrips > 0) {
    nextStep = 'dispatch'
    cta = { label: `Phát lệnh (${planTrips})`, to: SCREENS.dispatch.path, tone: 'pri' }
  } else if (pending > 0) {
    nextStep = 'dispatch'
    cta = { label: `Điều phối (${pending})`, to: SCREENS.dispatch.path, tone: 'pri' }
  } else if (failedCount > 0) {
    nextStep = 'queue'
    cta = { label: `Xử lý ${failedCount} đơn giao lỗi`, to: SCREENS.queue.path, tone: 'warn' }
  } else if (newFiles > 0) {
    nextStep = 'taskNew'
    cta = { label: `Mở ${newFiles} file mới`, to: SCREENS.taskNew.path, tone: 'pri' }
  } else if (activeRobots > 0) {
    nextStep = 'live'
    cta = { label: `Theo dõi (${activeRobots})`, to: SCREENS.live.path, tone: 'pri' }
  }

  const queueMeta = [pending > 0 ? `${pending} chờ` : null, failedCount > 0 ? `${failedCount} giao lỗi` : null].filter(Boolean).join(' · ') || 'Trống'
  const onMonitorPage = pathname === SCREENS.live.path || pathname === SCREENS.trips.path || pathname === SCREENS.robotDetail.path

  const steps = [
    {
      key: 'taskNew',
      num: 1,
      title: 'Tạo nhiệm vụ',
      meta: newFiles > 0 ? `${newFiles} file mới` : 'Nhập đơn',
      hasWork: newFiles > 0,
    },
    {
      key: 'queue',
      num: 2,
      title: 'Hàng chờ',
      meta: queueMeta,
      hasWork: pending > 0 || failedCount > 0,
      warn: failedCount > 0,
    },
    {
      key: 'dispatch',
      num: 3,
      title: 'Điều phối',
      meta: planTrips > 0 ? `Chờ phát (${planTrips})` : pending > 0 ? 'Sẵn sàng lập' : 'Chưa có lô',
      hasWork: planTrips > 0 || pending > 0,
    },
    {
      key: 'live',
      num: 4,
      title: 'Bản đồ & Chuyến',
      meta: activeRobots > 0 ? `${activeRobots} đang chạy` : 'Sẵn sàng',
      hasWork: activeRobots > 0,
      active: onMonitorPage,
    },
  ]

  const onCtaPage = pathname === cta.to.split('?')[0] // link sự cố có kèm ?id=…

  return (
    <div className="flowbar" role="navigation" aria-label="Luồng vận hành Operator">
      <div className="flow-steps">
        {steps.map((s, idx) => {
          const sc = SCREENS[s.key]
          const isCurrent = s.active ?? pathname === sc.path
          const isNext = nextStep === s.key && !isCurrent
          return (
            <div key={s.key} className="flow-item">
              {idx > 0 && <ChevronRight size={14} className="flow-arr" aria-hidden="true" />}
              <NavLink
                to={sc.path}
                className={() =>
                  ['flow-step', isCurrent && 'on', isNext && 'next', s.hasWork && 'has', s.warn && 'warn'].filter(Boolean).join(' ')
                }
              >
                <span className="flow-num">{s.num}</span>
                <span className="flow-txt">
                  <b>{s.title}</b>
                  <small style={s.warn ? { color: 'var(--warn)', fontWeight: 600 } : undefined}>{s.meta}</small>
                </span>
              </NavLink>
            </div>
          )
        })}
      </div>

      <div className="flow-cta">
        {openIncidents > 0 && pathname !== SCREENS.incidents.path ? (
          <Link to={incidentHref} className="btn sm flow-btn-crit">
            <AlertTriangle size={14} />
            {openIncidents} sự cố
            <ArrowRight size={13} />
          </Link>
        ) : !onCtaPage ? (
          <Link to={cta.to} className="btn sm pri">
            {cta.label}
            <ArrowRight size={13} />
          </Link>
        ) : null}
      </div>
    </div>
  )
}

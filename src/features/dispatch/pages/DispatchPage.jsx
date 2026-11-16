import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Loading } from '../../../components/ui/States'
import { RobotTag } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { selectRobots } from '../../live/liveSlice'
import { SCREENS } from '../../../constants/navigation'
import { notify } from '../../../utils/notify'
import { PlanView } from '../components/PlanView'
import { PlanHistory } from '../components/PlanHistory'
import { ReleaseModal } from '../components/ReleaseModal'

const SUB =
  'AI Scheduler ghép các đơn cùng điểm lấy vào một chuyến theo số ngăn của robot, ưu tiên kịp hạn rồi mới tới ít đường. Operator xem, chỉnh nếu cần, rồi phát lệnh một lần cho cả kế hoạch.'

// Khi chưa có kế hoạch: mỗi loại việc còn bao nhiêu đơn chờ và bao nhiêu robot rảnh
function Overview({ waiting }) {
  const robots = useSelector(selectRobots)
  const missionTypes = useResource('missionTypes').data
  const robotTypes = useResource('robotTypes').data
  if (!missionTypes || !robotTypes) return null
  return (
    <div className="grid g3">
      {missionTypes.items.filter((m) => m.mode === 'BATCH').map((m) => {
        const rt = robotTypes.items.find((t) => t.code === m.robotType)
        const tasks = waiting.filter((t) => t.type === m.code)
        const idle = robots.filter((r) => r.type === m.robotType && r.status === 'AVAILABLE' && r.isConnected && !r.lowBattery)
        const byFloor = Object.entries(tasks.reduce((a, t) => ({ ...a, [t.floor]: (a[t.floor] || 0) + 1 }), {}))
        return (
          <div key={m.code} className="card">
            <div className="trip-h">
              <h2 style={{ margin: 0 }}>{m.name}</h2>
              <RobotTag color={rt.color} label={rt.code} />
            </div>
            <div className="kpis" style={{ marginTop: 10 }}>
              <Kpi label="Nhiệm vụ chờ" value={tasks.length} sub={byFloor.map(([f, n]) => `${f}: ${n}`).join(' · ')} />
              <Kpi label="Robot rảnh" value={idle.length} sub={`${rt.slots} ngăn mỗi robot`} />
            </div>
          </div>
        )
      })}
    </div>
  )
}

export function DispatchPage() {
  const run = useCommand()
  const navigate = useNavigate()
  const plan = useResource('plans.current')
  const queue = useResource('tasks.queue', { filter: 'wait' })
  const [confirming, setConfirming] = useState(false)
  const [busy, setBusy] = useState(false)

  const quiet = (p) => p.catch(() => {})
  const actions = {
    create: () => quiet(run('plans.create')),
    discard: () => quiet(run('plans.discard')),
    askRelease: () => setConfirming(true),
    moveTask: (taskId, robotId) => quiet(run('plans.moveTask', { taskId, robotId })),
    setPriority: (taskId, priority) => quiet(run('plans.setPriority', { taskId, priority })),
    dropTrip: (robotId) => quiet(run('plans.dropTrip', { robotId })),
  }

  const release = async () => {
    setBusy(true)
    try {
      await run('plans.release')
      setConfirming(false)
      navigate(SCREENS.live.path)
    } catch (err) {
      // PLAN_STALE: backend đã lập lại kế hoạch, ở lại màn này để Operator xem
      setConfirming(false)
      notify(err.message, 'crit')
      plan.reload()
    } finally {
      setBusy(false)
    }
  }

  if (plan.data === undefined || queue.data === undefined) {
    return (
      <>
        <PageHeader screen="dispatch">{SUB}</PageHeader>
        <Loading />
      </>
    )
  }

  const pending = queue.data.pendingCount

  if (!plan.data) {
    return (
      <>
        <PageHeader
          screen="dispatch"
          actions={
            <button type="button" className="btn pri" onClick={actions.create} disabled={!pending}>
              Lập kế hoạch ({pending} nhiệm vụ)
            </button>
          }
        >
          {SUB}
        </PageHeader>
        {!pending && (
          <div className="empty">
            Không có nhiệm vụ chờ điều phối. <Link to={SCREENS.taskNew.path}>Tạo nhiệm vụ</Link> để bắt đầu.
          </div>
        )}
        <Overview waiting={queue.data.items} />
        <PlanHistory open />
      </>
    )
  }

  return (
    <>
      <PageHeader screen="dispatch">{SUB}</PageHeader>
      <PlanView plan={plan.data} canEdit actions={actions} />
      <p className="muted" style={{ fontSize: 12.5, margin: 0 }}>
        Sau khi phát lệnh, chuyến bị khoá; muốn đổi chỉ có thể qua xử lý sự cố (BR-14).
      </p>
      <PlanHistory />
      {confirming && <ReleaseModal plan={plan.data} busy={busy} onClose={() => setConfirming(false)} onConfirm={release} />}
    </>
  )
}

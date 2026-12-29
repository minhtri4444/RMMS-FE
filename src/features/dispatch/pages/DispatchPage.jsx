import { useState } from 'react'
import { useSelector } from 'react-redux'
import { Link, useNavigate } from 'react-router-dom'
import { PlusCircle, Sparkles } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Loading } from '../../../components/ui/States'
import { RobotTag } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { selectRobots } from '../../live/liveSlice'
import { selectUser } from '../../auth/authSlice'
import { SCREENS } from '../../../constants/navigation'
import { notify } from '../../../utils/notify'
import { PlanView } from '../components/PlanView'
import { PlanHistory } from '../components/PlanHistory'
import { ReleaseModal } from '../components/ReleaseModal'
import { missingFrom } from '../missing'

const SUB =
  'AI gom các đơn cùng điểm lấy vào chuyến theo số ngăn robot: đơn Khẩn đi trước, rồi tới giao đúng hạn, rồi giao sớm nhất. Operator xem lại, điều chỉnh nếu cần rồi phát lệnh.'

// Khi chưa có kế hoạch: mỗi loại việc còn bao nhiêu đơn chờ và bao nhiêu robot rảnh
function Overview({ waiting }) {
  const robots = useSelector(selectRobots)
  const missionTypes = useResource('missionTypes').data
  const robotTypes = useResource('robotTypes').data
  if (!missionTypes || !robotTypes) return null
  const batchTypes = missionTypes.items.filter((m) => m.mode === 'BATCH')
  const robotTypeUseCount = batchTypes.reduce((acc, m) => ({ ...acc, [m.robotType]: (acc[m.robotType] || 0) + 1 }), {})
  return (
    <div className="grid g3">
      {batchTypes.map((m) => {
        const rt = robotTypes.items.find((t) => t.code === m.robotType)
        const tasks = waiting.filter((t) => t.type === m.code)
        const idle = robots.filter((r) => r.type === m.robotType && r.status === 'AVAILABLE' && r.isConnected && !r.lowBattery)
        const byFloor = Object.entries(tasks.reduce((a, t) => ({ ...a, [t.floor]: (a[t.floor] || 0) + 1 }), {}))
        const shared = (robotTypeUseCount[m.robotType] || 0) > 1
        return (
          <div key={m.code} className="card">
            <div className="trip-h">
              <h2 style={{ margin: 0 }}>{m.name}</h2>
              <RobotTag color={rt.color} label={rt.name} />
            </div>
            <div className="kpis" style={{ marginTop: 12 }}>
              <Kpi label="Đơn chờ" value={tasks.length} sub={byFloor.map(([f, n]) => `${f}: ${n}`).join(' · ') || 'trống'} />
              <Kpi
                label="Robot rảnh"
                value={idle.length}
                sub={shared ? `${rt.slots} ngăn/xe · dùng chung ${rt.name}` : `${rt.slots} ngăn / xe`}
              />
            </div>
          </div>
        )
      })}
    </div>
  )
}

// Bản đồ tầng đang bảo trì có thể còn đổi: không lập kế hoạch, không phát chuyến (backend: 409 FLOOR_MAINTENANCE)
function PausedNote() {
  return (
    <div className="note warn" style={{ marginBottom: 12 }}>
      <span>
        <b>Tầng đang bảo trì</b>, chưa lập kế hoạch và chưa phát chuyến được. Nhiệm vụ vẫn nằm ở Hàng chờ; chuyến đang chạy vẫn đi nốt.
      </span>
    </div>
  )
}

export function DispatchPage() {
  const run = useCommand()
  const navigate = useNavigate()
  const plan = useResource('plans.current')
  const queue = useResource('tasks.queue', { filter: 'wait' })
  const floor = useSelector(selectUser)?.floor
  const floors = useResource('floors').data
  const paused = (floors?.items.find((f) => f.code === floor)?.mode ?? 'NORMAL') !== 'NORMAL'
  const [confirming, setConfirming] = useState(null) // bản kế hoạch đang hỏi lại: phát đúng bản này, không phát bản soạn sau đó
  const [busy, setBusy] = useState(false)

  // Kèm phiên bản đang xem. Kế hoạch đã đổi (robot vừa rảnh, người khác sửa) thì tải bản mới để Operator xem lại.
  const change = (name, args) =>
    run(name, { ...args, version: plan.data?.version }).catch((err) => {
      if (err.code === 'PLAN_CHANGED') plan.reload()
    })
  const actions = {
    create: () => run('plans.create').catch(() => {}),
    discard: () => change('plans.discard'),
    askRelease: () => setConfirming(plan.data),
    moveTask: (taskId, robotId) => change('plans.moveTask', { taskId, robotId }),
    setPriority: (taskId, priority) => change('plans.setPriority', { taskId, priority }),
    dropTrip: (robotId) => change('plans.dropTrip', { robotId }),
  }

  const release = async () => {
    setBusy(true)
    try {
      await run('plans.release', { version: confirming.version })
      setConfirming(null)
      navigate(SCREENS.live.path)
    } catch (err) {
      setConfirming(null)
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
            <button type="button" className="btn pri" onClick={actions.create} disabled={!pending || paused}>
              <Sparkles size={15} />
              Lập kế hoạch ({pending})
            </button>
          }
        >
          {SUB}
        </PageHeader>
        {paused && <PausedNote />}
        {!pending && (
          <div className="empty">
            <span>Không có nhiệm vụ chờ điều phối.</span>
            <Link className="btn sm pri" to={SCREENS.taskNew.path}>
              <PlusCircle size={14} />
              Tạo nhiệm vụ
            </Link>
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
      {paused && <PausedNote />}
      <PlanView plan={plan.data} missing={missingFrom(plan.data, queue.data.items)} canEdit paused={paused} actions={actions} />
      <PlanHistory />
      {confirming && (
        <ReleaseModal plan={confirming} missing={missingFrom(confirming, queue.data.items)} busy={busy} onClose={() => setConfirming(null)} onConfirm={release} />
      )}
    </>
  )
}

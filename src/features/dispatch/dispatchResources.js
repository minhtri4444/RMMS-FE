import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { dispatchService } from './dispatchService'

defineResource('plans.current', { fetch: dispatchService.currentPlan, tags: ['plan'] })
defineResource('plans.history', { fetch: (p) => dispatchService.history(p), tags: ['plans'] })

// các lệnh chỉnh kế hoạch đều trả về kế hoạch đã tính lại
defineCommand('plans.create', { run: dispatchService.createPlan, patch: 'plans.current' })
defineCommand('plans.moveTask', { run: ({ taskId, robotId }) => dispatchService.moveTask(taskId, robotId), patch: 'plans.current' })
defineCommand('plans.setPriority', {
  run: ({ taskId, priority }) => dispatchService.setPriority(taskId, priority),
  patch: 'plans.current',
  success: 'Đã đổi ưu tiên, AI tính lại thứ tự trong chuyến',
  invalidates: ['tasks'],
})
defineCommand('plans.dropTrip', {
  run: ({ robotId }) => dispatchService.dropTrip(robotId),
  patch: 'plans.current',
  success: (_r, a) => `Đã bỏ chuyến của ${a.robotId}, các nhiệm vụ chuyển sang chờ chuyến sau`,
})
defineCommand('plans.discard', {
  run: dispatchService.discardPlan,
  success: 'Đã bỏ kế hoạch. Nhiệm vụ vẫn ở hàng chờ.',
  invalidates: ['plan'],
})
defineCommand('plans.release', {
  run: dispatchService.release,
  success: (r) => `Đã phát lệnh ${r.batch.id}: ${r.batch.trips} chuyến`,
  invalidates: ['plan', 'plans', 'tasks'],
  silentError: true, // PLAN_STALE: màn Điều phối tự hiện kế hoạch mới
})

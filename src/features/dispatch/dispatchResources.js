import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { dispatchService } from './dispatchService'

defineResource('plans.current', { fetch: dispatchService.currentPlan, tags: ['plan'] })
defineResource('plans.history', { fetch: (p) => dispatchService.history(p), tags: ['plans'] })

// các lệnh chỉnh kế hoạch đều trả về kế hoạch đã tính lại; version = bản Operator đang xem
defineCommand('plans.create', { run: dispatchService.createPlan, patch: 'plans.current' })
defineCommand('plans.moveTask', { run: ({ taskId, robotId, version }) => dispatchService.moveTask(taskId, robotId, version), patch: 'plans.current' })
defineCommand('plans.setPriority', {
  run: ({ taskId, priority, version }) => dispatchService.setPriority(taskId, priority, version),
  patch: 'plans.current',
  success: 'Đã đổi ưu tiên, AI tính lại thứ tự trong chuyến',
  invalidates: ['tasks'],
})
defineCommand('plans.dropTrip', {
  run: ({ robotId, version }) => dispatchService.dropTrip(robotId, version),
  patch: 'plans.current',
  success: (_r, a) => `Đã bỏ chuyến của ${a.robotId}, các nhiệm vụ chuyển sang chờ chuyến sau`,
})
defineCommand('plans.discard', {
  run: ({ version }) => dispatchService.discardPlan(version),
  success: 'Đã bỏ kế hoạch. Nhiệm vụ vẫn ở hàng chờ.',
  invalidates: ['plan'],
})
defineCommand('plans.release', {
  run: ({ version }) => dispatchService.release(version),
  success: (r) => `Đã phát lệnh ${r.batch.id}: ${r.batch.trips} chuyến`,
  invalidates: ['plan', 'plans', 'tasks'],
  silentError: true, // PLAN_STALE, PLAN_CHANGED: màn Điều phối tự hiện kế hoạch mới
})

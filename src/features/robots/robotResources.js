import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { robotService } from './robotService'

defineResource('robots.detail', { fetch: ({ id }) => robotService.detail(id), tags: ['robots', 'trips'] })
defineResource('robots.history', { fetch: ({ id }) => robotService.history(id), tags: ['robots', 'trips', 'incidents'] })

const refresh = ['robots', 'trips', 'charging']
const cmd = (name, run, success) => defineCommand(name, { run: ({ id }) => run(id), invalidates: refresh, success: (_, a) => `${a.id}: ${success}` })
cmd('robots.charge', robotService.charge, 'đã gửi đi sạc')
cmd('robots.maintenance', robotService.maintenance, 'đã đưa vào bảo trì')
cmd('robots.backToService', robotService.backToService, 'đã hoạt động lại')
cmd('robots.suspend', robotService.suspend, 'đã tạm ngưng')
cmd('robots.resume', robotService.resume, 'đã kích hoạt lại')
cmd('robots.remove', robotService.remove, 'đã xoá')

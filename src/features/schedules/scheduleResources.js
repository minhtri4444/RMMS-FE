import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { scheduleService } from './scheduleService'

defineResource('schedules', { fetch: scheduleService.list, tags: ['schedules'] })

const refresh = ['schedules', 'trips', 'robots']
defineCommand('schedules.create', { run: scheduleService.create, invalidates: refresh, success: 'Đã tạo lịch', silentError: true })
defineCommand('schedules.setActive', { run: ({ id, isActive }) => scheduleService.setActive(id, isActive), invalidates: refresh, success: (_, a) => (a.isActive ? 'Đã bật lịch' : 'Đã tắt lịch') })
defineCommand('schedules.run', { run: ({ id }) => scheduleService.run(id), invalidates: refresh, success: 'Đã chạy lịch một lượt' })
defineCommand('schedules.remove', { run: ({ id }) => scheduleService.remove(id), invalidates: refresh, success: 'Đã xoá lịch' })

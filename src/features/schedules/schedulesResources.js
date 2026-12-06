import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { schedulesService } from './schedulesService'

defineResource('schedules', { fetch: schedulesService.list, tags: ['schedules', 'missionTypes', 'robots'] })

defineCommand('schedules.create', { run: schedulesService.create, invalidates: ['schedules', 'logs'] })
defineCommand('schedules.toggle', {
  run: ({ id, active }) => schedulesService.setStatus(id, active),
  invalidates: ['schedules', 'logs'],
})
defineCommand('schedules.run', {
  run: ({ id }) => schedulesService.run(id),
  invalidates: ['schedules', 'tasks', 'trips', 'robots'],
})

import { defineResource } from '../../store/resources'
import { historyService } from './historyService'

defineResource('history.tasks', { fetch: ({ status }) => historyService.tasks(status), tags: ['tasks'] })
defineResource('history.timeline', { fetch: ({ id }) => historyService.timeline(id), tags: ['tasks'] })

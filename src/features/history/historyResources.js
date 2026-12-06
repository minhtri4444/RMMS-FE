import { defineResource } from '../../store/resources'
import { historyService } from './historyService'

defineResource('tasks.history', { fetch: (p) => historyService.list(p?.tab), tags: ['tasks'] })
defineResource('tasks.timeline', { fetch: (p) => historyService.timeline(p.id), tags: ['tasks'] })

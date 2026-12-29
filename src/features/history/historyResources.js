import { defineResource } from '../../store/resources'
import { historyService } from './historyService'

defineResource('tasks.history', { fetch: historyService.list, tags: ['tasks'] })
defineResource('tasks.timeline', { fetch: (p) => historyService.timeline(p.id), tags: ['tasks'] })

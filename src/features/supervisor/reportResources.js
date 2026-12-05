import { defineResource } from '../../store/resources'
import { reportService } from './reportService'

defineResource('dashboard', { fetch: reportService.overview, tags: ['tasks', 'robots', 'incidents', 'trips'] })
defineResource('reports.operations', { fetch: ({ from, to }) => reportService.operations(from, to), tags: ['reports'] })
defineResource('reports.robots', { fetch: ({ from, to, floor }) => reportService.robotPerformance(from, to, floor), tags: ['reports', 'trips', 'incidents'] })
defineResource('plans.released', { fetch: reportService.plans, tags: ['plans'] })
defineResource('plans.detail', { fetch: ({ id }) => reportService.plan(id), tags: ['plans'] })

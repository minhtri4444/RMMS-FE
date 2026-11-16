import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { incidentService } from './incidentService'

defineResource('incidents', { fetch: (p) => incidentService.list(p?.filter), tags: ['incidents'] })
defineResource('incidents.detail', { fetch: ({ id }) => incidentService.detail(id), tags: ['incidents'] })
defineResource('scenarios', { fetch: (p) => incidentService.scenarios(p?.scenario), tags: ['incidents', 'trips', 'tasks'] })

const refresh = ['incidents', 'tasks', 'trips']

defineCommand('incidents.act', { run: ({ id, ...body }) => incidentService.act(id, body), invalidates: refresh })
defineCommand('scenarios.run', { run: ({ scenario, robotId }) => incidentService.runScenario(scenario, robotId), invalidates: [...refresh, 'dev'] })

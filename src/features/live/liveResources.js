import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { liveService } from './liveService'

defineResource('floors', { fetch: liveService.floors, tags: ['floors'] })
defineResource('floors.map', { fetch: ({ floor }) => liveService.floorMap(floor), tags: ['map', 'floors', 'locations'] })
defineResource('events', { fetch: liveService.events, tags: ['events', 'tasks'] })
defineResource('robotTypes', { fetch: liveService.robotTypes, tags: ['robotTypes'] })
defineResource('missionTypes', { fetch: liveService.missionTypes, tags: ['missionTypes'] })
defineResource('config', { fetch: liveService.config, tags: ['config'] })
defineResource('dev.state', { fetch: liveService.devState, tags: ['dev'] })

defineCommand('dev.set', { run: liveService.setDevState, patch: 'dev.state' })

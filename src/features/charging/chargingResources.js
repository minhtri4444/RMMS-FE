import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { chargingService } from './chargingService'

defineResource('charging.stations', { fetch: chargingService.stations, tags: ['charging', 'locations'] })
defineResource('charging.sessions', { fetch: chargingService.sessions, tags: ['charging'] })

defineCommand('charging.ports', {
  run: ({ code, capacity }) => chargingService.setPorts(code, capacity),
  success: 'Đã lưu vị trí',
  invalidates: ['charging', 'locations', 'map'],
})

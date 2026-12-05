import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { chargingService } from './chargingService'

defineResource('charging.stations', { fetch: chargingService.stations, tags: ['charging', 'robots'] })
defineResource('charging.sessions', { fetch: chargingService.sessions, tags: ['charging'] })

defineCommand('charging.setPorts', { run: ({ code, capacity }) => chargingService.setPorts(code, capacity), invalidates: ['charging'], success: 'Đã lưu số cổng sạc' })

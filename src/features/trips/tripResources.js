import { defineResource } from '../../store/resources'
import { tripService } from './tripService'

defineResource('trips', { fetch: tripService.list, tags: ['trips', 'tasks'] })

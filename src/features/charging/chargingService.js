import { api } from '../../services/api/apiClient'

export const chargingService = {
  stations: () => api.get('/charging-stations'),
  sessions: (params) => api.get('/charging-sessions', params),
  setPorts: (code, capacity) => api.patch(`/charging-stations/${code}`, { capacity }),
}

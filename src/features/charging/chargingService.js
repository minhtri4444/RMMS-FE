import { api } from '../../services/api/apiClient'

export const chargingService = {
  stations: () => api.get('/charging-stations'),
  setPorts: (code, capacity) => api.patch(`/charging-stations/${code}`, { capacity }),
}

import { api } from '../../services/api/apiClient'

export const chargingService = {
  stations: () => api.get('/charging-stations', { pageSize: 100 }),
  sessions: () => api.get('/charging-sessions', { pageSize: 30 }),
  // Admin sửa số cổng sạc
  setPorts: (code, capacity) => api.patch(`/charging-stations/${code}`, { capacity }),
}

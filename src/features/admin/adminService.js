import { api } from '../../services/api/apiClient'

export const adminService = {
  locations: (floor) => api.get('/locations', { floor, pageSize: 200 }),
  updateFloor: (code, body) => api.put(`/floors/${code}`, body),
  updateLocation: (code, body) => api.put(`/locations/${code}`, body),
  setLocationActive: (code, active) => api.patch(`/locations/${code}/status`, { active }),
  updateItem: (code, body) => api.put(`/items/${code}`, body),
  setMissionTypeActive: (code, active) => api.patch(`/mission-types/${code}/status`, { active }),
  // GET /config trả tên ngắn của màn hình, PUT nhận tên đầy đủ của backend (docs/06 §1.8)
  saveConfig: (c) =>
    api.put('/config', {
      pickupLoadingSeconds: c.stopProd,
      minDispatchBatteryPercent: c.lowBat,
      scheduleMaxWaitMinutes: c.schedWait,
      heartbeatTimeoutSeconds: c.timeout,
      normalPriorityPoints: c.levels.NORMAL,
      highPriorityPoints: c.levels.HIGH,
      urgentPriorityPoints: c.levels.URGENT,
      schedulerNormalWeight: c.w.NORMAL,
      schedulerHighWeight: c.w.HIGH,
      schedulerUrgentWeight: c.w.URGENT,
      schedulerDistanceBeta: c.beta,
    }),
  logs: (q) => api.get('/logs', { ...q, pageSize: 100 }),
  exportLogs: (q) => api.download('/logs/export', q),
  mqtt: (includeState) => api.get('/dev/mqtt-messages', { includeState }),
}

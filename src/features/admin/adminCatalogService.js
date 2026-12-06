import { api } from '../../services/api/apiClient'

// SC-06 Loại nhiệm vụ & luật, SC-08 Danh mục hàng, SC-07 Nhật ký, Tin nhắn MQTT
export const adminCatalogService = {
  updateItem: (code, body) => api.put(`/items/${code}`, body),
  updateMissionType: (code, body) => api.put(`/mission-types/${code}`, body),
  setMissionTypeActive: (code, active) => api.patch(`/mission-types/${code}/status`, { active }),
  saveConfig: (body) => api.put('/config', body),
  logs: (filter) => api.get('/logs', filter),
  exportLogs: (filter) => api.download('/logs/export', filter),
  mqttMessages: (includeState) => api.get('/dev/mqtt-messages', { includeState }),
}

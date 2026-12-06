import { api } from '../../services/api/apiClient'

// SC-03 Tầng & bản đồ, SC-04 Vị trí
export const adminService = {
  locations: (floor) => api.get('/locations', floor ? { floor } : undefined),
  createFloor: (body) => api.post('/floors', body),
  updateFloor: (code, body) => api.put(`/floors/${code}`, body),
  deleteFloor: (code) => api.delete(`/floors/${code}`),
  mapVersions: (floor) => api.get(`/floors/${floor}/map-versions`),
  uploadMap(floor, file) {
    const form = new FormData()
    form.append('file', file)
    return api.post(`/floors/${floor}/map-versions`, form)
  },
  publishMap: (floor, version) => api.post(`/floors/${floor}/map-versions/${version}/publish`),
  setEdge: (floor, code, body) => api.patch(`/floors/${floor}/edges/${encodeURIComponent(code)}`, body),
  setMaintenance: (floor, enabled) => api.post(`/floors/${floor}/maintenance`, { enabled }),
  createLocation: (body) => api.post('/locations', body),
  updateLocation: (code, body) => api.put(`/locations/${code}`, body),
  deleteLocation: (code) => api.delete(`/locations/${code}`),
}

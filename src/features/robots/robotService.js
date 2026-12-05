import { api } from '../../services/api/apiClient'

// {id} là mã robot (MED-01): backend nhận cả mã lẫn id
export const robotService = {
  detail: (id) => api.get(`/robots/${id}`),
  history: (id) => api.get(`/robots/${id}/history`),
  charge: (id) => api.post(`/robots/${id}/charge`),
  maintenance: (id) => api.post(`/robots/${id}/maintenance`),
  backToService: (id) => api.post(`/robots/${id}/back-to-service`),
  suspend: (id) => api.post(`/robots/${id}/suspend`),
  resume: (id) => api.post(`/robots/${id}/resume`),
  remove: (id) => api.delete(`/robots/${id}`),
}

import { api } from '../../services/api/apiClient'

export const userService = {
  list: (role) => api.get('/users', role ? { role } : undefined),
  create: (body) => api.post('/users', body),
  update: (id, body) => api.put(`/users/${id}`, body),
  setActive: (id, active) => api.patch(`/users/${id}/status`, { active }),
  remove: (id) => api.delete(`/users/${id}`),
  resetPassword: (id) => api.post(`/users/${id}/reset-password`),
  resetRequests: () => api.get('/password-reset-requests'),
  rejectResetRequest: (id) => api.post(`/password-reset-requests/${id}/reject`),
}

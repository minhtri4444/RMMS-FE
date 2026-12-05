import { api } from '../../services/api/apiClient'

export const scheduleService = {
  list: () => api.get('/schedules'),
  create: (body) => api.post('/schedules', body),
  setActive: (id, isActive) => api.patch(`/schedules/${id}/status`, { isActive }),
  // backend bắt buộc Idempotency-Key để bấm hai lần không tạo hai lượt chạy
  run: (id) => api.post(`/schedules/${id}/run`, null, { 'Idempotency-Key': crypto.randomUUID() }),
  remove: (id) => api.delete(`/schedules/${id}`),
}

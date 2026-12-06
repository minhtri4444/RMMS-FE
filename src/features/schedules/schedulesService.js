import { api } from '../../services/api/apiClient'

export const schedulesService = {
  list: () => api.get('/schedules'),
  create: (body) => api.post('/schedules', body),
  update: (id, body) => api.put(`/schedules/${id}`, body),
  setStatus: (id, active) => api.patch(`/schedules/${id}/status`, { active }),
  remove: (id) => api.delete(`/schedules/${id}`),
  // cùng một khoá thì backend trả lại đúng lượt đã chạy, bấm hai lần không sinh hai chuyến
  run: (id) => api.post(`/schedules/${id}/run`, undefined, { headers: { 'Idempotency-Key': crypto.randomUUID() } }),
}

import { api } from '../../services/api/apiClient'

// SC-05 Robot & loại robot, SC-14 Chi tiết robot
export const robotsService = {
  list: () => api.get('/robots'),
  detail: (id) => api.get(`/robots/${encodeURIComponent(id)}`),
  create: (body) => api.post('/robots', body),
  update: (id, body) => api.put(`/robots/${encodeURIComponent(id)}`, body),
  remove: (id) => api.delete(`/robots/${encodeURIComponent(id)}`),
  restore: (id) => api.post(`/robots/${encodeURIComponent(id)}/restore`),
  action: (id, action) => api.post(`/robots/${encodeURIComponent(id)}/${action}`),
  command: (id, command) => api.post(`/robots/${encodeURIComponent(id)}/commands`, { command }), // STOP | RESUME (dừng khẩn)
  simulate: (id, action) => api.post(`/dev/robots/${encodeURIComponent(id)}/simulate`, { action }),
  updateType: (code, body) => api.put(`/robot-types/${code}`, body),
}

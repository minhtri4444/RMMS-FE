import { api } from '../../services/api/apiClient'

export const historyService = {
  // Lịch sử nhiệm vụ (SC-19): GET /tasks lọc theo trạng thái, mới nhất trước
  tasks: (status) => api.get('/tasks', { status, pageSize: 100 }),
  timeline: (id) => api.get(`/tasks/${id}/timeline`),
}

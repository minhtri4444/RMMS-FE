import { api } from '../../services/api/apiClient'

export const historyService = {
  list: (tab) => api.get('/tasks', { view: 'history', ...(tab ? { tab } : {}) }),
  timeline: (id) => api.get(`/tasks/${id}/timeline`),
}

import { api } from '../../services/api/apiClient'

export const historyService = {
  list: ({ tab, q, from, to } = {}) => api.get('/tasks', { view: 'history', tab, q: q || undefined, from, to }),
  timeline: (id) => api.get(`/tasks/${id}/timeline`),
}

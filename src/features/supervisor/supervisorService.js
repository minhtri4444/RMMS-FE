import { api } from '../../services/api/apiClient'

export const supervisorService = {
  dashboard: () => api.get('/dashboard/overview'),
  report: (range) => api.get('/reports/operations', range),
  exportReport: (range, format) => api.download('/reports/operations/export', { ...range, format }),
  performance: (floor) => api.get('/reports/robot-performance', { floor }),
  plan: (id) => api.get(`/plans/${id}`),
}

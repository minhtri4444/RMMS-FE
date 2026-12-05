import { api } from '../../services/api/apiClient'

export const reportService = {
  overview: () => api.get('/dashboard/overview'),
  operations: (from, to) => api.get('/reports/operations', { from, to, groupBy: 'day' }),
  exportOperations: (from, to) => api.download('/reports/operations/export', { from, to, groupBy: 'day', format: 'csv' }),
  robotPerformance: (from, to, floor) => api.get('/reports/robot-performance', { from, to, floor: floor || undefined }),
  plans: () => api.get('/plans'),
  plan: (id) => api.get(`/plans/${id}`),
}

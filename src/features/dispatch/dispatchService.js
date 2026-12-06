import { api } from '../../services/api/apiClient'

export const dispatchService = {
  currentPlan: () => api.get('/plans/current'), // null khi chưa có kế hoạch nháp (backend thật: 204)
  createPlan: () => api.post('/plans'),
  moveTask: (taskId, robotId) => api.patch(`/plans/current/tasks/${taskId}`, { robotId }),
  setPriority: (taskId, priority) => api.patch(`/plans/current/tasks/${taskId}/priority`, { priority }),
  dropTrip: (robotId) => api.delete(`/plans/current/trips/${robotId}`),
  discardPlan: () => api.delete('/plans/current'),
  release: () => api.post('/plans/current/release'),
  history: (params) => api.get('/plans', params),
}

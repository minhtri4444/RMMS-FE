import { api } from '../../services/api/apiClient'

// Phiên bản kế hoạch Operator đang xem. Backend từ chối (409 PLAN_CHANGED) nếu bản nháp đã đổi hoặc đã được soạn lại.
const ifMatch = (version) => (version ? { headers: { 'If-Match': `"${version}"` } } : undefined)

export const dispatchService = {
  currentPlan: () => api.get('/plans/current'), // null khi chưa có kế hoạch nháp (backend thật: 204)
  createPlan: () => api.post('/plans'),
  moveTask: (taskId, robotId, version) => api.patch(`/plans/current/tasks/${taskId}`, { robotId }, ifMatch(version)),
  setPriority: (taskId, priority, version) => api.patch(`/plans/current/tasks/${taskId}/priority`, { priority }, ifMatch(version)),
  dropTrip: (robotId, version) => api.delete(`/plans/current/trips/${robotId}`, ifMatch(version)),
  discardPlan: (version) => api.delete('/plans/current', ifMatch(version)),
  release: (version) => api.post('/plans/current/release', undefined, ifMatch(version)),
  history: (params) => api.get('/plans', params),
}

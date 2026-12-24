import { api } from '../../services/api/apiClient'

export const incidentService = {
  list: (filter) => api.get('/incidents', filter ? { filter } : undefined),
  detail: (id) => api.get(`/incidents/${id}`),
  // body: { action, assignee?, after?, cargo?, received? } — action: ACCEPT, HUMAN, HUMAN_DONE, GO_ON, WAIT_MORE… (mục 9 Danh sách API)
  act: (id, body) => api.post(`/incidents/${id}/actions`, body),
  // chỉ có khi demo: tạo tình huống giả lập
  scenarios: (code) => api.get('/dev/scenarios', code ? { code } : undefined),
  runScenario: (code, robotId) => api.post('/dev/scenarios', { code, robotId }),
}

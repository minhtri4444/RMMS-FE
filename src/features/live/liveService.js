import { api } from '../../services/api/apiClient'

export const liveService = {
  floors: () => api.get('/floors'),
  floorMap: (code) => api.get(`/floors/${code}/map`),
  robots: (floor) => api.get('/robots', floor ? { floor } : undefined),
  events: () => api.get('/events'),
  robotTypes: () => api.get('/robot-types'),
  missionTypes: () => api.get('/mission-types'),
  config: () => api.get('/config'),
  // chỉ có khi chạy mock: điều khiển đồng hồ mô phỏng
  devState: () => api.get('/dev/state'),
  setDevState: (patch) => api.patch('/dev/state', patch),
}

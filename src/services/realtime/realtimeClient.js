import { USE_MOCK, loadMock } from '../api/apiClient'
import { tokenStore } from '../api/tokenStore'

// Kênh realtime của RMMS. Bản thật là SignalR hub /hubs/ops (robot.updated, task.updated, plan.drafted…).
// Giao diện chỉ cần 4 loại tin:
//   robots     { robots, humans }      vị trí, pin, trạng thái robot
//   clock      { time, frozen, speed } đồng hồ hệ thống
//   invalidate { keys: [...] }         nhóm dữ liệu vừa đổi, cần tải lại (tasks, plan, users…)
//   toast      { message, kind, go }   thông báo cho người đang trực
export async function connectRealtime(onMessage) {
  if (USE_MOCK) {
    const server = await loadMock()
    server.setRealtimeToken(tokenStore.get())
    const off = server.bus.on('*', ({ type, payload }) => onMessage(type, payload))
    return () => {
      off()
      server.setRealtimeToken(null)
    }
  }
  // nạp khi cần: bản mock không tải thư viện SignalR
  const { connectSignalr } = await import('./signalrClient')
  return connectSignalr(onMessage)
}

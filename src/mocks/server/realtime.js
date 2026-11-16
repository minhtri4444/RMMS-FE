import { bus } from './bus'

// Báo cho giao diện biết nhóm dữ liệu nào vừa đổi (thay cho các sự kiện SignalR như task.updated, incident.created…)
export function invalidate(...keys) {
  bus.emit('invalidate', { keys })
}

// Gom các thông báo mô phỏng sinh ra trong lúc chạy fn (để trả về cho giao diện trong kết quả request)
export const capture = { list: null }
export function withToasts(fn) {
  capture.list = []
  try {
    const result = fn()
    return { result, messages: capture.list }
  } finally {
    capture.list = null
  }
}

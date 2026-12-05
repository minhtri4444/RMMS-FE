// Nhãn tiếng Việt cho mã trạng thái backend trả về (màn hình bản thật)
export const MISSION_STATUS = {
  PENDING: ['Chờ phát lệnh', 'muted'],
  RESCHEDULED: ['Chờ giao lại', 'warn'],
  ASSIGNED: ['Đã phát lệnh', 'accent'],
  IN_PROGRESS: ['Đang giao', 'accent'],
  COMPLETED: ['Hoàn thành', 'ok'],
  COMPLETED_BY_HUMAN: ['Người giao tay', 'ok'],
  DELIVERY_FAILED: ['Giao không thành công', 'crit'],
  CANCELLED: ['Đã huỷ', 'muted'],
}

export const ROBOT_STATE = {
  AVAILABLE: ['Sẵn sàng', 'ok'],
  ON_TRIP: ['Đang chạy chuyến', 'accent'],
  CHARGING: ['Đang sạc', 'accent'],
  MAINTENANCE: ['Bảo trì', 'warn'],
  ERROR: ['Lỗi', 'crit'],
  INACTIVE: ['Tạm ngưng', 'pause'],
}

export const label = (map, code) => (map[code] ? map[code][0] : code)
export const tone = (map, code) => (map[code] ? map[code][1] : 'muted')

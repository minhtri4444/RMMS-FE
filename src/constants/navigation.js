import { ROLES } from './roles'

const { OPERATOR: OP, SUPERVISOR: SUP, ADMIN } = ROLES

// Mỗi màn hình: mã SC theo tài liệu scope, đường dẫn, vai trò được vào.
// legacy: mã của màn hình này trong lõi mô phỏng (src/legacy/engine.js), dùng khi lõi yêu cầu chuyển màn.
export const SCREENS = {
  live: { code: 'SC-13', title: 'Bản đồ trực tiếp', path: '/live', roles: [OP, SUP], legacy: 'sc13' },
  taskNew: { code: 'SC-10', title: 'Tạo nhiệm vụ', path: '/tasks/new', roles: [OP], legacy: 'sc10' },
  queue: { code: 'SC-12', title: 'Hàng chờ', path: '/tasks/queue', roles: [OP, SUP], legacy: 'sc12' },
  dispatch: { code: 'SC-11', title: 'Điều phối', path: '/dispatch', roles: [OP], legacy: 'sc11' },
  users: { code: 'SC-02', title: 'Người dùng & vai trò', path: '/admin/users', roles: [ADMIN], legacy: 'sc02' },
  trips: { code: 'SC-17', title: 'Chuyến đang chạy', path: '/trips', roles: [OP, SUP], legacy: 'sc17' },
  incidents: { code: 'SC-16', title: 'Cảnh báo & sự cố', path: '/incidents', roles: [OP, SUP], legacy: 'sc16' },
  schedules: { code: 'SC-15', title: 'Lịch định kỳ', path: '/schedules', roles: [OP, SUP], legacy: 'sc15' },
  taskHistory: { code: 'SC-19', title: 'Lịch sử nhiệm vụ', path: '/tasks/history', roles: [OP, SUP], legacy: 'sc19' },
  charging: { code: 'SC-18', title: 'Trạm sạc', path: '/charging', roles: [OP, SUP, ADMIN], legacy: 'sc18' },
  dashboard: { code: 'SC-20', title: 'Tổng quan', path: '/dashboard', roles: [SUP], legacy: 'sc20' },
  robotPerf: { code: 'SC-23', title: 'Hiệu suất robot', path: '/reports/robots', roles: [SUP], legacy: 'sc23' },
  opsReport: { code: 'SC-21', title: 'Báo cáo vận hành', path: '/reports/operations', roles: [SUP], legacy: 'sc21' },
  dispatchHistory: { code: 'SC-22', title: 'Lịch sử điều phối', path: '/dispatch/history', roles: [SUP], legacy: 'sc22' },
  logs: { code: 'SC-07', title: 'Nhật ký hoạt động', path: '/logs', roles: [SUP, ADMIN], legacy: 'sc07' },
  floors: { code: 'SC-03', title: 'Tầng & bản đồ', path: '/admin/floors', roles: [ADMIN], legacy: 'sc03' },
  locations: { code: 'SC-04', title: 'Vị trí & điểm dừng', path: '/admin/locations', roles: [ADMIN], legacy: 'sc04' },
  robots: { code: 'SC-05', title: 'Robot', path: '/admin/robots', roles: [ADMIN], legacy: 'sc05' },
  items: { code: 'SC-08', title: 'Danh mục hàng', path: '/admin/items', roles: [ADMIN], legacy: 'sc08' },
  robotDetail: { code: 'SC-14', title: 'Chi tiết robot', path: '/robots/detail', roles: [OP, SUP], legacy: 'sc14' },
  mqtt: { code: 'DEMO', title: 'Tin nhắn MQTT', path: '/mqtt', roles: [ADMIN], legacy: 'mqtt' },
  config: { code: 'SC-06', title: 'Loại nhiệm vụ & luật', path: '/admin/config', roles: [ADMIN], legacy: 'sc06' },
}

// Đường dẫn Chi tiết robot của một robot (mã robot, ví dụ MED-01)
export const robotDetailPath = (id) => `${SCREENS.robotDetail.path}?id=${encodeURIComponent(id)}`

export const NAV = {
  [OP]: [
    ['Vận hành', ['live', 'taskNew', 'queue', 'dispatch', 'trips', 'incidents']],
    ['Kế hoạch', ['schedules', 'taskHistory', 'charging']],
  ],
  [SUP]: [
    ['Giám sát', ['dashboard', 'live', 'trips', 'queue', 'incidents', 'schedules', 'charging']],
    ['Phân tích', ['robotPerf', 'opsReport', 'dispatchHistory', 'taskHistory']],
    ['Hệ thống', ['logs']],
  ],
  [ADMIN]: [
    ['Thiết lập', ['floors', 'locations', 'robots', 'items', 'config']],
    ['Theo dõi', ['charging']],
    ['Hệ thống', ['users', 'logs', 'mqtt']],
  ],
}

// Màn hình mở đầu sau khi đăng nhập
export const HOME = { [OP]: 'live', [SUP]: 'dashboard', [ADMIN]: 'floors' }

export const pathOfLegacy = (id) => Object.values(SCREENS).find((s) => s.legacy === id)?.path || null

export const homePath = (role) => SCREENS[HOME[role]]?.path || '/login'

import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { adminService } from './adminService'

defineResource('locations.admin', { fetch: (p) => adminService.locations(p?.floor), tags: ['locations', 'floors'] })
defineResource('floors.mapVersions', { fetch: ({ floor }) => adminService.mapVersions(floor), tags: ['map', 'floors'] })

const refresh = ['floors', 'map', 'locations', 'charging']

defineCommand('floors.create', {
  run: adminService.createFloor,
  success: (r) => `Đã thêm ${r.floor.code}${r.copied ? ` với ${r.copied} vị trí` : ''}`,
  invalidates: refresh,
})
defineCommand('floors.update', {
  run: ({ code, ...body }) => adminService.updateFloor(code, body),
  success: (r) => (r.changed ? 'Đã lưu tầng' : 'Không có thay đổi'),
  invalidates: refresh,
})
defineCommand('floors.background', {
  run: ({ code, background }) => adminService.updateFloor(code, { background }),
  success: (r, a) => (a.background && r.changed ? `Đã cập nhật ảnh nền ${a.code}` : null),
  invalidates: refresh,
})
defineCommand('floors.delete', { run: ({ code }) => adminService.deleteFloor(code), success: (_r, a) => `Đã xoá tầng ${a.code}`, invalidates: refresh })
defineCommand('maps.upload', { run: ({ floor, file }) => adminService.uploadMap(floor, file), invalidates: refresh })
defineCommand('maps.publish', {
  run: ({ floor, version }) => adminService.publishMap(floor, version),
  success: (_r, a) => `Đã phát hành bản đồ ${a.floor} bản ${a.version}${a.maintenance ? '. Tầng còn đang bảo trì, bấm “Tắt bảo trì” để chạy lại' : ''}`,
  invalidates: refresh,
})
defineCommand('maps.edge', {
  run: ({ floor, code, blocked, reason }) => adminService.setEdge(floor, code, { blocked, reason }),
  success: (r) => (r.blocked ? `Đã khoá đoạn ${r.code}` : `Đã mở đoạn ${r.code}`),
  invalidates: refresh,
})
defineCommand('floors.maintenance', {
  run: ({ floor, enabled }) => adminService.setMaintenance(floor, enabled),
  success: (r) =>
    r.operationMode === 'NORMAL'
      ? `Tầng ${r.floor} hoạt động lại bình thường`
      : r.operationMode === 'DRAINING'
        ? `Tầng ${r.floor} chờ ${r.activeTripCount} chuyến đang chạy xong rồi bảo trì`
        : `Tầng ${r.floor} đang bảo trì, không phát chuyến mới`,
  invalidates: refresh,
})
defineCommand('locations.create', { run: adminService.createLocation, success: 'Đã thêm vị trí', invalidates: refresh })
defineCommand('locations.update', {
  run: ({ code, ...body }) => adminService.updateLocation(code, body),
  success: (r) => (r.changed ? 'Đã lưu vị trí' : 'Không có thay đổi'),
  invalidates: refresh,
})
defineCommand('locations.delete', { run: ({ code }) => adminService.deleteLocation(code), success: (_r, a) => `Đã xoá ${a.code}`, invalidates: refresh })

import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { saveBlob } from '../../utils/download'
import { adminCatalogService } from './adminCatalogService'

const refresh = ['items', 'missionTypes', 'config', 'robotTypes', 'logs']
const stamp = (d) => `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}-${String(d.getHours()).padStart(2, '0')}${String(d.getMinutes()).padStart(2, '0')}`

// GET /items chỉ trả mặt hàng đang dùng; Admin cần thêm mặt hàng đã tắt để bật lại
defineResource('items.off', { fetch: adminCatalogService.offItems, tags: ['items'] })
defineResource('logs', { fetch: (p) => adminCatalogService.logs(p), tags: ['logs'] })
defineResource('mqtt.messages', { fetch: (p) => adminCatalogService.mqttMessages(!!p?.includeState), tags: ['mqtt'] })

defineCommand('items.create', {
  run: adminCatalogService.createItem,
  success: (r) => `Đã thêm “${r.item.name}”, Operator đặt được ngay`,
  invalidates: refresh,
})
defineCommand('items.toggle', {
  run: ({ code, active }) => adminCatalogService.setItemActive(code, active),
  success: (r) => (r.active ? `Đã bật “${r.item.name}”` : `Đã tắt “${r.item.name}”. Đơn đã tạo vẫn giao bình thường`),
  invalidates: refresh,
})
defineCommand('items.update', {
  run: ({ code, ...body }) => adminCatalogService.updateItem(code, body),
  success: (r) => (r.changed ? 'Đã lưu mặt hàng' : 'Không có thay đổi'),
  invalidates: refresh,
})
defineCommand('missionTypes.update', {
  run: ({ code, ...body }) => adminCatalogService.updateMissionType(code, body),
  success: (r) => (r.changed ? 'Đã lưu loại nhiệm vụ' : 'Không có thay đổi'),
  invalidates: refresh,
})
defineCommand('missionTypes.toggle', {
  run: ({ code, active }) => adminCatalogService.setMissionTypeActive(code, active),
  success: (r) => {
    const name = r.missionType.name
    if (!r.missionType.enabled) return `Đã tắt “${name}”${r.schedules ? `, ${r.schedules} lịch định kỳ sẽ không chạy` : ''}`
    return `Đã bật “${name}”`
  },
  invalidates: refresh,
})
defineCommand('config.save', {
  run: adminCatalogService.saveConfig,
  success: (r) => (r.changed ? 'Đã lưu cấu hình' : 'Không có thay đổi để lưu'),
  invalidates: refresh,
})
defineCommand('logs.export', {
  run: async (filter) => {
    const blob = await adminCatalogService.exportLogs(filter)
    saveBlob(blob, `RMMS_nhat-ky_${stamp(new Date())}.csv`)
  },
  success: 'Đã tải nhật ký (.csv)',
})

import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { adminService } from './adminService'

defineResource('locations', { fetch: ({ floor }) => adminService.locations(floor), tags: ['locations'] })
defineResource('logs', { fetch: (q) => adminService.logs(q), tags: ['logs'] })
defineResource('mqtt', { fetch: ({ includeState }) => adminService.mqtt(includeState), tags: ['mqtt'] })

defineCommand('floors.update', { run: ({ code, ...body }) => adminService.updateFloor(code, body), invalidates: ['floors'], success: 'Đã lưu tầng', silentError: true })
defineCommand('locations.update', { run: ({ code, ...body }) => adminService.updateLocation(code, body), invalidates: ['locations'], success: 'Đã lưu vị trí', silentError: true })
defineCommand('locations.setActive', { run: ({ code, active }) => adminService.setLocationActive(code, active), invalidates: ['locations'], success: (_, a) => (a.active ? 'Đã dùng lại vị trí' : 'Đã ngừng dùng vị trí') })
defineCommand('items.update', { run: ({ code, ...body }) => adminService.updateItem(code, body), invalidates: ['items'], success: 'Đã lưu mặt hàng', silentError: true })
defineCommand('missionTypes.setActive', { run: ({ code, active }) => adminService.setMissionTypeActive(code, active), invalidates: ['missionTypes'], success: (_, a) => (a.active ? 'Đã bật loại nhiệm vụ' : 'Đã tắt loại nhiệm vụ') })
defineCommand('config.save', { run: adminService.saveConfig, invalidates: ['config'], success: 'Đã lưu cấu hình' })

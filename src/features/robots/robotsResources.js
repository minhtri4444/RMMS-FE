import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { robotsService } from './robotsService'

const refresh = ['robots', 'robotTypes', 'floors', 'locations', 'charging', 'events']

defineResource('robots.admin', { fetch: robotsService.list, tags: ['robots'] })
defineResource('robots.detail', { fetch: ({ id }) => robotsService.detail(id), tags: ['robots', 'trips', 'tasks', 'incidents', 'events'] })

defineCommand('robots.create', { run: robotsService.create, success: (r) => `Đã đăng ký ${r.robot.id}, đang chờ kết nối`, invalidates: refresh })
defineCommand('robots.update', {
  run: ({ id, ...body }) => robotsService.update(id, body),
  success: (r) => (r.changed ? `Đã lưu ${r.robot.id}` : 'Không có thay đổi'),
  invalidates: refresh,
})
defineCommand('robots.remove', { run: ({ id }) => robotsService.remove(id), success: (_r, a) => `${a.id} đã ngừng dùng. Cần lại thì bấm “Dùng lại” ở bảng “Robot đã ngừng dùng”.`, invalidates: refresh })
defineCommand('robots.restore', { run: ({ id }) => robotsService.restore(id), success: (_r, a) => `${a.id} đã trở lại đội, đang chờ kết nối`, invalidates: refresh })
defineCommand('robots.suspend', {
  run: ({ id }) => robotsService.action(id, 'suspend'),
  success: (r, a) => (r.pending ? `${a.id} sẽ tạm ngưng sau khi về trạm` : `${a.id} đã tạm ngưng, không nhận việc mới`),
  invalidates: refresh,
})
defineCommand('robots.resume', { run: ({ id }) => robotsService.action(id, 'resume'), success: (_r, a) => `${a.id} đã kích hoạt lại`, invalidates: refresh })
defineCommand('robots.charge', { run: ({ id }) => robotsService.action(id, 'charge'), invalidates: refresh })
defineCommand('robots.maintenance', { run: ({ id }) => robotsService.action(id, 'maintenance'), invalidates: refresh })
defineCommand('robots.backToService', { run: ({ id }) => robotsService.action(id, 'back-to-service'), success: (_r, a) => `${a.id} sẵn sàng nhận chuyến`, invalidates: refresh })
defineCommand('robots.stop', { run: ({ id }) => robotsService.command(id, 'STOP'), success: (_r, a) => `Đã gửi lệnh dừng khẩn tới ${a.id}`, invalidates: refresh })
defineCommand('robots.go', { run: ({ id }) => robotsService.command(id, 'RESUME'), success: (_r, a) => `Đã cho ${a.id} chạy tiếp`, invalidates: refresh })
defineCommand('robots.simulate', { run: ({ id, action }) => robotsService.simulate(id, action), invalidates: [...refresh, 'incidents', 'tasks', 'trips'] })
defineCommand('robotTypes.update', {
  run: ({ code, ...body }) => robotsService.updateType(code, body),
  success: (r) => (r.changed ? 'Đã lưu loại robot' : 'Không có thay đổi'),
  invalidates: refresh,
})

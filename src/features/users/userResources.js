import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { userService } from './userService'

defineResource('users', { fetch: (p) => userService.list(p?.role), tags: ['users'] })
defineResource('users.resetRequests', { fetch: userService.resetRequests, tags: ['users'] })

const refresh = ['users']

defineCommand('users.create', { run: userService.create, invalidates: refresh })
defineCommand('users.update', {
  run: ({ id, ...body }) => userService.update(id, body),
  success: (r) => (r.changed ? `Đã lưu ${r.user.username}` : null),
  invalidates: refresh,
})
defineCommand('users.setActive', {
  run: ({ id, active }) => userService.setActive(id, active),
  success: (r) => (r.user.active ? `Đã mở khoá ${r.user.username}` : `Đã khoá ${r.user.username}`),
  invalidates: refresh,
})
defineCommand('users.remove', { run: ({ id }) => userService.remove(id), success: (_r, a) => `Đã xoá tài khoản ${a.id}`, invalidates: refresh })
defineCommand('users.resetPassword', { run: ({ id }) => userService.resetPassword(id), invalidates: refresh })
defineCommand('users.rejectResetRequest', { run: ({ id }) => userService.rejectResetRequest(id), success: 'Đã từ chối yêu cầu', invalidates: refresh })

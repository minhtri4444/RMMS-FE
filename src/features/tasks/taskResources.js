import { defineResource } from '../../store/resources'
import { defineCommand } from '../../store/commands'
import { taskService } from './taskService'

defineResource('items', { fetch: taskService.items, tags: ['items'] })
defineResource('departments', { fetch: taskService.departments })
defineResource('tasks.queue', { fetch: (p) => taskService.queue(p?.filter), tags: ['tasks'] })
defineResource('imports', { fetch: taskService.imports, tags: ['imports'] })
defineResource('hospitalFiles', { fetch: taskService.hospitalFiles, tags: ['hospitalFiles'] })

defineCommand('tasks.update', {
  run: ({ id, ...body }) => taskService.update(id, body),
  success: (r) => (r.changed ? `Đã sửa ${r.task.id}` : null),
  invalidates: ['tasks', 'plan'],
})
defineCommand('tasks.cancel', {
  run: ({ id, reason }) => taskService.cancel(id, reason),
  success: (r) => `Đã huỷ ${r.task.id}`,
  invalidates: ['tasks', 'plan'],
})
defineCommand('tasks.redeliver', {
  run: ({ id }) => taskService.redeliver(id),
  success: (r) => `${r.task.id} đã về hàng chờ để giao lại`,
  invalidates: ['tasks', 'plan'],
})

defineCommand('requests.preview', { run: taskService.previewRequest })
defineCommand('requests.create', {
  run: taskService.createRequest,
  success: (r) => `Đã tạo ${r.tasks.length} nhiệm vụ (${r.requestCode}), đang ở Hàng chờ`,
  invalidates: ['tasks', 'imports', 'plan'],
})

defineCommand('imports.upload', { run: ({ file }) => taskService.uploadImport(file) })
defineCommand('imports.sample', { run: taskService.sampleImport })
defineCommand('imports.fromHospitalFile', { run: ({ fileId }) => taskService.importHospitalFile(fileId) })
defineCommand('imports.discard', { run: ({ id }) => taskService.discardImport(id) })
defineCommand('imports.commit', {
  run: ({ id, includeImported }) => taskService.commitImport(id, includeImported),
  success: (r) => `Đã tạo ${r.tasks} nhiệm vụ${r.skipped ? `, bỏ qua ${r.skipped} dòng đã nhập trước đó` : ''}. Làm tiếp ở màn Điều phối.`,
  invalidates: ['tasks', 'imports', 'hospitalFiles', 'plan'],
})
defineCommand('imports.template', { run: taskService.template })

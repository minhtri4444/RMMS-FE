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
  invalidates: ['tasks', 'imports'],
})

defineCommand('imports.upload', { run: ({ file }) => taskService.uploadImport(file) })
defineCommand('imports.sample', { run: taskService.sampleImport })
defineCommand('imports.fromHospitalFile', { run: ({ fileId }) => taskService.importHospitalFile(fileId) })
defineCommand('imports.discard', { run: ({ id }) => taskService.discardImport(id) })
defineCommand('imports.commit', {
  run: ({ id }) => taskService.commitImport(id),
  success: (r) => `Đã tạo ${r.tasks} nhiệm vụ. Bấm “Lập kế hoạch” để điều phối.`,
  invalidates: ['tasks', 'imports', 'hospitalFiles'],
})
defineCommand('imports.template', { run: taskService.template })

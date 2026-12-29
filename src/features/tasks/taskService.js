import { api } from '../../services/api/apiClient'

export const taskService = {
  // danh mục để điền form
  items: () => api.get('/items'),
  departments: () => api.get('/locations', { kind: 'DEPT' }),

  // SC-12 hàng chờ
  queue: (filter) => api.get('/tasks/queue', filter ? { filter } : undefined),
  update: (id, body) => api.put(`/tasks/${id}`, body),
  cancel: (id, reason) => api.post(`/tasks/${id}/cancel`, { reason }),
  redeliver: (id) => api.post(`/tasks/${id}/redeliver`),

  // SC-10 đơn lẻ
  previewRequest: (body) => api.post('/requests/preview', body),
  createRequest: ({ key, ...body }) => api.post('/requests', body, { headers: { 'Idempotency-Key': key } }),

  // SC-10 import Excel
  uploadImport(file) {
    const form = new FormData()
    form.append('file', file)
    return api.post('/imports', form)
  },
  sampleImport: () => api.post('/imports/sample'), // chỉ có ở mock
  importHospitalFile: (fileId) => api.post(`/hospital-files/${fileId}/import`),
  // includeImported: tạo lại cả những dòng đã nhập trước đó. Để trống thì backend hỏi (409 IMPORT_DUPLICATE) nếu có dòng như vậy.
  commitImport: (id, includeImported) => api.post(`/imports/${id}/commit`, includeImported === undefined ? undefined : { includeImported }),
  importDraft: (id) => api.get(`/imports/${id}`),
  discardImport: (id) => api.delete(`/imports/${id}`),
  imports: () => api.get('/imports'),
  currentImport: () => api.get('/imports/current'),
  hospitalFiles: () => api.get('/hospital-files'),
  template: () => api.download('/imports/template'),
}

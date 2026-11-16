// Mọi lỗi gọi API được đưa về một dạng: { status, code, message, extra }
export class ApiError extends Error {
  constructor({ status = 0, code = 'UNKNOWN', message = 'Có lỗi xảy ra', extra = null } = {}) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.extra = extra
  }
}

// Backend .NET trả ProblemDetails: { status, title, detail, code, ... }
export function toApiError(err) {
  if (err instanceof ApiError) return err
  if (err && err.response) {
    const d = err.response.data || {}
    return new ApiError({
      status: err.response.status,
      code: d.code || d.title || 'HTTP_' + err.response.status,
      message: d.detail || d.message || d.title || 'Máy chủ từ chối yêu cầu',
      extra: d,
    })
  }
  if (err && typeof err.status === 'number' && err.code) {
    return new ApiError({ status: err.status, code: err.code, message: err.detail || err.message, extra: err.extra })
  }
  if (err && err.request) return new ApiError({ code: 'NETWORK', message: 'Không kết nối được máy chủ RMMS' })
  return new ApiError({ message: (err && err.message) || 'Có lỗi xảy ra' })
}

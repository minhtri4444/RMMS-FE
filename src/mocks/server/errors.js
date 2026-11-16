// Lỗi theo dạng ProblemDetails của ASP.NET: { type, title, status, detail }
export class ApiError extends Error {
  constructor(status, code, detail, extra) {
    super(detail || code)
    this.status = status
    this.code = code
    this.detail = detail || code
    this.extra = extra || null
  }
}

export const bad = (code, detail, extra) => new ApiError(400, code, detail, extra)
export const forbidden = (code, detail) => new ApiError(403, code, detail)
export const notFound = (detail) => new ApiError(404, 'NOT_FOUND', detail || 'Không tìm thấy')
export const conflict = (code, detail, extra) => new ApiError(409, code, detail, extra)

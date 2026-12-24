import { cleanUiText } from '../../utils/format'

// Mọi lỗi gọi API được đưa về một dạng: { status, code, message, extra }. message là câu cho người dùng đọc; so lỗi thì dùng code.
export class ApiError extends Error {
  constructor({ status = 0, code = 'UNKNOWN', message = 'Có lỗi xảy ra', extra = null } = {}) {
    super(cleanUiText(message))
    this.name = 'ApiError'
    this.status = status
    this.code = code
    this.extra = extra
  }
}

// Mã nghiệp vụ nằm ở type; type mặc định của ASP.NET là một URL nên bỏ qua
const codeOf = (d) => (d.type && !/^(https?:|about:)/.test(d.type) ? d.type : d.code)

// Backend .NET trả ProblemDetails: { type, title, status, detail, errors }
export function toApiError(err) {
  if (err instanceof ApiError) return err
  if (err && err.response) {
    const d = err.response.data || {}
    return new ApiError({
      status: err.response.status,
      code: codeOf(d) || 'HTTP_' + err.response.status,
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

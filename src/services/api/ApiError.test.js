import { describe, expect, it } from 'vitest'
import { ApiError, toApiError } from './ApiError'

// Backend .NET trả lỗi theo ProblemDetails: { type, title, status, detail, errors }.
// FE phải đọc đúng mã lỗi (type) và câu báo lỗi (detail) để hiện cho người dùng.
const httpError = (status, data) => ({ response: { status, data } })

describe('toApiError: đọc lỗi từ backend', () => {
  it('lấy mã nghiệp vụ từ type và câu báo lỗi từ detail', () => {
    const err = toApiError(httpError(409, { type: 'PLAN_EMPTY', status: 409, detail: 'Kế hoạch chưa có chuyến nào' }))
    expect(err).toBeInstanceOf(ApiError)
    expect(err.status).toBe(409)
    expect(err.code).toBe('PLAN_EMPTY')
    expect(err.message).toBe('Kế hoạch chưa có chuyến nào')
  })

  it('bỏ qua type dạng URL mặc định của ASP.NET, dùng mã HTTP thay thế', () => {
    const err = toApiError(httpError(400, { type: 'https://tools.ietf.org/html/rfc9110#section-15.5.1', title: 'Bad Request' }))
    expect(err.code).toBe('HTTP_400')
    expect(err.message).toBe('Bad Request')
  })

  it('giữ nguyên danh sách lỗi từng ô nhập (errors) để form hiện dưới ô', () => {
    const data = { type: 'VALIDATION', detail: 'Dữ liệu gửi lên không hợp lệ', errors: { quantity: ['Phải lớn hơn 0'] } }
    expect(toApiError(httpError(400, data)).extra.errors.quantity).toEqual(['Phải lớn hơn 0'])
  })

  it('mất mạng: báo không kết nối được máy chủ', () => {
    const err = toApiError({ request: {} })
    expect(err.code).toBe('NETWORK')
    expect(err.status).toBe(0)
  })

  it('lỗi đã là ApiError thì trả lại nguyên vẹn', () => {
    const original = new ApiError({ status: 403, code: 'FORBIDDEN' })
    expect(toApiError(original)).toBe(original)
  })
})

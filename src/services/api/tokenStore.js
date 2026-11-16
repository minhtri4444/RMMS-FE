// Access token của phiên đăng nhập. Lưu localStorage để tải lại trang không phải đăng nhập lại.
const KEY = 'rmms_token'
let token = null

try {
  token = localStorage.getItem(KEY)
} catch {
  token = null
}

export const tokenStore = {
  get: () => token,
  set(value) {
    token = value || null
    try {
      if (token) localStorage.setItem(KEY, token)
      else localStorage.removeItem(KEY)
    } catch {
      // trình duyệt chặn localStorage: vẫn dùng được trong phiên này
    }
  },
}

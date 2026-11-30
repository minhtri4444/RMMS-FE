import { tokenHandoff } from './tokenHandoff'

// Cặp token của phiên đăng nhập. Lưu localStorage để tải lại trang không phải đăng nhập lại.
const KEY = 'rmms_token'
const REFRESH_KEY = 'rmms_refresh'

function read() {
  try {
    return { access: localStorage.getItem(KEY), refresh: localStorage.getItem(REFRESH_KEY) }
  } catch {
    return { access: null, refresh: null } // trình duyệt chặn localStorage: vẫn dùng được trong phiên này
  }
}

const write = (key, value) => (value ? localStorage.setItem(key, value) : localStorage.removeItem(key))

let { access, refresh } = read()

export const tokenStore = {
  get: () => access,
  getRefresh: () => refresh,
  set(accessToken, refreshToken) {
    access = accessToken || null
    refresh = (access && refreshToken) || null
    if (!access) tokenHandoff.clear()
    try {
      write(KEY, access)
      write(REFRESH_KEY, refresh)
    } catch {
      // như trên
    }
  },
  // cặp token đang lưu, có thể do tab khác vừa đổi
  stored: read,
  // đổi token của riêng tab này, không ghi đè phiên của người khác đang đăng nhập ở tab khác
  setLocal(accessToken, refreshToken) {
    access = accessToken
    refresh = refreshToken
  },
}

// Mã riêng của một lần gửi form. Gửi lại đúng form đó (bấm nhiều lần, mạng rớt giữa chừng) thì mã giữ nguyên và backend trả đơn cũ;
// form đổi nội dung hoặc đã gửi xong thì mã mới.
const newKey = () => globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(36).slice(2)}` // http qua mạng LAN không có randomUUID

export function createFormKey() {
  let last = null
  return {
    of(body) {
      const text = JSON.stringify(body)
      if (last?.text !== text) last = { text, key: newKey() }
      return last.key
    },
    done: () => (last = null),
  }
}

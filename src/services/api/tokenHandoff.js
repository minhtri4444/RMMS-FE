// Chuyển cặp token vừa lấy được sang tab khác. localStorage không dùng được cho việc này: Chrome đồng bộ nó
// giữa các tiến trình có độ trễ, tab sau có thể đọc phải token cũ. IndexedDB thì nhất quán giữa các tab.
const DB = 'rmms-session'
const STORE = 'tokens'
const ID = 'latest'

const done = (req) =>
  new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })

async function run(mode, action) {
  try {
    const open = indexedDB.open(DB, 1)
    open.onupgradeneeded = () => open.result.createObjectStore(STORE)
    const db = await done(open)
    try {
      const tx = db.transaction(STORE, mode)
      const finished = new Promise((resolve, reject) => {
        tx.oncomplete = resolve
        tx.onabort = tx.onerror = () => reject(tx.error)
      })
      const result = await done(action(tx.objectStore(STORE)))
      await finished
      return result
    } finally {
      db.close()
    }
  } catch {
    return null // trình duyệt chặn IndexedDB: chỉ còn dựa vào localStorage
  }
}

export const tokenHandoff = {
  get: () => run('readonly', (s) => s.get(ID)),
  put: (pair) => run('readwrite', (s) => s.put(pair, ID)),
  clear: () => run('readwrite', (s) => s.delete(ID)),
}

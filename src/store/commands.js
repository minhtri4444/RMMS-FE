// Lệnh ghi (POST/PUT/PATCH/DELETE) cũng đi qua saga:
//   màn hình: const run = useCommand(); await run('tasks.cancel', { id, reason })
//   feature khai báo lệnh bằng defineCommand() trong features/<tên>/<tên>Resources.js
import { createAction } from '@reduxjs/toolkit'
import { call, put, takeEvery } from 'redux-saga/effects'
import { resourceActions } from './resources'
import { notify } from '../utils/notify'

const registry = new Map()

/**
 * @param {string} name
 * @param {{
 *   run: (args) => Promise,
 *   success?: string | ((result, args) => string | null),  thông báo khi xong
 *   invalidates?: string[],                               tên resource hoặc tag cần tải lại
 *   patch?: string,                                        resource nhận luôn kết quả trả về
 *   silentError?: boolean                                  màn hình tự hiện lỗi (form, modal)
 * }} def
 */
export function defineCommand(name, def) {
  registry.set(name, def)
}

export const commandRequested = createAction('commands/requested', (name, args, meta) => ({ payload: { name, args }, meta }))

function* handle({ payload: { name, args }, meta }) {
  const def = registry.get(name)
  try {
    if (!def) throw new Error('Chưa khai báo lệnh ' + name)
    const result = yield call(def.run, args)
    if (def.patch) yield put(resourceActions.patched({ name: def.patch, data: result }))
    if (def.invalidates) yield put(resourceActions.invalidated({ tags: def.invalidates }))
    const msg = typeof def.success === 'function' ? def.success(result, args) : def.success
    if (msg) notify(msg)
    // thông báo backend trả kèm kết quả (ví dụ diễn biến khi xử lý sự cố)
    if (Array.isArray(result?.messages)) result.messages.forEach((m) => notify(m.message, m.kind))
    meta?.resolve(result)
  } catch (err) {
    if (!def?.silentError && !meta?.silent) notify(err.message, 'crit')
    meta?.reject(err)
  }
}

export function* commandSaga() {
  yield takeEvery(commandRequested.type, handle)
}

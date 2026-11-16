// Dữ liệu đọc từ API (GET) dùng chung một slice + một saga:
//   màn hình gọi useResource('tasks.queue', { filter }) → dispatch → saga gọi service → lưu vào store.
// Mỗi feature khai báo resource của mình trong features/<tên>/<tên>Resources.js bằng defineResource().
import { createSlice } from '@reduxjs/toolkit'
import { call, put, select, takeEvery } from 'redux-saga/effects'

const registry = new Map()

/**
 * @param {string} name  ví dụ 'tasks.queue'
 * @param {{ fetch: (params) => Promise, tags?: string[] }} def  tags: nhóm dữ liệu realtime làm resource này cũ đi
 */
export function defineResource(name, def) {
  registry.set(name, { tags: [], ...def })
}

export const resourceKey = (name, params) => (params === undefined ? name : name + '?' + JSON.stringify(params))

const slice = createSlice({
  name: 'resources',
  initialState: {},
  reducers: {
    subscribed(state, { payload: { key, name, params } }) {
      const e = state[key] || (state[key] = { name, params, data: undefined, status: 'idle', error: null, watchers: 0 })
      e.watchers += 1
    },
    unsubscribed(state, { payload: { key } }) {
      const e = state[key]
      if (!e) return
      e.watchers -= 1
      if (e.watchers <= 0) delete state[key]
    },
    requested(state, { payload: { key } }) {
      if (state[key] && state[key].data === undefined) state[key].status = 'loading'
    },
    loaded(state, { payload: { key, data } }) {
      if (state[key]) Object.assign(state[key], { data, status: 'ready', error: null })
    },
    failed(state, { payload: { key, error } }) {
      if (state[key]) Object.assign(state[key], { status: 'error', error })
    },
    patched(state, { payload: { name, data } }) {
      // kết quả một lệnh trả luôn dữ liệu mới (ví dụ kế hoạch đã tính lại)
      Object.values(state).forEach((e) => {
        if (e.name === name) Object.assign(e, { data, status: 'ready', error: null })
      })
    },
    invalidated() {},
    cleared: () => ({}),
  },
})

export const resourceActions = slice.actions
export default slice.reducer

function* load(key) {
  const entry = yield select((s) => s.resources[key])
  if (!entry) return
  const def = registry.get(entry.name)
  if (!def) return
  yield put(resourceActions.requested({ key }))
  try {
    const data = yield call(def.fetch, entry.params)
    yield put(resourceActions.loaded({ key, data }))
  } catch (err) {
    yield put(resourceActions.failed({ key, error: err.message }))
  }
}

function* onSubscribed({ payload: { key } }) {
  const entry = yield select((s) => s.resources[key])
  if (entry && entry.watchers === 1) yield call(load, key)
}

function* onInvalidated({ payload: { tags } }) {
  const all = yield select((s) => s.resources)
  for (const [key, entry] of Object.entries(all)) {
    const def = registry.get(entry.name)
    if (def && (tags.includes(entry.name) || def.tags.some((t) => tags.includes(t)))) yield call(load, key)
  }
}

export function* resourceSaga() {
  yield takeEvery(resourceActions.subscribed.type, onSubscribed)
  yield takeEvery(resourceActions.invalidated.type, onInvalidated)
}

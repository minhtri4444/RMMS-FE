import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import createSagaMiddleware from 'redux-saga'
import resources, { defineResource, resourceActions, resourceKey, resourceSaga } from './resources'

// Cơ chế đọc dữ liệu chung của mọi màn hình: màn hình "đăng ký xem" → saga gọi API một lần → lưu store;
// tin realtime báo nhóm dữ liệu đổi → chỉ tải lại những gì đang có người xem và thuộc nhóm đó.
const tick = () => new Promise((r) => setTimeout(r, 0))

function makeStore() {
  const saga = createSagaMiddleware()
  const store = configureStore({ reducer: { resources }, middleware: (d) => d({ thunk: false }).concat(saga) })
  saga.run(resourceSaga)
  return store
}

const tasks = vi.fn()
const robots = vi.fn()
defineResource('test.tasks', { fetch: (p) => tasks(p), tags: ['tasks'] })
defineResource('test.robots', { fetch: () => robots(), tags: ['robots'] })

let store
beforeEach(() => {
  tasks.mockReset().mockResolvedValue({ items: [1, 2] })
  robots.mockReset().mockResolvedValue({ robots: [] })
  store = makeStore()
})

const watch = (name, params) => {
  const key = resourceKey(name, params)
  store.dispatch(resourceActions.subscribed({ key, name, params }))
  return key
}
const entry = (key) => store.getState().resources[key]

describe('resources', () => {
  it('khoá theo tên + tham số, để mỗi bộ lọc là một bản riêng', () => {
    expect(resourceKey('tasks.queue')).toBe('tasks.queue')
    expect(resourceKey('tasks.queue', { filter: 'wait' })).toBe('tasks.queue?{"filter":"wait"}')
  })

  it('màn hình đầu tiên xem → gọi API, lưu dữ liệu, trạng thái ready', async () => {
    const key = watch('test.tasks', { filter: 'wait' })
    expect(entry(key).status).toBe('loading')
    await tick()
    expect(tasks).toHaveBeenCalledWith({ filter: 'wait' })
    expect(entry(key)).toMatchObject({ status: 'ready', data: { items: [1, 2] }, error: null })
  })

  it('hai màn hình cùng xem một dữ liệu → chỉ gọi API một lần', async () => {
    watch('test.tasks')
    watch('test.tasks')
    await tick()
    expect(tasks).toHaveBeenCalledTimes(1)
  })

  it('người xem cuối cùng rời đi → xoá dữ liệu khỏi store (lần sau mở lại sẽ tải mới)', async () => {
    const key = watch('test.tasks')
    watch('test.tasks')
    await tick()
    store.dispatch(resourceActions.unsubscribed({ key }))
    expect(entry(key)).toBeDefined()
    store.dispatch(resourceActions.unsubscribed({ key }))
    expect(entry(key)).toBeUndefined()
  })

  it('API lỗi → trạng thái error kèm câu lỗi để màn hình hiện', async () => {
    tasks.mockRejectedValue(new Error('Mất kết nối máy chủ'))
    const key = watch('test.tasks')
    await tick()
    expect(entry(key)).toMatchObject({ status: 'error', error: 'Mất kết nối máy chủ' })
  })

  it('tin "tasks đổi" → tải lại dữ liệu nhóm tasks, không đụng tới robots', async () => {
    watch('test.tasks')
    watch('test.robots')
    await tick()
    store.dispatch(resourceActions.invalidated({ tags: ['tasks'] }))
    await tick()
    expect(tasks).toHaveBeenCalledTimes(2)
    expect(robots).toHaveBeenCalledTimes(1)
  })

  it('tải lại thì vẫn giữ dữ liệu cũ trên màn hình trong lúc chờ (không nháy "Đang tải")', async () => {
    const key = watch('test.tasks')
    await tick()
    let finish
    tasks.mockReturnValue(new Promise((r) => (finish = r)))
    store.dispatch(resourceActions.invalidated({ tags: ['tasks'] }))
    expect(entry(key)).toMatchObject({ status: 'ready', data: { items: [1, 2] } })
    finish({ items: [3] })
    await tick()
    expect(entry(key).data).toEqual({ items: [3] })
  })

  it('lệnh trả kết quả mới (patched) → mọi bản của resource đó nhận luôn, không gọi lại API', async () => {
    const a = watch('test.tasks', { filter: 'a' })
    const b = watch('test.tasks', { filter: 'b' })
    await tick()
    store.dispatch(resourceActions.patched({ name: 'test.tasks', data: { items: ['moi'] } }))
    expect(entry(a).data).toEqual({ items: ['moi'] })
    expect(entry(b).data).toEqual({ items: ['moi'] })
    expect(tasks).toHaveBeenCalledTimes(2)
  })
})

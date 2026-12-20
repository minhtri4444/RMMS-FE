import { beforeEach, describe, expect, it, vi } from 'vitest'
import { configureStore } from '@reduxjs/toolkit'
import createSagaMiddleware from 'redux-saga'

const { notify } = vi.hoisted(() => ({ notify: vi.fn() }))
vi.mock('../utils/notify', () => ({ notify }))

const { commandRequested, commandSaga, defineCommand } = await import('./commands')
const { default: resources, resourceActions } = await import('./resources')

// Mọi thao tác ghi (tạo, sửa, huỷ, phát lệnh…) đi qua một saga: chạy API → báo kết quả → tải lại dữ liệu liên quan.
let store
let seen
beforeEach(() => {
  notify.mockClear()
  seen = []
  const saga = createSagaMiddleware()
  const spy = () => (next) => (action) => {
    seen.push(action)
    return next(action)
  }
  store = configureStore({ reducer: { resources }, middleware: (d) => d({ thunk: false }).concat(saga, spy) })
  saga.run(commandSaga)
})

const run = (name, args, options = {}) =>
  new Promise((resolve, reject) => store.dispatch(commandRequested(name, args, { resolve, reject, ...options })))

const apiError = (message) => Object.assign(new Error(message), { code: 'X' })

describe('commands', () => {
  it('thành công: trả kết quả, báo câu thành công, tải lại các nhóm dữ liệu khai báo', async () => {
    defineCommand('t.cancel', {
      run: ({ id }) => Promise.resolve({ task: { id } }),
      success: (r) => `Đã huỷ ${r.task.id}`,
      invalidates: ['tasks', 'plan'],
    })
    await expect(run('t.cancel', { id: 'NV-1001' })).resolves.toEqual({ task: { id: 'NV-1001' } })
    expect(notify).toHaveBeenCalledWith('Đã huỷ NV-1001')
    expect(seen).toContainEqual(resourceActions.invalidated({ tags: ['tasks', 'plan'] }))
  })

  it('lệnh có patch: kết quả trả về được ghi thẳng vào resource (kế hoạch tính lại)', async () => {
    defineCommand('t.move', { run: () => Promise.resolve({ trips: [1] }), patch: 'plans.current' })
    await run('t.move')
    expect(seen).toContainEqual(resourceActions.patched({ name: 'plans.current', data: { trips: [1] } }))
    expect(notify).not.toHaveBeenCalled()
  })

  it('backend gửi kèm diễn biến (messages): hiện từng câu với đúng mức độ', async () => {
    defineCommand('t.act', { run: () => Promise.resolve({ messages: [{ message: 'Sự cố SC-100 đã đóng', kind: '' }, { message: 'Robot hỏng', kind: 'crit' }] }) })
    await run('t.act')
    expect(notify.mock.calls).toEqual([['Sự cố SC-100 đã đóng', ''], ['Robot hỏng', 'crit']])
  })

  it('lỗi: báo câu lỗi màu đỏ và trả lỗi về cho màn hình', async () => {
    defineCommand('t.fail', { run: () => Promise.reject(apiError('Robot đang bận')) })
    await expect(run('t.fail')).rejects.toThrow('Robot đang bận')
    expect(notify).toHaveBeenCalledWith('Robot đang bận', 'crit')
  })

  it('lỗi ở form/hộp thoại (silent): không bật thông báo, để form tự hiện lỗi', async () => {
    defineCommand('t.form', { run: () => Promise.reject(apiError('Tên đã tồn tại')) })
    await expect(run('t.form', undefined, { silent: true })).rejects.toThrow('Tên đã tồn tại')
    defineCommand('t.release', { run: () => Promise.reject(apiError('Kế hoạch đã cũ')), silentError: true })
    await expect(run('t.release')).rejects.toThrow('Kế hoạch đã cũ')
    expect(notify).not.toHaveBeenCalled()
  })

  it('lệnh chưa khai báo: báo lỗi rõ tên lệnh thay vì im lặng', async () => {
    await expect(run('khong.co')).rejects.toThrow('Chưa khai báo lệnh khong.co')
  })
})

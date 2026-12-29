import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// Kênh realtime với backend thật (SignalR /hubs/ops). Hub được thay bằng bản giả để bắn sự kiện theo ý muốn.
const hub = vi.hoisted(() => ({ handlers: {}, joinFails: false, startFails: false }))
const api = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@microsoft/signalr', () => {
  class Builder {
    withUrl() { return this }
    withAutomaticReconnect() { return this }
    configureLogging() { return this }
    build() {
      hub.handlers = {}
      hub.conn = {
        state: 'Disconnected',
        on: (event, fn) => (hub.handlers[event] = fn),
        start: vi.fn(async () => {
          if (hub.startFails) throw new Error('down')
          hub.conn.state = 'Connected'
        }),
        stop: vi.fn(),
        invoke: vi.fn(async () => {
          if (hub.joinFails) throw new Error('forbidden')
        }),
        onreconnecting: (fn) => (hub.reconnecting = fn),
        onreconnected: (fn) => (hub.reconnected = fn),
        onclose: (fn) => (hub.closed = fn),
      }
      return hub.conn
    }
  }
  return { HubConnectionBuilder: Builder, LogLevel: { Warning: 3 } }
})
vi.mock('../api/apiClient', () => ({ api }))
vi.mock('../api/refreshSession', () => ({ freshToken: () => 'token' }))

const { connectSignalr } = await import('./signalrClient')

const robot = (id, receivedAt, over = {}) => ({ id, receivedAt, battery: 80, ...over })
let messages
let close
const of = (type) => messages.filter((m) => m.type === type).map((m) => m.payload)
const fire = (event, data = {}) => hub.handlers[event]({ data })
const flush = () => vi.advanceTimersByTimeAsync(0)

let floors
let snapshot
const joins = () => hub.conn.invoke.mock.calls.map(([, code]) => code)

beforeEach(async () => {
  vi.useFakeTimers()
  Object.assign(hub, { joinFails: false, startFails: false })
  floors = ['F2', 'F3']
  snapshot = [robot('MED-01', '2026-12-20T08:00:00Z')]
  api.get.mockReset().mockImplementation(async (url) =>
    url === '/floors' ? { items: floors.map((code) => ({ code })) } : { robots: snapshot, humans: [] },
  )
  messages = []
  close = connectSignalr((type, payload) => messages.push({ type, payload }))
  await flush()
})

afterEach(() => {
  close()
  vi.useRealTimers()
})

describe('signalrClient', () => {
  it('kết nối: vào nhóm mọi tầng được xem, tải ảnh chụp robot, có đồng hồ', () => {
    expect(hub.conn.invoke).toHaveBeenCalledWith('JoinFloor', 'F2')
    expect(hub.conn.invoke).toHaveBeenCalledWith('JoinFloor', 'F3')
    expect(of('robots').at(-1).robots.map((r) => r.id)).toEqual(['MED-01'])
    expect(of('clock').length).toBeGreaterThan(0)
  })

  it('robot.updated: cập nhật ngay vị trí robot trên bản đồ', () => {
    fire('robot.updated', robot('MED-01', '2026-12-20T08:00:05Z', { battery: 79 }))
    expect(of('robots').at(-1).robots[0].battery).toBe(79)
  })

  it('nhiều sự kiện liền nhau: gom thành MỘT lần báo tải lại (300 ms), không tải lại dồn dập', async () => {
    fire('task.updated')
    fire('queue.changed')
    fire('plan.drafted')
    expect(of('invalidate')).toHaveLength(0)
    await vi.advanceTimersByTimeAsync(300)
    expect(of('invalidate')).toHaveLength(1)
    expect(of('invalidate')[0].keys.sort()).toEqual(['plan', 'schedules', 'tasks'])
  })

  it('ảnh chụp cũ về sau không đè lên vị trí mới hơn đã nhận qua realtime', async () => {
    fire('robot.updated', robot('MED-01', '2026-12-20T08:00:09Z', { battery: 50 }))
    fire('robots.changed') // tải lại ảnh chụp (receivedAt 08:00:00, cũ hơn)
    await flush()
    expect(of('robots').at(-1).robots[0].battery).toBe(50)
  })

  it('robot bị xoá khỏi hệ thống: ảnh chụp mới bỏ robot đó khỏi bản đồ', async () => {
    fire('robot.updated', robot('SUP-09', '2026-12-20T08:00:01Z'))
    expect(of('robots').at(-1).robots.map((r) => r.id)).toContain('SUP-09')
    fire('robots.changed')
    await flush()
    expect(of('robots').at(-1).robots.map((r) => r.id)).toEqual(['MED-01'])
  })

  it('Admin thêm tầng: tự vào nhóm tầng mới rồi tải lại robot, không phải F5; tầng cũ không vào lại', async () => {
    floors = ['F2', 'F3', 'F4']
    snapshot = [...snapshot, robot('MED-04', '2026-12-20T08:00:02Z')]
    fire('map.changed')
    await flush()
    expect(joins()).toEqual(['F2', 'F3', 'F4'])
    expect(of('robots').at(-1).robots.map((r) => r.id)).toEqual(['MED-01', 'MED-04'])

    fire('map.changed') // sửa bản đồ, không thêm tầng: không vào lại, không tải lại robot
    fire('robots.changed')
    await flush()
    expect(joins()).toEqual(['F2', 'F3', 'F4'])
  })

  it('đăng ký robot ở tầng chưa vào nhóm: vào nhóm trước, tải ảnh chụp sau', async () => {
    floors = ['F2', 'F3', 'F5']
    const order = []
    hub.conn.invoke.mockImplementation(async (_, code) => order.push(code))
    api.get.mockImplementation(async (url) => {
      if (url === '/floors') return { items: floors.map((code) => ({ code })) }
      order.push('snapshot')
      return { robots: snapshot, humans: [] }
    })
    fire('robots.changed')
    await flush()
    expect(order).toEqual(['F5', 'snapshot'])
  })

  it('kết nối lại: vào lại nhóm của mọi tầng, vì hub không nhớ nhóm của kết nối cũ', async () => {
    hub.reconnecting()
    hub.reconnected()
    await flush()
    expect(joins()).toEqual(['F2', 'F3', 'F2', 'F3'])
  })

  it('mất kết nối: báo đúng MỘT lần; có lại thì báo đã kết nối và tải lại toàn bộ dữ liệu', async () => {
    hub.reconnecting()
    hub.reconnecting()
    expect(of('toast').filter((t) => t.kind === 'crit')).toHaveLength(1)
    hub.reconnected()
    await flush()
    expect(of('toast').at(-1).message).toBe('Đã kết nối lại máy chủ')
    await vi.advanceTimersByTimeAsync(300)
    const keys = of('invalidate').at(-1).keys
    for (const k of ['tasks', 'incidents', 'robots', 'plan', 'imports']) expect(keys).toContain(k)
  })

  it('không vào được tầng nào (bị từ chối): coi như mất kết nối, thử lại sau 3 giây', async () => {
    close()
    hub.joinFails = true
    messages = []
    close = connectSignalr((type, payload) => messages.push({ type, payload }))
    await flush()
    expect(of('toast').map((t) => t.kind)).toEqual(['crit'])
    hub.joinFails = false
    await vi.advanceTimersByTimeAsync(3000)
    expect(of('toast').at(-1).message).toBe('Đã kết nối lại máy chủ')
  })

  it('đóng kênh (đăng xuất): dừng hub, không bắn tin nào nữa', async () => {
    close()
    const before = messages.length
    fire('robot.updated', robot('MED-01', '2026-12-20T08:01:00Z'))
    fire('task.updated')
    await vi.advanceTimersByTimeAsync(5000)
    expect(messages.length).toBe(before)
    expect(hub.conn.stop).toHaveBeenCalled()
  })
})

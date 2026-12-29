import { HubConnectionBuilder, LogLevel } from '@microsoft/signalr'
import { api } from '../api/apiClient'
import { freshToken } from '../api/refreshSession'

const RETRY_MS = 3000
const INVALIDATE_MS = 300

// Sự kiện của hub /hubs/ops → nhóm dữ liệu cần tải lại (cùng tên với tags trong các file *Resources.js)
const KEYS = {
  'task.updated': ['tasks', 'schedules'],
  'trip.updated': ['trips', 'tasks', 'plans', 'schedules', 'floors'], // floors: chuyến cuối xong thì tầng chuyển sang đang bảo trì
  'incident.created': ['incidents'],
  'incident.updated': ['incidents'],
  'plan.drafted': ['plan'],
  'queue.changed': ['tasks'],
  'import.received': ['hospitalFiles'],
  'event.logged': ['events'],
  'passwordReset.requested': ['users'],
  'map.changed': ['floors', 'map', 'locations', 'charging'],
  'robots.changed': ['robots', 'robotTypes', 'floors', 'locations', 'charging', 'events'],
  'schedules.changed': ['schedules'],
  'charging.changed': ['charging', 'robots'],
  'catalog.changed': ['items', 'missionTypes', 'config', 'robotTypes', 'logs'],
}
const ALL_KEYS = [...new Set(Object.values(KEYS).flat()), 'imports']

const clockFormat = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Ho_Chi_Minh', hour: '2-digit', minute: '2-digit', second: '2-digit' })
const isNewer = (a, b) => !b?.receivedAt || (!!a.receivedAt && Date.parse(a.receivedAt) >= Date.parse(b.receivedAt))

// Mỗi tin của hub có dạng { eventId, occurredAt, type, floor, data }
export function connectSignalr(onMessage) {
  let closed = false
  let lost = false
  let retryTimer = null
  let invalidateTimer = null
  let humans = []
  const pending = new Set()
  const robots = new Map()
  const asked = new Set() // tầng đã xin vào nhóm trong kết nối hiện tại

  const emitRobots = () => !closed && onMessage('robots', { robots: [...robots.values()], humans })

  const invalidate = (keys) => {
    keys.forEach((k) => pending.add(k))
    invalidateTimer ??= setTimeout(() => {
      invalidateTimer = null
      const list = [...pending]
      pending.clear()
      if (!closed) onMessage('invalidate', { keys: list })
    }, INVALIDATE_MS)
  }

  // tin realtime đến trong lúc đang tải ảnh chụp thì tin nào mới hơn được giữ
  const loadSnapshot = async () => {
    const snapshot = await api.get('/robots')
    const codes = new Set(snapshot.robots.map((r) => r.id))
    ;[...robots.keys()].filter((id) => !codes.has(id)).forEach((id) => robots.delete(id))
    snapshot.robots.forEach((r) => {
      if (isNewer(r, robots.get(r.id))) robots.set(r.id, r)
    })
    humans = snapshot.humans
    emitRobots()
  }

  const hub = new HubConnectionBuilder()
    .withUrl('/hubs/ops', { accessTokenFactory: freshToken })
    .withAutomaticReconnect({ nextRetryDelayInMilliseconds: (ctx) => (ctx.previousRetryCount === 0 ? 0 : RETRY_MS) })
    .configureLogging(LogLevel.Warning)
    .build()

  hub.on('robot.updated', ({ data }) => {
    robots.set(data.id, data)
    emitRobots()
  })
  Object.entries(KEYS).forEach(([event, keys]) => hub.on(event, () => invalidate(keys)))

  // Vào nhóm của mọi tầng được phép xem mà chưa vào; hub từ chối tầng không thuộc quyền (Operator chỉ có tầng của mình)
  const joinFloors = async () => {
    const { items } = await api.get('/floors')
    const codes = items.map((f) => f.code).filter((code) => !asked.has(code))
    codes.forEach((code) => asked.add(code))
    const joined = await Promise.allSettled(codes.map((code) => hub.invoke('JoinFloor', code)))
    return joined.some((r) => r.status === 'fulfilled')
  }

  // người được cử giao tay chỉ có trong ảnh chụp GET /robots (humans), không có trong robot.updated
  ;['incident.created', 'incident.updated'].forEach((event) => hub.on(event, () => loadSnapshot().catch(() => {})))
  // Tầng vừa thêm: robot.updated chỉ gửi cho nhóm của tầng, không vào nhóm thì robot tầng đó đứng im cho tới khi tải lại trang.
  // Tải ảnh chụp sau khi đã vào nhóm, vì robot có thể nối trong lúc chưa nghe.
  hub.on('map.changed', () => joinFloors().then((joined) => joined && loadSnapshot()).catch(() => {}))
  // robot mới đăng ký hoặc vừa xoá: ảnh chụp mới thêm hoặc bỏ robot đó
  hub.on('robots.changed', () => joinFloors().catch(() => {}).then(loadSnapshot).catch(() => {}))
  hub.on('toast', ({ data }) => !closed && onMessage('toast', data))

  const notifyLost = () => {
    if (closed || lost) return
    lost = true
    onMessage('toast', { message: 'Mất kết nối tới máy chủ, vị trí robot trên màn hình có thể đã cũ', kind: 'crit' })
  }

  const join = async () => {
    asked.clear() // kết nối mới thì hub không còn nhớ nhóm cũ
    if (!(await joinFloors())) throw new Error('Không vào được tầng nào')
    await loadSnapshot()
    if (lost) {
      lost = false
      onMessage('toast', { message: 'Đã kết nối lại máy chủ', kind: '' })
      invalidate(ALL_KEYS) // có thể đã bỏ lỡ sự kiện trong lúc mất kết nối
    }
  }

  const start = async () => {
    if (closed) return
    try {
      if (hub.state === 'Disconnected') await hub.start()
      await join()
    } catch {
      notifyLost()
      if (!closed) retryTimer = setTimeout(start, RETRY_MS)
    }
  }

  hub.onreconnecting(notifyLost)
  hub.onreconnected(() => {
    clearTimeout(retryTimer)
    start()
  })
  hub.onclose(() => {
    if (closed) return
    notifyLost()
    clearTimeout(retryTimer)
    retryTimer = setTimeout(start, RETRY_MS)
  })

  const tickClock = () => onMessage('clock', { time: clockFormat.format(new Date()), frozen: false, speed: 1 })
  tickClock()
  const clockTimer = setInterval(tickClock, 1000)
  start()

  return () => {
    closed = true
    clearInterval(clockTimer)
    clearTimeout(retryTimer)
    clearTimeout(invalidateTimer)
    hub.stop()
  }
}

// Mock backend chạy ngay trong trình duyệt: mô phỏng bệnh viện + các endpoint REST theo "Danh sách API backend".
// Khi backend .NET sẵn sàng: đặt VITE_USE_MOCK=false, thư mục này không còn được nạp.
import * as sim from './simulation'
import { bus } from './bus'
import { match } from './router'
import { authenticate } from './session'
import { ApiError } from './errors'
import { liveRobots } from './handlers/catalog'
import './handlers/auth'
import './handlers/users'
import './handlers/tasks'
import './handlers/requests'
import './handlers/plans'
import './handlers/reports'
import './handlers/trips'
import './handlers/incidents'
import './handlers/floors'
import './handlers/locations'
import './handlers/robots'
import './handlers/admin'
import './handlers/schedules'
import { capture } from './realtime'
import { chargeSignature, trackCharging } from './chargeLog'

const { S } = sim
const LATENCY = 120 // ms, cho giống gọi mạng thật

let token = null // người đang mở kết nối realtime (hub SignalR thật cũng nhận access token)
export const setRealtimeToken = (t) => (token = t)

const asUser = (fn) => {
  const keepUser = S.user
  const keepRole = S.role
  try {
    return fn()
  } finally {
    S.user = keepUser
    S.role = keepRole
  }
}

// Trả bản sao: store Redux đóng băng dữ liệu nhận được, không được để nó đóng băng luôn dữ liệu mô phỏng
const detach = (v) => (v === undefined || v === null ? null : v instanceof Blob ? v : JSON.parse(JSON.stringify(v)))

export async function mockRequest({ method = 'GET', url, params = {}, data, token: tk, headers = {} }) {
  await new Promise((r) => setTimeout(r, LATENCY))
  const m = String(method).toUpperCase()
  const path = url.split('?')[0]
  const query = { ...Object.fromEntries(new URLSearchParams(url.split('?')[1] || '')), ...params }
  const { route, params: p } = match(m, path)
  const user = authenticate(route, path, tk)
  muted = true // thông báo do chính thao tác này sinh ra: giao diện tự hiện theo kết quả trả về
  try {
    const pending = route.handler({ body: data ?? {}, params: p, query, user, ifMatch: headers['If-Match'], key: headers['Idempotency-Key'] })
    muted = false
    const result = await pending
    return detach(result)
  } finally {
    muted = false
  }
}

// Thông báo từ mô phỏng (file mới tới, kế hoạch tự soạn, đơn quá hạn…) → tin 'toast' cho giao diện
let muted = false
const rawEmit = bus.emit.bind(bus)
bus.emit = (type, payload) => {
  if (type !== 'toast') return rawEmit(type, payload)
  if (capture.list) {
    capture.list.push({ message: sim.decodeHtml(payload.message), kind: payload.kind === 'info' ? '' : payload.kind || '' })
    return undefined
  }
  if (muted || !token) return undefined
  return rawEmit('toast', {
    message: sim.decodeHtml(payload.message),
    kind: payload.kind || '',
    screen: /^sc\d+$/.test(payload.go || '') ? 'SC-' + payload.go.slice(2) : null,
  })
}

// ---------- Đồng hồ mô phỏng + sự kiện realtime (thay cho hub /hubs/ops) ----------
const signature = () =>
  asUser(() => {
    const u = token && sim.S.users.find((x) => 'mock.' + encodeURIComponent(x.u) === token)
    if (u) {
      S.user = u
      S.role = u.role
    }
    return sim.inFloor(() => ({
      tasks: S.tasks.map((t) => t.status + (t.onboard ? 1 : 0) + (t.deliveryFail ? 'f' : '')).join(''),
      plan: S.plan ? S.plan.created + ':' + S.plan.adjust + ':' + S.plan.trips.length + ':' + S.plan.waiting.length : '',
      plans: S.batches.map((b) => b.result).join('|'),
      incidents: S.incidents.map((i) => i.status + sim.phaseOf(i) + (i.tl ? i.tl.length : 0)).join(''),
      trips: S.trips.map((t) => t.status + t.idx).join(''),
      hospitalFiles: S.files.filter((f) => f.arrived).length + ':' + S.files.filter((f) => f.opened).length,
      events: String(S.events.length ? S.events[S.events.length - 1].t + S.events[S.events.length - 1].text.length : 0),
      dev: [S.freeze, S.speed, S.aiDown, S.simMiss].join(),
      users: S.pwReqs.map((r) => r.status).join(''),
      schedules: S.schedules.map((s) => s.id + s.on + s.time + s.rec + s.last).join('|'),
      charging: chargeSignature() + S.robots.map((r) => (r.state === 'charging' ? r.station : '') + (r.goCharge ? r.target : '') + (r.chgWait ? 'w' : '')).join('|'),
      robots: S.robots.map((r) => r.id + r.state + (r.suspended ? 's' : '') + (r.connected ? '' : 'o') + (r.tripId || '') + r.home + (r.note || '')).join('|') + ':' + S.retired.length + ':' + S.logs.length,
      robotTypes: Object.values(sim.RTYPE).map((t) => [t.name, t.slots, t.slotKg, t.payload, t.speed, t.homeLabel, t.desc].join()).join('|'),
      items: S.items.map((i) => [i.code, i.name, i.unit, i.kg, i.cap, i.pack, i.lim, i.off ? 0 : 1].join()).join('|'),
      missionTypes: Object.values(sim.MTYPE).map((m) => [m.name, m.robot, m.desc, m.enabled, m.confirmTimeout, JSON.stringify(m.pickups)].join()).join('|') + ':' + S.tasks.length,
      config: JSON.stringify(S.config),
      logs: String(S.logs.length),
      locations: S.tasks.filter((t) => t.status !== 'completed' && t.status !== 'failed').length + ':' + S.trips.filter((t) => t.status === 'active').length,
    }))
  })

let started = false
let last = {}
let n = 0

export function startMockServer() {
  if (started) return
  started = true
  setInterval(() => {
    sim.tick(0.1 * S.speed)
    sim.legacyTick()
    n++
    if (n % 3 === 0 && token) bus.emit('robots', detach(asUser(() => withUser(liveRobots))))
    if (n % 5 === 0) bus.emit('clock', { time: sim.hhmmss(S.simT), frozen: !!S.freeze, speed: S.speed })
    if (n % 10 === 0) trackCharging()
    if (n % 10 === 0 && token) {
      const sig = signature()
      const keys = Object.keys(sig).filter((k) => last[k] !== undefined && last[k] !== sig[k])
      last = sig
      if (keys.length) bus.emit('invalidate', { keys })
    }
  }, 100)
}

function withUser(fn) {
  const u = sim.S.users.find((x) => 'mock.' + encodeURIComponent(x.u) === token)
  if (!u) return { robots: [], humans: [] }
  S.user = u
  S.role = u.role
  return fn()
}

export { bus, ApiError }

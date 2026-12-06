import * as sim from './simulation'

// Engine không giữ phiên sạc: so trạng thái robot mỗi giây để ghi phiên như ChargingSessions của backend
const { S } = sim
const sessions = []
const open = new Map()
const LABEL = { QUEUED: 'Đang về trạm', CHARGING: 'Đang sạc', COMPLETED: 'Sạc xong', INTERRUPTED: 'Ngắt sạc' }

export function trackCharging() {
  S.robots.forEach((r) => {
    const charging = r.state === 'charging'
    const going = !!r.goCharge && r.state === 'returning'
    let s = open.get(r.id)
    if (!s && (charging || going)) {
      s = { robot: r.id, station: charging ? r.station : r.target, floor: r.floor, queuedT: S.simT, startedT: null, endedT: null, batteryStart: null, batteryEnd: null, status: 'QUEUED' }
      open.set(r.id, s)
      sessions.push(s)
    }
    if (!s) return
    if (charging && s.status === 'QUEUED') Object.assign(s, { status: 'CHARGING', station: r.station, startedT: S.simT, batteryStart: Math.round(r.battery) })
    else if (!charging && !going) {
      Object.assign(s, { status: s.status === 'CHARGING' || r.state === 'idle' ? 'COMPLETED' : 'INTERRUPTED', endedT: S.simT, batteryEnd: Math.round(r.battery) })
      open.delete(r.id)
    }
  })
}

export const chargeSignature = () => sessions.length + ':' + [...open.values()].map((s) => s.status).join('')

const clock = (t) => (t == null ? null : sim.hhmm(t))

export function listSessions({ robotId, station, floor }) {
  return sessions
    .filter((s) => (!robotId || s.robot === robotId) && (!station || s.station === station) && (!floor || s.floor === floor))
    .slice()
    .reverse()
    .map((s) => {
      const st = sim.loc(s.station)
      return {
        robot: s.robot,
        station: s.station,
        stationName: st ? st.name : s.station,
        floor: s.floor,
        date: new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', timeZone: 'Asia/Ho_Chi_Minh' }),
        queuedAt: clock(s.queuedT),
        startedAt: clock(s.startedT),
        endedAt: clock(s.endedT),
        batteryStart: s.batteryStart,
        batteryEnd: s.batteryEnd,
        status: s.status,
        statusLabel: LABEL[s.status],
        waitSeconds: Math.round((s.startedT ?? s.endedT ?? S.simT) - s.queuedT),
      }
    })
}

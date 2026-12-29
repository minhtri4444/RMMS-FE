import * as sim from '../simulation'
import { route } from '../router'
import { robotDto, clock } from '../dto'

const { S } = sim
const STOP_LABEL = { pickup: 'Lấy hàng', drop: 'Giao', return: 'Mang hàng về' }

// Một chuyến đang chạy: từng điểm dừng + trạng thái ngăn do cảm biến báo
function tripDto(tr) {
  const r = sim.robot(tr.robotId)
  if (!r) return null
  const pk = tr.stops.find((s) => s.kind === 'pickup')
  const ids = pk ? pk.taskIds : []
  const active = tr.status === 'active'
  const a = r.await && r.state === 'stopped' ? r.await : null
  const tasks = ids.map(sim.task)
  const slots =
    ids.length && r.slots
      ? Array.from({ length: r.slots }, (_, k) => {
          const t = tasks.find((x) => x && x.slot === k + 1)
          const c = a && t && a.cells.find((x) => x.taskId === t.id)
          const has = !!(t && pk.done && (c ? !c.done : (t.status === 'in_progress' || t.status === 'assigned' || (t.status === 'failed' && t.onboard)) && !t.misTaken))
          return {
            slot: k + 1,
            state: !has ? 'EMPTY' : t.status === 'failed' ? 'FAILED_ONBOARD' : 'LOADED',
            title: `Ngăn ${k + 1}: ${t ? `${t.id} · ${sim.tItem(t)} · ${has ? 'có hàng' : 'trống'}` : 'không dùng'}`,
          }
        })
      : null
  const stops = tr.stops.map((s, i) => {
    const cur = active && i === tr.idx
    let now = ''
    let showRobotState = false
    if (s.done) now = s.doneT != null ? sim.hhmm(s.doneT) : 'xong'
    else if (cur && r.state === 'stopped')
      now = s.kind === 'drop' && a ? `Chờ khoa lấy hàng · còn ${sim.mmss(r.stopLeft)}` : s.kind === 'pickup' ? (r.short ? 'Thiếu hàng, đang chờ' : 'Đang xếp hàng') : s.kind === 'return' ? 'Đang dỡ hàng' : 'Đang dừng'
    else if (active && i >= tr.idx && r.connected && ['moving', 'stopped'].includes(r.state)) {
      try {
        now = (cur ? 'Đang tới · ' : '') + '~' + sim.hhmm(sim.etaStop(r, tr, i))
      } catch {
        now = cur ? 'Đang tới' : ''
      }
    } else if (cur) showRobotState = true
    return {
      seq: i + 1,
      kind: s.kind,
      label: STOP_LABEL[s.kind] || (s.kind === 'visit' ? sim.TKIND[tr.kind] || 'Đi qua' : s.kind),
      locationName: sim.locName(s.loc),
      done: !!s.done,
      current: cur,
      slotsCount: s.kind === 'pickup' ? s.taskIds.length : null,
      tasks:
        s.kind !== 'pickup'
          ? s.taskIds.map((id) => {
              const t = sim.task(id)
              return t ? `${id} · ${sim.tItem(t) || ''} · ${sim.mst(t)[0].toLowerCase()}` : id
            })
          : [],
      now,
      showRobotState,
    }
  })
  return {
    id: tr.id,
    kind: tr.kind,
    kindName: sim.TKIND[tr.kind] || tr.kind,
    replacesBrokenRobot: tr.kind === 'REASSIGN',
    robot: robotDto(r),
    slots,
    sensorText: slots ? (!(pk && pk.done) ? 'chưa nạp hàng' : sim.loadKg(r) > 0 ? `còn hàng, khoảng ${sim.fkg(sim.loadKg(r))}` : 'không còn hàng') : null,
    stops,
  }
}

route('GET', '/trips', () =>
  sim.inFloor(() => ({
    active: S.trips.filter((t) => t.status === 'active').map(tripDto).filter(Boolean),
    finished: S.trips
      .filter((t) => t.status !== 'active')
      .slice(-10)
      .reverse()
      .map((t) => ({
        id: t.id,
        robotId: sim.rname(t.robotId),
        kindName: sim.TKIND[t.kind] || t.kind,
        start: t.start != null ? clock(t.start) : null,
        end: t.end != null ? clock(t.end) : null,
        stops: t.stops.length,
        status: t.status === 'done' ? 'COMPLETED' : 'ABORTED',
      })),
    lowBattery: S.config.lowBat,
  })),
)

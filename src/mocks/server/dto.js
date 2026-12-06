// Chuyển trạng thái nội bộ của mô phỏng thành DTO đúng dạng API backend sẽ trả.
import * as sim from './simulation'
import { ROLE_API } from './session'

const { S } = sim

const TONE = { ok: 'ok', acc: 'accent', warn: 'warn', crit: 'crit', pause: 'pause', '': 'muted' }
export const clock = (t) => (t == null ? null : sim.hhmm(t))

export function userDto(u, me) {
  const isMe = !!me && me.u === u.u
  const protectedReason = isMe
    ? 'Không thể thao tác trên tài khoản đang đăng nhập'
    : sim.isLastAdmin(u)
      ? sim.protMsg(u)
      : ''
  return {
    id: u.u,
    username: u.u,
    fullName: u.name,
    role: ROLE_API[u.role],
    floor: u.role === 'op' ? u.floor || null : null,
    floorName: u.role === 'op' && u.floor ? sim.fname(u.floor) : null,
    active: !!u.active,
    mustChangePassword: !!u.mustChange,
    hasOpenResetRequest: S.pwReqs.some((r) => r.u === u.u && r.status === 'open'),
    lastLogin: u.last || null,
    fixed: !!u.fixed,
    isMe,
    protectedReason,
  }
}

export function resetRequestDto(r) {
  const u = S.users.find((x) => x.u === r.u)
  return {
    id: r.id,
    userId: r.u,
    fullName: u ? u.name : r.u,
    role: u ? ROLE_API[u.role] : null,
    floorName: u && u.role === 'op' && u.floor ? sim.fname(u.floor) : null,
    note: r.note || '',
    requestedAt: clock(r.t),
    status: r.status.toUpperCase(),
  }
}

export function locationDto(l) {
  return {
    code: l.code,
    name: l.name,
    floor: l.floor,
    kind: l.kind,
    kindName: sim.LKIND[l.kind],
    x: l.x,
    y: l.y,
    room: l.rw ? { x: l.rx, y: l.ry, w: l.rw, h: l.rh } : null,
    ports: sim.isStation(l) ? sim.stPorts(l) : null,
    charging: sim.isStation(l) ? sim.chargingAt(l.code).length : null,
    usedBy: null,
    blockers: null,
  }
}

// usage chỉ trả cho Administrator (floorUse() của engine)
export function floorDto(f, admin, mode = 'NORMAL') {
  const u = sim.floorUse(f.code)
  return {
    code: f.code,
    name: f.name,
    shortName: sim.fname(f.code),
    description: f.desc || null,
    mode,
    hasBackground: !!f.bg,
    usage: admin ? { locations: u.locs, robots: u.robots, openTasks: u.open, schedules: u.scheds } : null,
  }
}

const chargingRobot = (r) => ({ robot: r.id, battery: Math.round(r.battery), since: '' })

export function stationDto(l) {
  const charging = sim.chargingAt(l.code)
  const ports = sim.stPorts(l)
  return {
    code: l.code,
    name: l.name,
    floor: l.floor,
    kind: l.kind,
    status: 'OPERATIONAL',
    ports,
    used: charging.length,
    free: Math.max(0, ports - charging.length),
    charging: charging.map(chargingRobot),
    queued: S.robots.filter((r) => r.goCharge && r.state === 'returning' && r.target === l.code).map(chargingRobot),
  }
}

function routeOf(r) {
  const tr = sim.trip(r.tripId)
  if (!tr) return null
  const inc = S.incidents.find((i) => i.robotId === r.id && i.status === 'open' && i.tripId === r.tripId)
  const live = r.connected && (r.state === 'moving' || r.state === 'stopped')
  const stuck = !!(inc && tr.status === 'active' && tr.stops[tr.idx])
  if (!live && !stuck) return null
  const pts = [{ x: r.x, y: r.y }, ...r.wp]
  let cur = r.wp.length ? r.wp[r.wp.length - 1] : { x: r.x, y: r.y }
  if (stuck && !r.wp.length && r.state !== 'stopped') {
    const p0 = sim.loc(tr.stops[tr.idx].loc)
    sim.pathPts({ x: r.x, y: r.y }, p0).forEach((q) => pts.push(q))
    cur = p0
  }
  tr.stops.slice(tr.idx + 1).forEach((st) => {
    const p = sim.loc(st.loc)
    sim.pathPts(cur, p).forEach((q) => pts.push(q))
    cur = p
  })
  return {
    stuck,
    points: pts.map((p) => [+p.x.toFixed(1), +p.y.toFixed(1)]),
    stops: tr.stops.slice(tr.idx).map((st, i) => {
      const p = sim.loc(st.loc)
      return { x: p.x, y: p.y, n: tr.idx + i + 1 }
    }),
  }
}

export function robotDto(r) {
  const T = sim.RTYPE[r.type]
  const key = r.connected ? r.state : 'offline'
  const [stateLabel, tone] = sim.RSTATE[key]
  const inc = S.incidents.find((i) => i.robotId === r.id && i.status === 'open')
  const tr = sim.trip(r.tripId)
  const st = tr ? tr.stops[tr.idx] : null
  const waiting = !!(r.await && r.state === 'stopped')
  let activity
  if (inc) activity = `${inc.id} · ${sim.INC[inc.type]}`
  else if (waiting) activity = `Chờ khoa lấy hàng ${sim.mmss(r.stopLeft)}`
  else if (r.state === 'charging' && r.station) activity = `Đang sạc tại ${sim.locName(r.station)}`
  else if (st) activity = `Tới: ${sim.locName(st.loc)}`
  else activity = r.connected ? sim.locName(r.home) : 'Không nhận được trạng thái'
  return {
    id: r.id,
    type: r.type,
    typeName: T.name,
    color: T.color,
    floor: r.floor,
    home: r.home,
    homeName: sim.locName(r.home),
    slots: r.slots,
    battery: Math.round(r.battery),
    lowBattery: r.battery < S.config.lowBat,
    x: +r.x.toFixed(1),
    y: +r.y.toFixed(1),
    status: sim.DBRS(r), // tên trạng thái theo FinalDB
    isConnected: !!r.connected,
    displayState: key,
    stateLabel,
    stateTone: TONE[tone] || 'muted',
    suspended: !!r.suspended,
    station: r.state === 'charging' ? r.station : null,
    waitingForPort: !!(r.chgWait && r.state === 'idle'),
    tripId: r.tripId || null,
    activity,
    await: waiting
      ? {
          department: r.await.dept,
          departmentName: sim.locName(r.await.dept),
          secondsLeft: Math.max(0, Math.round(r.stopLeft)),
          timeout: r.await.timeout,
          cells: r.await.cells.map((c) => ({ slot: c.slot, taskId: c.taskId, empty: !!c.done })),
        }
      : null,
    incident: inc ? { id: inc.id, type: inc.type, typeName: sim.INC[inc.type], phase: sim.phaseOf(inc) } : null,
    route: routeOf(r),
  }
}

export function humanMarkers() {
  return S.incidents
    .filter((i) => i.status === 'open' && i.phase === 'human' && i.human)
    .map((i) => {
      const r = sim.robot(i.robotId)
      if (!r) return null
      let p = { x: r.x, y: r.y }
      if (i.human.mode === 'pickup' && i.pickup) {
        const l = sim.loc(i.pickup)
        if (l && l.floor === r.floor) p = { x: l.x, y: l.y }
      }
      return { incidentId: i.id, floor: r.floor, x: p.x, y: p.y, name: String(i.human.name || '').split(' ').pop() }
    })
    .filter(Boolean)
}

export function taskDto(t) {
  const [statusLabel, tone, status] = sim.mst(t)
  const wait = sim.isWait(t)
  const failOpen = sim.isFailOpen(t)
  const sp = sim.scoreParts(t)
  const it = sim.itemOf(t.item)
  const actions = []
  if (wait) actions.push('EDIT', 'CANCEL')
  if (failOpen && !t.onboard) actions.push('REDELIVER', 'CANCEL')
  return {
    id: t.id,
    requestCode: t.req || null,
    part: t.part || 1,
    parts: t.parts || 1,
    type: t.type,
    typeName: sim.MTYPE[t.type].name,
    itemCode: t.item || null,
    itemText: sim.tItem(t) || t.note || sim.MTYPE[t.type].name,
    quantity: t.qty ?? null,
    unit: t.unit || (it ? it.unit : null),
    capPerSlot: it ? it.cap : null,
    weightKg: sim.tKg(t),
    note: t.note || '',
    userNote: t.unote || '',
    department: t.dest,
    departmentName: sim.locName(t.dest),
    floor: t.floor,
    priority: t.priority,
    deadline: t.deadline || null,
    late: !!sim.isLate(t),
    waitedSeconds: Math.max(0, Math.round(S.simT - t.createdT)),
    score: wait ? { level: sp.lv, deadline: sp.dl, wait: sp.w, requeue: t.requeued ? 15 : 0, total: sp.total } : null,
    status,
    statusLabel,
    statusTone: TONE[tone] || 'muted',
    robotId: wait ? null : t.robotId || null,
    slot: t.slot || null,
    failReason: failOpen ? t.failReason || '' : '',
    failCount: t.failCount || 0,
    onboard: !!t.onboard,
    actions,
  }
}

const due = (done, deadlineSec) => {
  if (deadlineSec == null) return null
  const late = done >= deadlineSec + sim.GRACE
  return { late, minutes: late ? Math.ceil((done - deadlineSec) / 60) : Math.max(0, Math.floor((deadlineSec - done) / 60)) }
}

export function planDto(p) {
  const pend = S.tasks.filter(sim.isPend)
  const lateIds = Object.keys(p.reasons)
  const sameKind = (rid, type, floor, except) =>
    p.robotsAtPlan.filter((id) => {
      const rb = sim.robot(id)
      return id !== except && rb && rb.type === type && rb.floor === floor
    })
  const planTask = (id) => {
    const x = sim.task(id)
    return {
      id,
      departmentName: sim.locName(x.dest),
      priority: x.priority,
      note: x.note || '',
      itemText: sim.tItem(x),
      weightKg: sim.tKg(x),
      deadline: x.deadline || null,
      eta: clock(p.pred[id].done),
      due: due(p.pred[id].done, sim.dlSec(x)),
    }
  }
  return {
    createdAt: clock(p.created),
    auto: !!p.why && p.why.startsWith('Tự'),
    why: p.why || '',
    source: p.source,
    adjust: p.adjust || 0,
    tasksCount: p.trips.reduce((a, t) => a + t.taskIds.length, 0),
    lateCount: lateIds.length,
    baseLateCount: pend.filter((t) => {
      const b = p.base.pred[t.id]
      const d = sim.dlSec(t)
      return b && d != null && b.done >= d + sim.GRACE
    }).length,
    late: +p.late.toFixed(1),
    baseLate: +p.base.late.toFixed(1),
    distance: Math.round(p.dist),
    baseDistance: Math.round(p.base.dist),
    finish: clock(p.finish),
    stopSeconds: S.config.stopProd,
    trips: p.trips.map((t) => {
      const r = sim.robot(t.robotId)
      const pkl = sim.loc(t.pickup)
      return {
        robotId: r.id,
        robotType: r.type,
        color: sim.RTYPE[r.type].color,
        floor: t.floor,
        battery: Math.round(r.battery),
        slots: sim.slotsOf(r),
        weightKg: +t.taskIds.reduce((a, id) => a + sim.tKg(sim.task(id)), 0).toFixed(2),
        payloadKg: sim.RTYPE[r.type].payload,
        distance: Math.round(t.dist),
        back: clock(t.back),
        pickupName: pkl ? pkl.name : t.pickup,
        homeName: sim.locName(r.home),
        moveTargets: sameKind(t.robotId, r.type, r.floor, t.robotId),
        tasks: t.taskIds.map(planTask),
      }
    }),
    waiting: p.waiting.map((id) => {
      const x = sim.task(id)
      return { ...planTask(id), targets: sameKind(null, sim.MTYPE[x.type].robot, x.floor, null) }
    }),
    lateRows: lateIds.map((id) => {
      const x = sim.task(id)
      return {
        id,
        departmentName: sim.locName(x.dest),
        priority: x.priority,
        deadline: x.deadline,
        eta: clock(p.pred[id].done),
        lateMinutes: p.reasons[id].late,
        why: p.reasons[id].why,
      }
    }),
    busy: S.robots
      .filter((r) => r.state !== 'idle' && pend.some((t) => t.floor === r.floor && sim.MTYPE[t.type].robot === r.type))
      .map((r) => {
        const a = sim.availAt(r)
        const d = robotDto(r)
        return { id: r.id, type: r.type, color: d.color, stateLabel: d.stateLabel, stateTone: d.stateTone, availableAt: a == null ? null : clock(a) }
      }),
  }
}

export const batchDto = (b) => ({
  id: b.id,
  time: clock(b.time),
  by: b.by,
  source: b.source,
  adjust: b.adjust || 0,
  trips: b.trips,
  tasks: b.tasks,
  distance: b.aiDist,
  baseDistance: b.simpleDist,
  result: b.result || '',
})

export const itemDto = (i) => {
  const m = sim.MTYPE[i.type]
  const rt = sim.RTYPE[m.robot]
  return {
    code: i.code,
    name: i.name,
    missionType: i.type,
    unit: i.unit,
    pack: i.pack,
    kg: i.kg,
    capPerSlot: i.cap,
    limitedBy: i.lim,
    fullSlotKg: +(i.cap * i.kg).toFixed(2),
    slotLoadPct: Math.round(((i.cap * i.kg) / rt.slotKg) * 100),
  }
}

// Chuyển trạng thái nội bộ của mô phỏng thành DTO đúng dạng API backend sẽ trả.
import * as sim from './simulation'
import { ROLE_API } from './session'
import { isStopped } from './emergencyStop'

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
  const live = r.connected && (r.state === 'moving' || r.state === 'stopped' || isStopped(r))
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
  const operatorStopped = isStopped(r)
  const [stateLabel, tone] = operatorStopped ? ['Dừng khẩn', 'crit'] : sim.RSTATE[key]
  const inc = S.incidents.find((i) => i.robotId === r.id && i.status === 'open')
  const tr = sim.trip(r.tripId)
  const st = tr ? tr.stops[tr.idx] : null
  const waiting = !!(r.await && r.state === 'stopped')
  let activity
  if (inc) activity = `${inc.id} · ${sim.INC[inc.type]}`
  else if (operatorStopped) activity = `Đứng yên, chờ cho chạy tiếp${r.tripId ? ` · ${r.tripId}` : ''}`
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
    note: r.note || null,
    operatorStopped,
  }
}

// RTYPE của engine: loại robot, nơi về nghỉ và số robot đang dùng
export const robotTypeDto = (code) => {
  const t = sim.RTYPE[code]
  return {
    code,
    name: t.name,
    color: t.color,
    slots: t.slots,
    slotKg: t.slotKg || null,
    slotSize: t.slotDim || null,
    payload: t.payload,
    payloadUnit: t.payloadUnit || 'kg',
    speed: t.speed,
    description: t.desc || null,
    homeLabel: t.homeLabel,
    homeKind: t.homeKind,
    robotCount: S.robots.filter((r) => r.type === code).length,
    slotLiters: t.slotL || null,
  }
}

// MTYPE của engine kèm điểm lấy đang dùng ở từng tầng (pickupOf) và số nhiệm vụ hôm nay
export const missionTypeDto = (code) => {
  const m = sim.MTYPE[code]
  const pickupOf = {}
  S.floors.forEach((f) => {
    const l = m.mode === 'BATCH' ? sim.pickupOf(code, f.code) : null
    pickupOf[f.code] = l ? { code: l.code, name: l.name } : null
  })
  return {
    code,
    name: m.name,
    mode: m.mode,
    robotType: m.robot,
    enabled: !!m.enabled,
    confirmTimeout: m.mode === 'BATCH' ? m.confirmTimeout || null : null,
    description: m.desc || null,
    pickupKind: m.pickupKind || null,
    pickups: { ...(m.pickups || {}) },
    pickupOf,
    today: S.tasks.filter((t) => t.type === code).length,
  }
}

// S.logs của engine: who là tên người hoặc "Hệ thống"
export const logDto = (l, i) => {
  const u = S.users.find((x) => x.name === l.who)
  return { id: i + 1, t: l.t, at: l.t, who: l.who, role: u ? sim.ROLE[u.role] : 'Hệ thống', act: l.act, obj: l.obj }
}

// S.mqtt của engine
export const mqttDto = (m) => ({ t: sim.hhmmss(m.t), dir: m.dir, topic: m.topic, payload: m.payload })

export const retiredDto = (x) => ({ id: x.id, type: x.type, floor: x.floor, retiredAt: sim.hhmm(x.retiredT), by: x.by })

// TaskChips của SimUi: chip trạng thái nhiệm vụ trong ngăn
export function taskChips(t) {
  const [label, k, code] = sim.mst(t)
  let main = { text: label, tone: TONE[k] || 'muted', plain: false, title: code + (t.failReason ? ' · ' + t.failReason : '') }
  if (t.status === 'in_progress' && t.awaitConfirm) main = { text: 'Chờ khoa lấy hàng', tone: 'warn', plain: false, title: 'Robot đã tới khoa và mở ngăn, chờ cảm biến báo hàng đã được lấy ra' }
  if (t.status === 'in_progress' && t.humanBy) main = { text: `${t.humanBy} đang giao tay`, tone: 'accent', plain: false, title: null }
  const chips = [main]
  if (t.misTaken && t.status === 'in_progress' && !t.humanBy) chips.push({ text: 'bị lấy nhầm ở khoa khác', tone: 'warn', plain: true, title: null })
  if (t.status === 'failed' && t.onboard) chips.push({ text: 'hàng còn trên robot', tone: 'warn', plain: true, title: null })
  return chips
}

// SC-14: ngăn theo cảm biến, chuyến hiện tại, sự kiện gần đây, hiệu suất hôm nay (perfStrip)
export function robotDetailDto(r) {
  const T = sim.RTYPE[r.type]
  const tr = sim.trip(r.tripId)
  const pk = tr && (tr.kind === 'DELIVERY' || tr.kind === 'REASSIGN') ? tr.stops.find((s) => s.kind === 'pickup') : null
  const ids = pk ? pk.taskIds : []
  const loaded = !!(pk && pk.done)
  const a = r.await && r.state === 'stopped' ? r.await : null
  const slotRows = T.slots
    ? Array.from({ length: r.slots }, (_, k) => {
        const t = ids.map(sim.task).find((x) => x && x.slot === k + 1)
        if (!t) return { slot: k + 1, taskId: null, item: null, dest: null, sensor: null, chips: [] }
        const c = a && a.cells.find((x) => x.taskId === t.id)
        const has = !loaded ? null : c ? !c.done : t.status === 'completed' ? false : t.status === 'failed' ? !!t.onboard : true
        const chips = c
          ? [c.done ? { text: 'Đã lấy, ngăn trống', tone: 'ok', plain: false, title: null } : { text: 'Ngăn mở, chờ khoa lấy', tone: 'warn', plain: false, title: null }]
          : !loaded
            ? [{ text: 'Chưa nạp hàng', tone: 'muted', plain: false, title: null }]
            : taskChips(t)
        return { slot: k + 1, taskId: t.id, item: sim.tItem(t) || t.note || '', dest: sim.locName(t.dest), sensor: has == null ? '—' : has ? 'Còn hàng' : 'Trống', chips }
      })
    : []
  const loadedSlots = !loaded
    ? 0
    : pk.taskIds.filter((id) => {
        const t = sim.task(id)
        if (!t) return false
        const c = a && a.cells.find((x) => x.taskId === id)
        if (c) return !c.done
        if (t.status === 'completed' || t.status === 'cancelled' || t.misTaken) return false
        if (t.status === 'failed') return !!t.onboard
        return true
      }).length
  const st = r.state === 'charging' && r.station ? sim.loc(r.station) : null
  const s = sim.robotStats(r)
  const work = robotWork(r, s)
  return {
    robot: robotDto(r),
    typeName: T.name,
    typeSlots: T.slots,
    slotKg: T.slotKg || null,
    slotDim: T.slotDim || null,
    speed: r.connected && ['moving', 'returning'].includes(r.state) ? +sim.spd(r).toFixed(1) : 0,
    lastSeenSeconds: r.connected ? 0 : Math.round(S.simT - r.lastSeen),
    timeout: S.config.timeout,
    chargingAt: st ? { code: st.code, name: st.name, used: sim.chargingAt(st.code).length, ports: sim.stPorts(st) } : null,
    loadedSlots,
    slotRows,
    trip: tr
      ? {
          id: tr.id,
          kindName: tr.kind === 'WASTE' ? 'Gom rác' : tr.kind === 'CLEAN' ? 'Lau hành lang' : 'Giao hàng',
          start: clock(tr.start),
          stops: tr.stops.map((x, i) => ({ kind: x.kind, name: sim.locName(x.loc), taskIds: x.taskIds, done: !!x.done, doneAt: x.done ? clock(x.doneT) : null, current: i === tr.idx })),
        }
      : null,
    events: S.logs.filter((l) => l.obj.includes(r.id)).slice(-6).reverse().map((e) => ({ t: e.t, act: e.act, obj: e.obj })),
    today: { ...work, incidents: s.incs, incidentsOpen: s.incsOpen },
    blockers: sim.robotBlockers(r),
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
    deadlineText: t.deadline || null, // mô phỏng chỉ có hôm nay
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

// Phiên bản kế hoạch như backend: mã bản nháp + số lần sửa. Mỗi lần soạn lại là một bản nháp mới, số lần sửa về 1.
const draftNo = new WeakMap()
let nextDraft = 100
export const planVersion = (p) => {
  if (!draftNo.has(p)) draftNo.set(p, nextDraft++)
  return `L-${draftNo.get(p)}.${(p.adjust || 0) + 1}`
}

// Như Baseline của backend: đúng những đơn kế hoạch này chở, lấy theo thứ tự tạo, đầy robot này mới tới robot kế.
// Tính một lần cho mỗi bản, để thời gian của hai bên cùng đếm từ một lúc.
const baselines = new WeakMap()
function baselineOf(p) {
  const known = baselines.get(p)
  if (known && known.adjust === p.adjust) return known
  const carried = p.trips.flatMap((t) => t.taskIds).map(sim.task)
  const robots = p.robotsAtPlan.map(sim.robot).filter(Boolean)
  const b = { adjust: p.adjust, late: 0, dist: 0, pred: {}, duration: p.finish - (p.adjust ? S.simT : p.created), baseDuration: 0 }
  const floors = new Set(S.tasks.filter((t) => sim.isPend(t) && (!p.floor || t.floor === p.floor)).map((t) => t.floor))
  floors.forEach((floor) => {
    const here = robots.filter((r) => r.floor === floor)
    const mine = carried.filter((t) => t.floor === floor)
    const e = sim.evaluate(sim.baselineAssign(mine, here), true, floor)
    let { finish } = e
    // Lượt đầu hết chỗ thì đơn này đi một chuyến riêng khi có robot về
    mine.filter((t) => !e.pred[t.id].robotId).forEach((t) => {
      const r = here.find((x) => x.type === sim.MTYPE[t.type].robot)
      b.dist += sim.runTrip(r, [t], S.simT).dist
      finish = Math.max(finish, e.pred[t.id].done + sim.tt(r.type, floor, t.dest, r.home))
    })
    b.late += e.late
    b.dist += e.dist
    b.baseDuration = Math.max(b.baseDuration, finish - S.simT)
    Object.assign(b.pred, e.pred)
  })
  baselines.set(p, b)
  return b
}

export function planDto(p) {
  const pend = S.tasks.filter(sim.isPend)
  const base = baselineOf(p)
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
      deadlineText: x.deadline || null,
      eta: clock(p.pred[id].done),
      due: due(p.pred[id].done, sim.dlSec(x)),
    }
  }
  return {
    version: planVersion(p),
    createdAt: clock(p.created),
    auto: !!p.why && p.why.startsWith('Tự'),
    why: p.why || '',
    source: p.source,
    adjust: p.adjust || 0,
    tasksCount: p.trips.reduce((a, t) => a + t.taskIds.length, 0),
    lateCount: lateIds.length,
    baseLateCount: pend.filter((t) => {
      const b = base.pred[t.id]
      const d = sim.dlSec(t)
      return b && d != null && b.done >= d + sim.GRACE
    }).length,
    late: +p.late.toFixed(1),
    baseLate: +base.late.toFixed(1),
    distance: Math.round(p.dist),
    baseDistance: Math.round(base.dist),
    finish: clock(p.finish),
    baseFinish: clock(p.finish + base.baseDuration - base.duration),
    duration: Math.round(base.duration),
    baseDuration: Math.round(base.baseDuration),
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
        deadlineText: x.deadline,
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

// Lô của mô phỏng đều thuộc hôm nay
export const todayLabel = () => new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit' })

// "3/4 hoàn thành · 1 không thành công" của engine, thêm số đơn người giao tay sau phần hoàn thành như backend
function batchResult(b) {
  const human = S.tasks.filter((t) => t.batchId === b.id && t.byHuman).length
  return human ? (b.result || '').replace('hoàn thành', `hoàn thành · ${human} người giao tay`) : b.result || ''
}

// Lô và ngày mẫu của mô phỏng chỉ có số mét: ước thời gian chạy theo mét để màn hình có số
const SECONDS_PER_METRE = 5
const batchPlans = (b) => ({
  duration: b.duration ?? b.aiDist * SECONDS_PER_METRE,
  baseDuration: b.baseDuration ?? b.simpleDist * SECONDS_PER_METRE,
  late: b.late ?? 0,
  baseLate: b.baseLate ?? 0,
  distance: b.aiDist,
  baseDistance: b.simpleDist,
})
const samplePlans = (d) => ({
  duration: d.ai * SECONDS_PER_METRE,
  baseDuration: d.sim * SECONDS_PER_METRE,
  late: d.late * 4,
  baseLate: d.late * 7,
  distance: d.ai,
  baseDistance: d.sim,
})
function sumPlans(list) {
  const sum = { duration: 0, baseDuration: 0, late: 0, baseLate: 0, distance: 0, baseDistance: 0 }
  list.forEach((x) => Object.keys(sum).forEach((k) => (sum[k] += x[k])))
  return { ...sum, saving: sum.baseDuration ? 1 - sum.duration / sum.baseDuration : null }
}

export const batchDto = (b) => ({
  id: b.id,
  date: todayLabel(),
  time: clock(b.time),
  by: b.by,
  source: b.source,
  adjust: b.adjust || 0,
  trips: b.trips,
  tasks: b.tasks,
  ...batchPlans(b),
  result: batchResult(b),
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

const WEEK = { T2: 1, T3: 2, T4: 3, T5: 4, T6: 5, T7: 6, CN: 7 }

// một dòng SC-15; days đọc từ chữ "Hằng tuần · T2, T5" của engine
export function scheduleDto(s) {
  const m = sim.MTYPE[s.type]
  const r = sim.schedRobot(s)
  const kind = s.type === 'WASTE_COLLECTION' ? 'WASTE_POINT' : 'CORRIDOR'
  const stops = S.locs.filter((l) => l.floor === s.floor && l.kind === kind).sort((a, b) => a.x - b.x)
  const ws = s.type === 'WASTE_COLLECTION' && S.locs.find((l) => l.floor === s.floor && l.kind === 'WASTE_STATION')
  if (ws) stops.push(ws)
  return {
    id: s.id,
    type: s.type,
    typeName: m.name,
    robotType: m.robot,
    typeEnabled: !!m.enabled,
    floor: s.floor,
    robot: r ? r.id : null,
    time: s.time,
    rec: s.rec,
    days: s.rec === 'Hằng ngày' ? [1, 2, 3, 4, 5, 6, 7] : (s.rec.split('·')[1] || '').split(',').map((d) => WEEK[d.trim()]).filter(Boolean),
    on: !!s.on,
    last: s.last,
    stops: stops.map((l) => l.code),
  }
}

// một dòng SC-19 kèm những gì hộp thông tin nhiệm vụ cần
export function historyTaskDto(t) {
  const d = taskDto(t)
  const pk = sim.pickupOf(t.type, t.floor)
  return {
    id: d.id,
    requestCode: d.requestCode,
    part: d.part,
    parts: d.parts,
    type: d.type,
    typeName: d.typeName,
    itemText: sim.tItem(t) || t.note || '',
    userNote: d.userNote,
    department: d.department,
    departmentName: d.departmentName,
    floor: d.floor,
    priority: d.priority,
    deadline: d.deadline,
    deadlineText: d.deadlineText,
    status: d.status,
    statusLabel: d.statusLabel,
    statusTone: d.statusTone,
    robotId: d.robotId,
    slot: d.slot,
    failCount: d.failCount,
    createdAt: sim.hhmm(t.createdT),
    doneAt: t.doneT != null && t.status !== 'pending' ? sim.hhmm(t.doneT) : null,
    pickupName: pk ? pk.name : null,
    cancelReason: t.cancelReason || '',
    failReason: t.failReason || '',
  }
}

export const timelineDto = (t) => ({ items: sim.mTimeline(t).map(([at, text, detail]) => ({ t: sim.hhmm(at), text, detail: detail || '' })) })

// SC-22: một lô đã phát và các nhiệm vụ của lô
export const planDetailDto = (b) => ({
  batch: batchDto(b),
  tasks: S.tasks
    .filter((t) => t.batchId === b.id)
    .map((t) => ({ id: t.id, destName: sim.locName(t.dest), priority: t.priority, robotId: t.robotId || null, chips: taskChips(t) })),
})

// SC-20 Tổng quan (pgDash): trạng thái và pin robot thì màn hình lấy từ robot trực tiếp
export function dashboardDto() {
  const T = sim.todayStats()
  const kinds = sim.MORDER.filter((k) => T.byHour.some((r) => r.v[k] > 0))
  if (!kinds.length) kinds.push('MEDICINE_DELIVERY')
  const jobs = {}
  S.robots.forEach((r) => {
    const tr = r.tripId ? sim.trip(r.tripId) : null
    if (!tr || tr.status !== 'active') return
    const st = tr.stops[tr.idx]
    jobs[r.id] = { kind: sim.JOB[tr.kind] || 'Chuyến', place: st ? sim.locName(st.loc) : null }
  })
  return {
    kpi: { total: T.total, done: T.done, failed: T.failed, run: T.run.length, queue: T.queue.length, dlN: T.dlN, lateN: T.lateN, ontime: T.ontime },
    incidents: S.incidents
      .filter((i) => i.status === 'open')
      .map((i) => ({ id: i.id, typeName: sim.INC[i.type], robot: i.robotId && i.robotId !== '—' ? sim.rname(i.robotId) : null, openSeconds: S.simT - i.time })),
    incidentsToday: S.incidents.length,
    overdue: T.overdue.map((t) => t.id),
    lowBat: S.config.lowBat,
    series: kinds.map((k) => ({ key: k, name: sim.MTYPE[k].name, color: sim.MTYPE[k].color })),
    byHour: T.byHour.map((r) => ({ h: r.h, v: kinds.map((k) => r.v[k]) })),
    nowHour: T.nowH,
    jobs,
  }
}

// SC-21 Báo cáo vận hành (pgReport): rangeDays + repAgg. departments đủ mọi khoa có đơn trễ, màn hình lấy 6 khoa đầu.
export function reportDto(days) {
  const A = sim.repAgg(days)
  const I = A.inc
  const top = (x) => sim.LC_ORDER.map((k) => [k, x.cause[k] || 0]).sort((a, b) => b[1] - a[1])[0][0]
  const plans = days.map((d) => sumPlans(d.sample ? [samplePlans(d)] : S.batches.map(batchPlans)))
  return {
    from: days[0].label,
    to: days[days.length - 1].label,
    sampleDays: days.filter((d) => d.sample).length,
    days: days.map((d, i) => ({
      date: d.label,
      label: d.label,
      dow: d.dow,
      today: !d.sample,
      sample: d.sample,
      tasks: d.tasks,
      deliv: d.deliv,
      bat: d.bat,
      fb: d.fb,
      adj: d.adj,
      adjB: d.adjB,
      plans: plans[i],
      completion: d.completion,
      avgMin: d.avgMin,
      dl: d.dl,
      late: d.late,
      incN: d.incs.length + d.incOpen,
      incOpen: d.incOpen,
    })),
    totals: {
      tasks: A.tasks,
      deliv: A.deliv,
      bat: A.bat,
      fb: A.fb,
      adj: A.adj,
      adjB: A.adjB,
      plans: sumPlans(plans),
      completion: A.completion,
      avgMin: A.avgMin,
      dl: A.dl,
      late: A.late,
      ontime: A.ontime,
      fbRate: A.fbRate,
      adjRate: A.adjRate,
      incN: A.incN,
      incOpen: A.incOpen,
    },
    causes: sim.LC_ORDER.map((k) => ({ key: k, label: sim.LATE_CAUSE[k], hint: sim.LATE_HINT[k], count: A.cause[k] })).sort((a, b) => b.count - a.count),
    departments: Object.entries(A.dept)
      .filter(([, x]) => x.late > 0)
      .map(([c, x]) => ({ code: c, label: sim.deptLabel(c), n: x.n, late: x.late, rate: x.n ? x.late / x.n : null, cause: top(x), causeLabel: sim.LATE_CAUSE[top(x)] }))
      .sort((a, b) => b.late - a.late || (b.rate || 0) - (a.rate || 0)),
    incidents: {
      op: I.op,
      auto: I.auto,
      avgOp: I.avgOp,
      maxOp: I.maxOp,
      byOperator: Object.entries(I.byOp)
        .sort((a, b) => b[1].n - a[1].n)
        .map(([name, o]) => ({ name, n: o.n, avg: o.sum / o.n, max: o.max })),
      byType: Object.entries(I.byType)
        .map(([k, v]) => ({ type: k, label: sim.INC[k] || k, n: v.n, avg: v.sum / v.n }))
        .sort((a, b) => b.avg - a.avg),
    },
  }
}

// Như RobotWork của backend: chỉ đơn robot tự giao là xong. Đơn người phải giao tay là việc robot không làm được, nên kéo điểm xuống như đơn thất bại.
function workOf({ done, byHuman, failed, dlN, lateN }, avail) {
  const all = done + byHuman + failed
  const ontime = dlN ? 1 - lateN / dlN : null
  return { done, byHuman, failed, dlN, lateN, completion: all ? done / all : null, ontime, score: sim.mkScore(done, byHuman + failed, ontime, avail) }
}
function robotWork(r, stats) {
  const finished = S.tasks.filter((t) => t.robotId === r.id && t.status === 'completed')
  const own = finished.filter((t) => !t.byHuman)
  const withDeadline = own.filter((t) => sim.dlSec(t) !== null)
  return workOf(
    { done: own.length, byHuman: finished.length - own.length, failed: stats.failed, dlN: withDeadline.length, lateN: withDeadline.filter(sim.isLate).length },
    stats.avail,
  )
}

// SC-23 Hiệu suất robot (pgPerf): robotStats từng robot và fleetStats
export function perfDto(floor) {
  const F = sim.fleetStats((r) => floor === 'all' || r.floor === floor)
  const works = F.rs.map(({ r, s }) => robotWork(r, s))
  const sum = (key) => works.reduce((a, w) => a + w[key], 0)
  const scored = works.filter((w) => w.score != null)
  const { score: _mixed, ...fleet } = workOf({ done: sum('done'), byHuman: sum('byHuman'), failed: sum('failed'), dlN: sum('dlN'), lateN: sum('lateN') }, F.avail)
  return {
    floor,
    robots: F.rs.map(({ r, s }, i) => ({
      id: r.id,
      type: r.type,
      typeName: sim.RTYPE[r.type].name,
      floor: r.floor,
      ...works[i],
      avail: s.avail,
      dist: s.dist,
      trips: s.trips,
      incs: s.incs,
      incsOpen: s.incsOpen,
    })),
    fleet: {
      ...fleet,
      score: scored.length ? Math.round(scored.reduce((a, w) => a + w.score, 0) / scored.length) : null,
      scoredN: scored.length,
      count: works.length,
      avail: F.avail,
    },
    retired: S.retired.length,
  }
}

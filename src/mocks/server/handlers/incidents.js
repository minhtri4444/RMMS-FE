import * as sim from '../simulation'
import { route } from '../router'
import { bad, notFound, conflict } from '../errors'
import { invalidate, withToasts } from '../realtime'
import { includeNew } from '../draft'

const { S } = sim
const TONE = { ok: 'ok', acc: 'accent', warn: 'warn', crit: 'crit', '': 'muted' }
const OP = { roles: ['OPERATOR'] }
const catOf = (i) => i.cat || sim.catOf(i.type)

// "<b>đậm</b> thường" → [{ text, bold }] để giao diện vẽ mà không cần chèn HTML
function rich(html) {
  return String(html || '')
    .split(/(<b>.*?<\/b>)/)
    .filter(Boolean)
    .map((part) => (part.startsWith('<b>') ? { text: sim.decodeHtml(part), bold: true } : { text: sim.decodeHtml(part) }))
}

// Sự cố của cả hệ thống, không có robot hay hàng nào phải xử lý (cùng câu chữ với backend)
const SYSTEM_WHY = {
  BROKER_DOWN: 'Robot đang chạy vẫn đi tiếp chuyến đã nhận và giữ lại các tin chưa gửi. Báo IT bật lại broker; robot tự nối lại, gửi bù, rồi Operator bấm xác nhận.',
  AI_DOWN: 'Vẫn điều phối được: các kế hoạch tiếp theo dùng thuật toán dự phòng (đơn khẩn trước, mỗi chuyến một đơn) cho tới khi AI chạy lại.',
  SCHEDULE_LATE: 'Lịch không bị bỏ: robot rảnh đầu tiên đúng loại sẽ chạy lượt này. Operator chỉ cần ghi nhận.',
}

// Robot bị chặn mà tự xử lý không được: thêm lựa chọn “đường đã thông”, robot giữ hàng và đi nốt chuyến (cùng luật với backend)
const blocked = (i) => !!i.selfFailed && !i.asFault
const optionsOf = (i) => (blocked(i) ? ['RESUME', ...sim.incOpts(i)] : sim.incOpts(i))
const OFFLINE = 'Robot đang mất kết nối nên chưa nhận được lệnh chạy tiếp'

const HUMAN_MODE = {
  deliver: 'đang tới chỗ robot, lấy hàng trong robot và giao các điểm còn lại bằng tay',
  pickup: 'đang tới điểm lấy hàng, lấy hàng và giao tay',
  fix: 'đang mang hàng bị lấy nhầm giao bù cho đúng khoa',
}

function summaryDto(i) {
  const [docCode, docState] = sim.docOf(i)
  const sev = sim.sevOf(i)
  const [phaseLabel, phaseTone] = sim.PHASE[sim.phaseOf(i)]
  return {
    id: i.id,
    type: i.type,
    typeName: sim.INC[i.type],
    category: catOf(i),
    categoryName: sim.CAT[catOf(i)],
    robotId: i.robotId,
    status: i.status === 'open' ? 'OPEN' : 'RESOLVED',
    time: sim.hhmm(i.time),
    severity: { key: sev, label: sim.SEV[sev], tone: sev === 'crit' ? 'crit' : sev === 'warn' ? 'warn' : 'muted' },
    phase: { key: sim.phaseOf(i), label: phaseLabel, tone: TONE[phaseTone] || 'muted' },
    doc: { code: docCode, label: sim.DOCST[docState][0], tone: TONE[sim.DOCST[docState][1]] || 'muted', note: sim.DOC_NOTE[docCode.slice(0, 2)] || '' },
  }
}

// Robot mất mạng: tin cuối cùng của robot có thể đã cũ, nên "Coi như robot hỏng" phải kèm câu trả lời hàng đang ở đâu
function cargoCheckOf(i) {
  const r = sim.robot(i.robotId)
  if (i.status !== 'open' || !r || r.connected || !sim.incOpts(i).includes('AS_FAULT')) return null
  const c = sim.cargoOf(r)
  if (c.cargo !== 'pickup' && c.cargo !== 'onboard') return null
  return {
    pickupName: c.pickup ? sim.locName(c.pickup) : null,
    canBeAtPickup: c.cargo === 'pickup',
    tasks: c.remaining.map(sim.task).map((t) => {
      const it = sim.itemOf(t.item)
      return { id: t.id, departmentName: sim.locName(t.dest), slot: t.slot || null, itemName: it ? it.name : null, quantity: t.qty ?? null, unit: t.unit || (it ? it.unit : null) }
    }),
  }
}

// Ghi điều Operator nhìn thấy vào chuyến và đơn, trước khi tính cách xử lý như robot hỏng
function answerCargo(i, { cargo, received = [] }) {
  const check = cargoCheckOf(i)
  if (!check) return
  if (cargo !== 'PICKUP' && cargo !== 'ONBOARD') throw bad('VALIDATION', 'Hệ thống không có tin mới từ robot: chọn hàng đang ở đâu trước khi xử lý như robot hỏng')
  const ids = check.tasks.map((t) => t.id)
  if (cargo === 'PICKUP' ? !check.canBeAtPickup || received.length : received.some((id) => !ids.includes(id))) throw bad('VALIDATION', 'Dữ liệu gửi lên không hợp lệ')
  const who = S.user.name
  if (cargo === 'PICKUP') return sim.tl(i, `${who} đã xem ${i.robotId}: chưa lấy hàng`, who)

  const { tr } = sim.cargoOf(sim.robot(i.robotId))
  const pass = (stop) => Object.assign(stop, { done: true, doneT: S.simT })
  tr.stops.filter((s) => s.kind === 'pickup' && !s.done).forEach(pass)
  ids.map(sim.task).forEach((t) => {
    t.status = 'in_progress'
    if (received.includes(t.id)) Object.assign(t, { status: 'completed', doneT: S.simT, byHuman: who, awaitConfirm: false })
  })
  const left = ids.filter((id) => !received.includes(id))
  tr.stops.filter((s) => s.kind === 'drop' && !s.done && !s.taskIds.some((id) => left.includes(id))).forEach(pass)
  tr.idx = Math.max(0, tr.stops.findIndex((s) => !s.done))
  const seen = !received.length ? 'hàng đang trong robot' : `khoa đã nhận ${received.join(', ')}${left.length ? `, còn trong robot ${left.join(', ')}` : ', robot hết hàng'}`
  sim.tl(i, `${who} đã xem ${i.robotId}: ${seen}`, who)
}

function detailDto(i) {
  const r = sim.robot(i.robotId)
  const ph = sim.phaseOf(i)
  const tasks = i.remaining.map(sim.task).filter(Boolean)
  const cargoCheck = ph === 'decide' ? cargoCheckOf(i) : null
  const dto = {
    ...summaryDto(i),
    selfFailed: !!i.selfFailed,
    robotExists: !!r,
    robotLabel: r ? i.robotId : i.robotId && i.robotId !== '—' ? sim.rname(i.robotId) : null,
    detectedAt: sim.hhmmss(i.time),
    openSeconds: i.status === 'open' ? Math.round(S.simT - i.time) : null,
    resolvedAfterSeconds: i.status !== 'open' && i.resolvedT != null ? Math.round(i.resolvedT - i.time) : null,
    disconnectTimeout: i.type === 'DISCONNECTED' ? S.config.timeout : null,
    cargoNote: sim.MIS_T.includes(i.type) ? rich(sim.misText(i)) : r && (i.cargo || tasks.length) ? rich((cargoCheck ? 'Theo tin cuối cùng của robot: ' : '') + sim.cargoText(i)) : null,
    remaining: i.cargo !== 'route' ? tasks.map((t) => ({ id: t.id, departmentName: sim.locName(t.dest), priority: t.priority })) : [],
    stopsLeft: i.cargo === 'route' ? (i.left || []).map((l) => sim.locName(l)) : [],
    timeline: (i.tl || []).map((x) => ({ time: sim.hhmmss(x.t), text: x.text, who: x.who && x.who !== sim.SYS ? x.who : null })),
    resolution: ph === 'done' ? { text: i.resolution, by: i.by || '' } : null,
    self: null,
    human: null,
    decision: null,
  }
  if (ph === 'self') {
    const f = r && r.selfFix
    dto.self = { max: sim.SELF_MAX, tries: f ? f.tries : sim.SELF_MAX, steps: sim.SELF_STEPS[i.type], secondsLeft: f ? Math.max(0, Math.ceil(f.left)) : null }
  }
  if (ph === 'human') {
    const h = i.human || {}
    const low = i.type === 'LOW_BATTERY'
    dto.human = {
      name: h.name,
      doing: HUMAN_MODE[h.mode] || 'đang làm nốt các điểm còn lại',
      elapsedSeconds: Math.round(S.simT - h.startT),
      confirm:
        i.type === 'WRONG_SLOT'
          ? { label: 'Đã giao bù xong', after: null, hint: null }
          : {
              label: `${h.mode === 'route' ? 'Đã làm nốt các điểm còn lại' : 'Đã lấy hết hàng và giao tay xong'}, robot ${low ? 'về sạc' : 'đi bảo trì'}`,
              after: low ? 'CHARGE' : 'MAINTENANCE',
              hint: h.mode === 'route' ? null : `Không xuất kho lần 2. Lấy hết hàng ra khỏi robot rồi robot mới đi${low ? ' sạc' : ' bảo trì'} (B2).`,
            },
    }
  }
  if (ph === 'decide') {
    const p = i.proposal || { action: 'NOTIFY' }
    const target = p.target && sim.robot(p.target)
    const spare = r ? sim.spare(r) : null
    dto.decision = {
      proposal: {
        action: p.action,
        label: sim.actLabel(i, p.action),
        target: target ? { id: target.id, battery: Math.round(target.battery) } : null,
        note:
          p.action === 'REQUEUE'
            ? 'không còn robot cùng loại rảnh trên tầng (BR-24); có thể thay bằng cử người tới giao tay'
            : p.action === 'HUMAN' && i.cargo === 'route'
              ? 'không còn robot cùng loại rảnh'
              : null,
      },
      why: (blocked(i) ? 'Đường đã thông thì cho robot chạy tiếp: robot giữ nguyên hàng và đi nốt chuyến. ' : '') + (SYSTEM_WHY[i.type] || sim.cargoWhy(i)) + (cargoCheck && i.type === 'DISCONNECTED' ? ' Robot mất mạng có thể vẫn đang chạy, nên cần tới xem hàng đang ở đâu trước.' : ''),
      options: optionsOf(i)
        .filter((o) => o !== p.action)
        .map((o) => {
          const reason = o === 'REASSIGN' && !spare ? 'Không có robot cùng loại đang rảnh và đủ pin' : o === 'RESUME' && !r?.connected ? OFFLINE : null
          return { action: o, label: sim.actLabel(i, o), disabled: !!reason, disabledReason: reason }
        }),
      // dùng cho hộp "Cử Operator đến xử lý"
      humanTask:
        i.type === 'WRONG_SLOT'
          ? 'gọi khoa xác nhận rồi mang hàng bị lấy nhầm giao bù cho đúng khoa'
          : i.cargo === 'onboard'
            ? 'tới chỗ robot, lấy hàng trong robot và giao các điểm còn lại bằng tay'
            : i.cargo === 'pickup'
              ? 'tới điểm lấy hàng, lấy hàng và giao bằng tay'
              : 'tới làm nốt các điểm còn lại',
      operators: S.users
        .filter((u) => u.role === 'op' && u.active && (!r || u.floor === r.floor)) // người tầng nào lo tầng đó
        .map((u) => ({ name: u.name, busyWith: S.incidents.filter((x) => x.status === 'open' && x.human && x.human.name === u.name).length, isMe: !!S.user && S.user.name === u.name })),
      cargoCheck,
    }
  }
  return dto
}

route('GET', '/incidents', ({ query }) =>
  sim.inFloor(() => {
    const all = S.incidents
    const open = all.filter((i) => i.status === 'open')
    const groups = [
      ['open', 'Đang mở', open],
      ['ROBOT', 'Robot', all.filter((i) => catOf(i) === 'ROBOT')],
      ['MISSION', 'Nhiệm vụ', all.filter((i) => catOf(i) === 'MISSION')],
      ['SYSTEM', 'Hệ thống', all.filter((i) => catOf(i) === 'SYSTEM')],
      ['all', 'Tất cả', all],
    ]
    const cur = groups.find((g) => g[0] === query.filter) || groups[0]
    const list = [...cur[2]].sort((a, b) => (a.status === 'open' ? 0 : 1) - (b.status === 'open' ? 0 : 1) || b.time - a.time)
    const IS = sim.incStats(sim.liveDay().incs)
    const done = all.filter((i) => i.status !== 'open')
    return {
      filter: cur[0],
      filters: groups.map(([key, label, items]) => ({ key, label, count: items.length })),
      items: list.map(summaryDto),
      defaultId: (open[0] || list[0] || {}).id || null,
      stats: {
        open: open.length,
        oldestOpenSeconds: open.length ? Math.round(S.simT - Math.min(...open.map((i) => i.time))) : null,
        resolved: done.length,
        byOperator: IS.op,
        auto: IS.auto,
        avgOperatorSeconds: IS.avgOp,
        deliveredByHuman: S.tasks.filter((t) => t.byHuman).length,
        total: all.length,
      },
    }
  }),
)

const find = (id) => {
  const i = sim.inFloor(() => S.incidents.find((x) => x.id === id))
  if (!i) throw notFound('Không có sự cố này')
  return i
}

route('GET', '/incidents/:id', ({ params }) => sim.inFloor(() => detailDto(find(params.id))))

// Operator xử lý sự cố. body: { action, assignee?, after?, reason?, cargo?, received? } — xem bảng hành động ở mục 9 Danh sách API.
// Sai giai đoạn hoặc không được phép: 409 ACTION_NOT_ALLOWED (mục 9), câu tiếng Việt cho biết vì sao
route('POST', '/incidents/:id/actions', ({ params, body }) => {
  const i = find(params.id)
  if (i.status !== 'open') throw conflict('ACTION_NOT_ALLOWED', 'Sự cố này đã được xử lý')
  const ph = sim.phaseOf(i)
  const a = body.action
  const resume = a === 'RESUME' || (a === 'ACCEPT' && i.proposal?.action === 'RESUME')
  if (ph === 'decide' && resume && optionsOf(i).includes('RESUME') && !sim.robot(i.robotId)?.connected) throw conflict('ROBOTS_OFFLINE', OFFLINE)
  if (ph === 'decide' && (a === 'AS_FAULT' || (a === 'ACCEPT' && i.proposal?.action === 'AS_FAULT'))) answerCargo(i, body)
  const { messages } = withToasts(() => {
    if (a === 'HUMAN_DONE') {
      if (ph !== 'human') throw conflict('ACTION_NOT_ALLOWED', 'Sự cố không ở bước giao tay')
      const after = body.after === 'MAINTENANCE' ? 'MAINT' : body.after || undefined
      sim.resolve(i, 'HUMAN_DONE', null, { after })
    } else if (ph !== 'decide') throw conflict('ACTION_NOT_ALLOWED', 'Sự cố này không chờ Operator quyết định')
    else if (a === 'HUMAN' || (a === 'ACCEPT' && i.proposal && i.proposal.action === 'HUMAN')) {
      if (!body.assignee) throw bad('VALIDATION', 'Chọn Operator được cử')
      sim.resolve(i, 'HUMAN', null, { name: body.assignee })
    } else if (a === 'FAIL') sim.resolve(i, 'FAIL', body.reason || 'Khác')
    else if (a === 'ACCEPT' || (i.proposal && a === i.proposal.action)) sim.sim.incAccept({ id: i.id })
    else if (optionsOf(i).includes(a)) sim.sim.incOther({ id: i.id, a })
    else throw conflict('ACTION_NOT_ALLOWED', 'Cách xử lý không hợp lệ cho sự cố này')
  })
  includeNew('Tự soạn vì có đơn được trả về')
  invalidate('incidents', 'tasks', 'trips', 'robots', 'events')
  return { incident: sim.inFloor(() => detailDto(i)), messages }
}, OP)

// ---------- Giả lập tình huống (chỉ có ở mock, tương ứng POST /dev/scenarios) ----------
const STATE_VN = { moving: 'đang đi', stopped: 'đang dừng', returning: 'về trạm', idle: 'rảnh', charging: 'đang sạc', maintenance: 'bảo trì', fault: 'lỗi', suspended: 'tạm ngưng' }
const CARGO_VN = { onboard: 'hàng đã lên robot', pickup: 'hàng còn ở điểm lấy', route: 'chuyến định kỳ', none: 'không còn điểm giao' }
const DOC_ROWS = [
  ['A1', 'Người nhận vắng', 'part', 'Bật “Có khoa không lấy hàng” ở thanh trên (khoảng 1/7 đơn)'],
  ['A2', 'Lấy hàng nhưng quên bấm nút', 'ok', 'Tự xảy ra: khoảng 1/5 ngăn khoa quên bấm nút, robot tự đi sau 15 giây'],
  ['A3', 'Bấm nút khi ngăn còn hàng', 'ok', 'Giả lập: “Bấm nút khi ngăn còn hàng”'],
  ['A4', 'Lấy nhầm ngăn của điểm khác', 'prop', 'Giả lập: “Khoa lấy nhầm ngăn của điểm sau”'],
  ['A5', 'Điểm lấy chưa xếp đủ hàng', 'prop', 'Giả lập: “Điểm lấy chưa xếp đủ hàng”'],
  ['B1', 'Robot hỏng khi chưa lấy hàng', 'ok', 'Giả lập “Robot báo lỗi” ngay sau khi phát lệnh'],
  ['B2', 'Robot hỏng khi đã lấy hàng', 'ok', 'Giả lập “Robot báo lỗi” sau khi robot rời điểm lấy'],
  ['B3', 'Robot bị chặn đường', 'ok', 'Giả lập vật cản, đường đông, đi sai hướng; chọn tự xử lý thành công hay thất bại'],
  ['B4', 'Không còn đường đi', 'prop', 'Giả lập: “Không còn đường đi”'],
  ['B5', 'Robot mất kết nối', 'none', 'Giả lập: “Mất kết nối”, kết nối lại ở màn Chi tiết robot'],
  ['B6', 'Pin yếu giữa chuyến', 'none', 'Giả lập: “Pin còn 15%” (cảnh báo) hoặc “Pin còn 8%” (đề xuất cũ: coi là sự cố)'],
  ['B7', 'Hai robot gặp nhau trên một đoạn', 'none', 'Giả lập “B7”; chưa có luật, prototype cho robot đến sau dừng chờ rồi đi tiếp'],
  ['C1–C3', 'Dòng import sai, vượt định mức ngăn, món không chở bằng robot', 'ok', 'Màn Tạo nhiệm vụ, file mẫu có sẵn dòng lỗi'],
  ['C4', 'Operator tạo nhầm', 'ok', 'Hàng chờ: Sửa / Huỷ khi chưa phát lệnh'],
  ['C5', 'Không có robot rảnh', 'part', 'Đơn nằm ở Hàng chờ, điểm ưu tiên tăng theo thời gian chờ'],
  ['E1', 'Tới giờ lịch mà không có robot', 'none', 'Giả lập “E1”, hoặc lịch định kỳ chờ robot quá hạn'],
  ['E2', 'Trạm sạc đầy', 'none', 'Robot chờ cổng sạc (màn Trạm sạc)'],
  ['E3', 'AI Scheduler không phản hồi', 'none', 'Giả lập “E3” hoặc bật “AI không phản hồi” ở thanh trên'],
  ['E4', 'MQTT broker ngừng chạy', 'none', 'Giả lập “E4”: mọi robot mất kết nối, Operator xác nhận broker chạy lại'],
]

route('GET', '/dev/scenarios', ({ query }) =>
  sim.inFloor(() => {
    const code = sim.SCN.some((x) => x[0] === query.code) ? query.code : 'B2'
    const need = sim.scnOf(code)[3]
    const label = (r) => {
      const c = sim.cargoOf(r)
      return `${r.id} · ${r.floor} · ${STATE_VN[r.state] || r.state}${r.connected ? '' : ' · mất kết nối'}${c.tr ? ` · ${c.tr.id} ${CARGO_VN[c.cargo]}` : ''}`
    }
    const ready = need === 'none' ? [] : S.robots.filter((r) => sim.scnOk(r, need))
    const forward = need === 'none' || need === 'idle' ? [] : S.robots.filter((r) => !sim.scnOk(r, need) && sim.scnCan(r, need))
    return {
      scenario: code,
      groups: Object.entries(sim.SCN_G).map(([g, name]) => ({ label: name, items: sim.SCN.filter((x) => x[1] === g).map((x) => ({ code: x[0], label: x[2] })) })),
      needsRobot: need !== 'none',
      autoLabel: `Tự chọn${need === 'idle' ? '' : ' (hoặc tạo chuyến mẫu)'}`,
      ready: ready.map((r) => ({ id: r.id, label: label(r) })),
      forward: forward.map((r) => ({ id: r.id, label: label(r) })),
      hint:
        `Cần: ${sim.NEED[need]}. ` +
        (need === 'none'
          ? ''
          : ready.length
            ? `Có ${ready.length} robot đang ở đúng trạng thái.`
            : need === 'idle'
              ? 'Hiện không có robot rảnh.'
              : forward.length
                ? `Chưa có robot ở đúng thời điểm; sẽ tua nhanh ${forward[0].id}.`
                : 'Chưa có robot nào đang chạy; sẽ tạo chuyến mẫu cho một robot rảnh.'),
      docRows: DOC_ROWS.map(([c, name, st, how]) => ({ code: c, name, state: sim.DOCST[st][0], tone: TONE[sim.DOCST[st][1]] || 'muted', how })),
    }
  }),
)

route('POST', '/dev/scenarios', ({ body }) => {
  if (!sim.SCN.some((x) => x[0] === body.code)) throw bad('VALIDATION', 'Không có tình huống này')
  const before = S.incidents.length
  S.sim.scn = body.code
  S.sim.robot = body.robotId || ''
  const { messages } = withToasts(() => sim.scnRun())
  invalidate('incidents', 'tasks', 'trips', 'robots', 'events', 'plans', 'dev')
  const created = S.incidents[before]
  return { incidentId: created ? created.id : null, messages }
}, OP)

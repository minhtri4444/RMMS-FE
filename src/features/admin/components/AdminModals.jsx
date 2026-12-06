import { Fragment, useState } from 'react'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useCommand } from '../../../hooks/useCommand'
import { LOCATION_KIND, ROOM_KINDS, isStationKind } from '../../../constants/locations'

const hint = { fontSize: 12.5, margin: 0 }

// floorModal() của engine: thêm tầng (chép bố cục từ tầng có sẵn) hoặc sửa tên, mô tả
export function FloorModal({ floor, floors, onClose }) {
  const run = useCommand()
  const edit = !!floor
  const [form, setForm] = useState({ code: floor?.code || '', name: floor?.name || '', description: floor?.description || '', copyFrom: floors[0]?.code || '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      if (edit) await run('floors.update', { code: floor.code, name: form.name.trim(), description: form.description.trim() }, { silent: true })
      else await run('floors.create', { code: form.code, name: form.name.trim(), description: form.description.trim(), copyFrom: form.copyFrom || null }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={edit ? `Sửa tầng ${floor.code}` : 'Thêm tầng'} onClose={onClose}>
      <div className="form">
        <label className="f">
          Mã tầng{edit ? ' (không đổi, đã gắn với vị trí và lịch sử)' : ''}
          <input value={form.code} onChange={set('code')} readOnly={edit} maxLength={8} placeholder="VD: F4" />
        </label>
        <label className="f">
          Tên hiển thị
          <input value={form.name} onChange={set('name')} maxLength={60} placeholder="VD: Tầng 4 — Khối Nhi" />
        </label>
        <label className="f" style={{ gridColumn: '1/-1' }}>
          Mô tả (tuỳ chọn)
          <input value={form.description} onChange={set('description')} maxLength={100} placeholder="VD: Nhi, Sơ sinh, Phòng khám chiều" />
        </label>
        {!edit && (
          <label className="f" style={{ gridColumn: '1/-1' }}>
            Bản đồ ban đầu
            <select value={form.copyFrom} onChange={set('copyFrom')}>
              {floors.map((f) => (
                <option key={f.code} value={f.code}>
                  Sao chép bố cục từ {f.name}
                </option>
              ))}
              <option value="">Bản đồ trống (tự đặt điểm ở màn Vị trí)</option>
            </select>
          </label>
        )}
      </div>
      <p className="muted" style={hint}>
        {edit
          ? 'Đổi tên chỉ đổi cách hiển thị. Mã vị trí, robot và lịch sử không bị ảnh hưởng.'
          : 'Sao chép bố cục để dựng nhanh tầng giống tầng đã có (vị trí, trạm sạc, điểm rác), sau đó sửa tên và toạ độ cho khớp thực tế. Ảnh nền tải lên ở thẻ tầng.'}
      </p>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel={edit ? 'Lưu' : 'Thêm'} busy={busy} />
    </Modal>
  )
}

// locModal() của engine. Thêm: place = { floor, x, y, code } (chỗ vừa bấm trên bản đồ); sửa: location
export function LocationModal({ location, place, onClose, onDone }) {
  const run = useCommand()
  const edit = !!location
  const room = edit && !!location.room
  const kinds = room ? ROOM_KINDS : Object.keys(LOCATION_KIND)
  const use = edit ? location.usedBy || [] : []
  const [form, setForm] = useState({
    code: edit ? location.code : place.code,
    name: edit ? location.name : 'Điểm mới',
    kind: edit ? location.kind : 'WASTE_POINT',
    ports: String(edit && location.ports ? location.ports : 1),
    x: String(edit && location.x != null ? Math.round(location.x) : ''),
    y: String(edit && location.y != null ? Math.round(location.y) : ''),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    setBusy(true)
    setError('')
    const ports = isStationKind(form.kind) ? Math.round(+form.ports || 1) : null
    try {
      if (edit) {
        const body = { code: location.code, name: form.name.trim(), kind: form.kind, ports }
        if (!room) Object.assign(body, { x: form.x === '' ? null : +form.x, y: form.y === '' ? null : +form.y })
        await run('locations.update', body, { silent: true })
      } else {
        await run('locations.create', { code: form.code, name: form.name.trim(), kind: form.kind, floor: place.floor, x: place.x, y: place.y, ports }, { silent: true })
      }
      onDone?.()
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={edit ? `Sửa vị trí ${location.code}` : `Thêm điểm tại (${Math.round(place.x)}, ${Math.round(place.y)})`} onClose={onClose}>
      <div className="form">
        <label className="f">
          Mã{edit ? ' (không đổi)' : ''}
          <input value={form.code} onChange={set('code')} readOnly={edit} maxLength={24} />
        </label>
        <label className="f">
          Tên
          <input value={form.name} onChange={set('name')} maxLength={60} />
        </label>
        <label className="f" style={{ gridColumn: '1/-1' }}>
          Loại
          <select value={form.kind} onChange={set('kind')}>
            {kinds.map((k) => (
              <option key={k} value={k}>
                {LOCATION_KIND[k]}
              </option>
            ))}
          </select>
        </label>
        {!room && (
          <label className="f">
            Số cổng sạc (chỉ cho trạm sạc)
            <input type="number" min="1" max="8" value={form.ports} onChange={set('ports')} />
          </label>
        )}
        {edit && !room && (
          <>
            <label className="f">
              Toạ độ x (0 đến 1000)
              <input type="number" min="0" max="1000" value={form.x} onChange={set('x')} />
            </label>
            <label className="f">
              Toạ độ y (0 đến 440)
              <input type="number" min="0" max="440" value={form.y} onChange={set('y')} />
            </label>
          </>
        )}
      </div>
      {room && <p className="muted" style={hint}>Phòng có ô cố định trên bản đồ nên chỉ đổi tên và loại.</p>}
      {use.length > 0 && <p className="muted" style={hint}>Đang được dùng: {use.join('; ')}. Vì vậy chưa đổi loại được.</p>}
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel={edit ? 'Lưu' : 'Thêm'} busy={busy} />
    </Modal>
  )
}

// confirmModal() của engine: có danh sách chặn thì chỉ còn nút Đóng.
// onConfirm ném lỗi có extra.references (FLOOR_IN_USE, LOCATION_IN_USE) thì danh sách đó hiện thành lý do chặn.
export function BlockedConfirm({ title, children, blockers = [], confirmLabel, onConfirm, onClose }) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [found, setFound] = useState([])
  const list = blockers.length ? blockers : found
  const submit = async () => {
    setBusy(true)
    try {
      await onConfirm()
    } catch (err) {
      const refs = err.extra?.references
      if (Array.isArray(refs) && refs.length) setFound(refs)
      else setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal title={title} onClose={onClose}>
      {children}
      {list.length > 0 && (
        <div className="note crit">
          <b>Chưa thực hiện được:</b>
          <ul className="plain" style={{ margin: '6px 0 0' }}>
            {list.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        </div>
      )}
      <ModalFooter
        error={error}
        onClose={onClose}
        onSubmit={list.length ? null : submit}
        submitLabel={confirmLabel}
        busy={busy}
        danger
        closeLabel={list.length ? 'Đóng' : 'Quay lại'}
      />
    </Modal>
  )
}

// Khoá một đoạn đường của bản đồ đang dùng (D3), kèm lý do
export function EdgeLockModal({ floor, edge, onClose }) {
  const run = useCommand()
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async () => {
    setBusy(true)
    try {
      await run('maps.edge', { floor, code: edge.code, blocked: true, reason: reason.trim() }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal title={`Khoá đoạn ${edge.from} — ${edge.to}`} onClose={onClose}>
      <label className="f">
        Lý do (tuỳ chọn)
        <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={200} placeholder="VD: Đang sửa sàn, đặt giường tạm" />
      </label>
      <p className="muted" style={hint}>
        Kế hoạch mới tìm đường vòng không qua đoạn này. Điểm không còn đường tới thì nhiệm vụ ở lại hàng chờ cho tới khi mở lại. Chuyến đang chạy không đổi.
      </p>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Khoá đoạn" busy={busy} danger />
    </Modal>
  )
}

const RPFX = { MED_CART: 'MED', SUPPLY_CART: 'SUP', WASTE_CART: 'WASTE', CLEAN_BOT: 'CLEAN' }
// nextRobotId() của engine: mã kế tiếp chưa dùng (kể cả mã của robot đã xoá)
function nextRobotId(type, taken) {
  const p = RPFX[type] || String(type).split('_')[0]
  let n = 1
  let id
  do id = `${p}-${String(n++).padStart(2, '0')}`
  while (taken.has(id))
  return id
}

// robotModal() của engine. Robot đã có lịch sử (không nằm trong fresh) thì không đổi loại và tầng (BR-29).
export function RobotModal({ robot, fresh = true, taken, floors, types, locations, onClose }) {
  const run = useCommand()
  const edit = !!robot
  const [form, setForm] = useState(() => {
    if (edit) return { id: robot.id, type: robot.type, floor: robot.floor, home: robot.home, note: robot.note || '' }
    const type = 'MED_CART'
    const id = nextRobotId(type, taken)
    return { id, auto: id, type, floor: floors[0]?.code || '', home: '', note: '' }
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const T = types.find((t) => t.code === form.type) || {}
  const homes = locations.filter((l) => l.floor === form.floor && l.kind === T.homeKind)
  const home = homes.some((h) => h.code === form.home) ? form.home : homes[0]?.code || ''
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setType = (e) => {
    const type = e.target.value
    setForm((f) => {
      if (edit || type === f.type) return { ...f, type }
      const auto = nextRobotId(type, taken)
      return { ...f, type, auto, id: f.id.trim().toUpperCase() === f.auto ? auto : f.id }
    })
  }

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      const body = { type: form.type, floor: form.floor, home, note: form.note.trim() }
      if (edit) await run('robots.update', { id: robot.id, ...body }, { silent: true })
      else await run('robots.create', { id: form.id, ...body }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={edit ? `Sửa robot ${robot.id}` : 'Đăng ký robot'} onClose={onClose}>
      <div className="form">
        <label className="f">
          Mã robot{edit ? ' (không đổi, gắn với MQTT topic)' : ''}
          <input value={form.id} onChange={set('id')} readOnly={edit} maxLength={20} autoComplete="off" />
        </label>
        <label className="f">
          Loại
          <select value={form.type} onChange={setType} disabled={!fresh}>
            {types.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          Tầng
          <select value={form.floor} onChange={set('floor')} disabled={!fresh}>
            {floors.map((f) => (
              <option key={f.code} value={f.code}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
        <label className="f">
          Trạm sạc / nhà
          <select value={home} onChange={set('home')}>
            {homes.length ? (
              homes.map((h) => (
                <option key={h.code} value={h.code}>
                  {h.name}
                </option>
              ))
            ) : (
              <option value="">— chưa có —</option>
            )}
          </select>
        </label>
        <label className="f">
          Số ngăn
          <input value={T.slots || 'Không có ngăn'} readOnly />
        </label>
        <label className="f" style={{ gridColumn: '1/-1' }}>
          Ghi chú (tuỳ chọn)
          <input value={form.note} onChange={set('note')} maxLength={80} placeholder="VD: Robot dự phòng, thay pin tháng 11" />
        </label>
      </div>
      {edit && !fresh && (
        <p className="muted" style={hint}>
          Robot đã có lịch sử vận hành nên không đổi loại và tầng (BR-29). Cần chuyển tầng thì xoá rồi đăng ký lại.
        </p>
      )}
      {!homes.length && (
        <div className="note warn">
          Tầng này chưa có điểm “{T.homeLabel}” ({LOCATION_KIND[T.homeKind]}). Thêm điểm đó ở màn Vị trí &amp; điểm dừng trước.
        </div>
      )}
      <p className="muted" style={hint}>
        Số ngăn lấy theo loại robot, sửa ở màn Loại nhiệm vụ &amp; luật.{edit ? '' : ' Robot mới gửi trạng thái đầu tiên thì chuyển sang Sẵn sàng.'}
      </p>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel={edit ? 'Lưu' : 'Đăng ký'} busy={busy} disabled={!homes.length} />
    </Modal>
  )
}

// rtypeModal() của engine: mã loại không đổi; số ngăn × tải mỗi ngăn không vượt tải trọng
export function RtypeModal({ type: t, onClose }) {
  const run = useCommand()
  const [form, setForm] = useState({
    name: t.name,
    slots: String(t.slots || 0),
    speed: String(t.speed),
    slotKg: String(t.slotKg || 0),
    payload: String(t.payload),
    homeLabel: t.homeLabel || '',
    description: t.description || '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const num = (v) => (String(v).trim() === '' ? null : +v)

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await run('robotTypes.update', {
        code: t.code,
        name: form.name.trim(),
        slots: t.slots ? num(form.slots) : null,
        speed: num(form.speed),
        slotKg: t.slots ? num(form.slotKg) : null,
        payload: num(form.payload),
        homeLabel: form.homeLabel.trim(),
        description: form.description.trim(),
      }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Sửa loại robot" onClose={onClose}>
      <p className="muted" style={{ margin: '-8px 0 0', fontSize: 12.5 }}>
        <span className="mono">{t.code}</span> · mã loại không đổi.
      </p>
      <div className="form">
        <label className="f">
          Tên hiển thị
          <input value={form.name} onChange={set('name')} maxLength={40} />
        </label>
        <label className="f">
          Số ngăn chứa hàng{t.slots ? '' : ' (loại này không có ngăn)'}
          <input type="number" min="1" max="12" value={form.slots} onChange={set('slots')} disabled={!t.slots} />
        </label>
        <label className="f">
          Tốc độ chạy (m/s)
          <input type="number" min="0.1" max="3" step="0.1" value={form.speed} onChange={set('speed')} />
        </label>
        <label className="f">
          Tải tối đa mỗi ngăn (kg){t.slots ? '' : ' (không có ngăn)'}
          <input type="number" min="0.5" max="50" step="0.5" value={form.slotKg} onChange={set('slotKg')} disabled={!t.slots} />
        </label>
        <label className="f">
          Tải trọng tối đa ({t.payloadUnit || 'kg'})
          <input type="number" min="1" max="200" value={form.payload} onChange={set('payload')} />
        </label>
        <label className="f">
          Nơi robot về nghỉ và sạc
          <input value={form.homeLabel} onChange={set('homeLabel')} maxLength={40} />
        </label>
        <label className="f" style={{ gridColumn: '1/-1' }}>
          Mô tả
          <input value={form.description} onChange={set('description')} maxLength={100} />
        </label>
      </div>
      <p className="muted" style={hint}>
        Số ngăn áp dụng cho {t.robotCount} robot đang có loại này (BR-11). Số ngăn × tải mỗi ngăn không vượt tải trọng. Robot khác loại không thay nhau (BR-13).
      </p>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Lưu" busy={busy} />
    </Modal>
  )
}

// itemModal() của engine
export function ItemModal({ item: i, missionType: m, robotType: rt, onClose }) {
  const run = useCommand()
  const [form, setForm] = useState({ name: i.name, unit: i.unit, kg: String(i.kg), cap: String(i.capPerSlot), pack: i.pack || '', lim: i.limitedBy || '' })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const num = (v) => (String(v).trim() === '' ? null : +v)

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await run('items.update', {
        code: i.code,
        name: form.name.trim(),
        unit: form.unit.trim(),
        kg: num(form.kg),
        capPerSlot: num(form.cap),
        pack: form.pack.trim(),
        limitedBy: form.lim.trim(),
      }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Sửa mặt hàng" onClose={onClose}>
      <p className="muted" style={{ margin: '-8px 0 0', fontSize: 12.5 }}>
        <span className="mono">{i.code}</span> · {m?.name} · {rt?.name}: ngăn {rt?.slotSize || ''}, tối đa {rt?.slotKg} kg mỗi ngăn.
      </p>
      <div className="form">
        <label className="f">
          Tên mặt hàng
          <input value={form.name} onChange={set('name')} maxLength={50} />
        </label>
        <label className="f">
          Đơn vị tính
          <input value={form.unit} onChange={set('unit')} maxLength={12} />
        </label>
        <label className="f">
          Khối lượng một đơn vị (kg)
          <input type="number" min="0.001" max="30" step="0.001" value={form.kg} onChange={set('kg')} />
        </label>
        <label className="f">
          Số lượng tối đa mỗi ngăn
          <input type="number" min="1" max="500" value={form.cap} onChange={set('cap')} />
        </label>
        <label className="f">
          Quy cách đóng gói
          <input value={form.pack} onChange={set('pack')} maxLength={60} />
        </label>
        <label className="f">
          Giới hạn bởi
          <input value={form.lim} onChange={set('lim')} maxLength={40} placeholder="VD: Thể tích ngăn" />
        </label>
      </div>
      <p className="muted" style={hint}>
        Tối đa mỗi ngăn × khối lượng một đơn vị phải ≤ {rt?.slotKg} kg. Đổi sức chứa chỉ áp dụng cho các dòng nhập sau; đơn đã tạo giữ nguyên.
      </p>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Lưu" busy={busy} />
    </Modal>
  )
}

const PICK_KINDS = ['PHARMACY', 'STORAGE', 'SPECIMEN']

// mtypeModal() của engine
export function MtypeModal({ type: m, robotTypes, floors, locations, onClose }) {
  const run = useCommand()
  const batch = m.mode === 'BATCH'
  const rts = robotTypes.filter((t) => (batch ? t.slots > 0 : t.slots === 0))
  const [form, setForm] = useState({ name: m.name, robot: m.robotType, desc: m.description || '', to: String(m.confirmTimeout || 180), pickups: { ...(m.pickups || {}) } })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const setPickup = (floor) => (e) => setForm((f) => ({ ...f, pickups: { ...f.pickups, [floor]: e.target.value } }))

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      const pickups = Object.fromEntries(Object.entries(form.pickups).filter(([, v]) => v))
      await run('missionTypes.update', {
        code: m.code,
        name: form.name.trim(),
        robotType: form.robot,
        description: form.desc.trim(),
        pickups: batch ? pickups : null,
        confirmTimeout: batch ? (String(form.to).trim() === '' ? null : +form.to) : null,
      }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Sửa loại nhiệm vụ" onClose={onClose}>
      <p className="muted" style={{ margin: '-8px 0 0', fontSize: 12.5 }}>
        <span className="mono">{m.code}</span> · {batch ? 'Nhập theo lô' : 'Chạy theo lịch định kỳ'}. Cách nhận việc cố định theo Final Scope.
      </p>
      <div className="form">
        <label className="f">
          Tên hiển thị
          <input value={form.name} onChange={set('name')} maxLength={40} />
        </label>
        <label className="f">
          Robot thực hiện
          <select value={form.robot} onChange={set('robot')}>
            {rts.map((t) => (
              <option key={t.code} value={t.code}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label className="f" style={{ gridColumn: '1/-1' }}>
          Mô tả
          <input value={form.desc} onChange={set('desc')} maxLength={100} />
        </label>
        {batch && (
          <label className="f">
            Thời gian chờ khoa lấy hàng (giây)
            <input type="number" min="30" max="1800" value={form.to} onChange={set('to')} />
          </label>
        )}
      </div>
      {batch ? (
        <>
          <h2 style={{ fontSize: 14, marginTop: 4 }}>Điểm lấy hàng theo tầng (BR-04)</h2>
          <div className="flow">
            {floors.map((f) => {
              const options = locations.filter((l) => l.floor === f.code && PICK_KINDS.includes(l.kind))
              const cur = m.pickupOf?.[f.code]
              return (
                <Fragment key={f.code}>
                  <label className="kv">
                    <span>{f.name}</span>
                    <select value={form.pickups[f.code] || ''} onChange={setPickup(f.code)}>
                      <option value="">Mặc định theo loại điểm ({LOCATION_KIND[m.pickupKind] || m.pickupKind})</option>
                      {options.map((l) => (
                        <option key={l.code} value={l.code}>
                          {l.name} · {l.code}
                        </option>
                      ))}
                    </select>
                  </label>
                  <div className="muted kv-s">
                    Đang dùng: {cur ? <b>{cur.name}</b> : <span style={{ color: 'var(--warn)' }}>chưa có điểm lấy, nhiệm vụ loại này bị từ chối khi nhập</span>}
                  </div>
                </Fragment>
              )
            })}
          </div>
          <p className="muted" style={hint}>
            Điểm giao vẫn là khoa hoặc phòng nhận cùng tầng (BR-05). Thêm điểm lấy mới ở màn Vị trí &amp; điểm dừng.
          </p>
        </>
      ) : (
        <p className="muted" style={hint}>
          Điểm đi qua: {m.code === 'WASTE_COLLECTION' ? 'mọi điểm gom rác của tầng, kết thúc ở trạm rác' : 'mọi đoạn hành lang của tầng'}. Thêm hoặc bớt điểm ở màn Vị trí &amp; điểm dừng.
        </p>
      )}
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Lưu" busy={busy} />
    </Modal>
  )
}

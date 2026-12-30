import { Fragment, useState } from 'react'
import { Copy, FileJson } from 'lucide-react'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useCommand } from '../../../hooks/useCommand'
import { LOCATION_KIND, ROOM_KINDS, isStationKind } from '../../../constants/locations'
import { homesFor } from '../../../utils/robotHome'

const hint = { fontSize: 12.5, margin: 0 }

// floorModal() của engine: thêm tầng (mới hoàn toàn hoặc sao chép bố cục) / sửa tên, mô tả
export function FloorModal({ floor, floors, onClose }) {
  const run = useCommand()
  const edit = !!floor
  const [mode, setMode] = useState('blank') // 'blank' | 'copy'
  const [form, setForm] = useState({
    code: floor?.code || '',
    name: floor?.name || '',
    description: floor?.description || '',
    copyFrom: floors[0]?.code || '',
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      if (edit) {
        await run('floors.update', { code: floor.code, name: form.name.trim(), description: form.description.trim() }, { silent: true })
      } else {
        await run(
          'floors.create',
          { code: form.code, name: form.name.trim(), description: form.description.trim(), copyFrom: mode === 'copy' ? form.copyFrom || null : null },
          { silent: true },
        )
      }
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={edit ? `Sửa thông tin ${floor.code}` : 'Thêm tầng mới'} onClose={onClose} wide={!edit}>
      {!edit && (
        <div className="mode-grid" role="radiogroup" aria-label="Cách khởi tạo tầng">
          <button type="button" role="radio" aria-checked={mode === 'blank'} className={`mode-card ${mode === 'blank' ? 'on' : ''}`} onClick={() => setMode('blank')}>
            <span className="mode-ic">
              <FileJson size={18} />
            </span>
            <span className="mode-body">
              <b>Tạo tầng mới (JSON + ảnh nền)</b>
              <small>Tải bản đồ node/edge riêng, rồi gắn ảnh mặt bằng và đặt tên phòng.</small>
            </span>
          </button>
          <button
            type="button"
            role="radio"
            aria-checked={mode === 'copy'}
            className={`mode-card ${mode === 'copy' ? 'on' : ''}`}
            disabled={!floors.length}
            onClick={() => setMode('copy')}
          >
            <span className="mode-ic">
              <Copy size={18} />
            </span>
            <span className="mode-body">
              <b>Sao chép từ tầng đã có</b>
              <small>Nhân bản nhanh sơ đồ và vị trí từ một tầng có sẵn để chỉnh sửa.</small>
            </span>
          </button>
        </div>
      )}

      <div className="form" style={{ gridTemplateColumns: '1fr 2fr', gap: 14 }}>
        <label className="f">
          Mã tầng{edit ? ' (cố định)' : ''}
          <input value={form.code} onChange={set('code')} readOnly={edit} maxLength={8} placeholder="VD: F4" />
        </label>
        <label className="f">
          Tên hiển thị
          <input value={form.name} onChange={set('name')} maxLength={60} placeholder="VD: Tầng 4 — Khối Ngoại" />
        </label>
        <label className="f" style={{ gridColumn: '1/-1' }}>
          Mô tả (tuỳ chọn)
          <input value={form.description} onChange={set('description')} maxLength={100} placeholder="VD: Phòng khám, Hậu phẫu, Xét nghiệm" />
        </label>
        {!edit && mode === 'copy' && (
          <label className="f" style={{ gridColumn: '1/-1' }}>
            Sao chép bố cục từ tầng
            <select value={form.copyFrom} onChange={set('copyFrom')}>
              {floors.map((f) => (
                <option key={f.code} value={f.code}>
                  {f.name} ({f.code})
                </option>
              ))}
            </select>
          </label>
        )}
      </div>

      {edit && <p className="muted" style={hint}>Đổi tên chỉ thay đổi hiển thị; mã vị trí, robot và lịch sử được giữ nguyên.</p>}
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel={edit ? 'Lưu thay đổi' : 'Tạo tầng'} busy={busy} />
    </Modal>
  )
}

// locModal() của engine. Thêm: place = { floor, x, y, code } (chỗ vừa bấm trên bản đồ); sửa: location
// Vị trí = TÊN cho một điểm (node) có sẵn trong file bản đồ. Không còn đặt điểm ở chỗ trống / sửa toạ độ:
// tạo mới thì gắn thẳng vào node (mapNodeCode), sửa thì chỉ đổi tên, loại, số cổng sạc.
// Điểm trạm sạc (CHARGER) chỉ được là trạm sạc; điểm dừng (STOP) là các loại còn lại.
const STATION_KINDS = ['CHARGER', 'CLEAN_STATION']
const STOP_KINDS = Object.keys(LOCATION_KIND).filter((k) => !STATION_KINDS.includes(k))

export function LocationModal({ location, place, onClose, onDone }) {
  const run = useCommand()
  const edit = !!location
  const room = edit && !!location.room
  const station = edit ? isStationKind(location.kind) : place.node.type === 'CHARGER'
  const kinds = room ? ROOM_KINDS : station ? STATION_KINDS : STOP_KINDS
  const use = edit ? location.usedBy || [] : []
  const [form, setForm] = useState({
    code: edit ? location.code : place.code,
    name: edit ? location.name : '',
    kind: edit ? location.kind : station ? 'CHARGER' : 'DEPT',
    ports: String(edit && location.ports ? location.ports : 2),
  })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    setBusy(true)
    setError('')
    const ports = isStationKind(form.kind) ? Math.round(+form.ports || 1) : null
    try {
      if (!form.name.trim()) throw new Error('Nhập tên cho điểm này (VD: Khoa Nhi A)')
      if (edit) {
        await run('locations.update', { code: location.code, name: form.name.trim(), kind: form.kind, ports }, { silent: true })
      } else {
        await run('locations.create', { code: form.code.trim(), name: form.name.trim(), kind: form.kind, floor: place.floor, mapNodeCode: place.node.code, ports }, { silent: true })
      }
      onDone?.()
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title={edit ? `Sửa vị trí ${location.name}` : `Đặt tên điểm ${place.node.code}`} onClose={onClose}>
      <div className="form">
        <label className="f">
          Tên
          <input value={form.name} onChange={set('name')} maxLength={60} placeholder={station ? 'VD: Trạm sạc Tây' : 'VD: Khoa Nhi A'} autoFocus />
        </label>
        <label className="f">
          Mã{edit ? ' (không đổi)' : ' (để nguyên cũng được)'}
          <input value={form.code} onChange={set('code')} readOnly={edit} maxLength={24} />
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
        {station && (
          <label className="f">
            Số cổng sạc
            <input type="number" min="1" max="8" value={form.ports} onChange={set('ports')} />
          </label>
        )}
      </div>
      {!edit && (
        <p className="muted" style={hint}>
          Điểm này có sẵn trong file bản đồ, vị trí cố định — chỉ cần đặt tên và chọn loại. Mã dùng để tra cứu, có thể giữ nguyên.
        </p>
      )}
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
// nextRobotId() của engine: mã kế tiếp chưa dùng (kể cả mã của robot đã ngừng dùng)
function nextRobotId(type, taken) {
  const p = RPFX[type] || String(type).split('_')[0]
  let n = 1
  let id
  do id = `${p}-${String(n++).padStart(2, '0')}`
  while (taken.has(id))
  return id
}

// robotModal() của engine. Robot đã có lịch sử (không nằm trong fresh) thì không đổi loại và tầng (BR-29).
export function RobotModal({ robot, robots = [], fresh = true, taken, floors, types, locations, onClose }) {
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
  const homes = homesFor(form.type, T.homeKind, form.floor, locations)
  const home = homes.some((h) => h.code === form.home) ? form.home : homes[0]?.code || ''
  const station = homes.find((h) => h.code === home)
  const sharing = robots.filter((r) => r.home === home && r.id !== robot?.id).map((r) => r.id)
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
      {!edit && (
        <div className="note block">
          <b>Mã phải trùng từng ký tự với tên cài trong robot</b> (bản mô phỏng: tên robot trong Webots). Hệ thống chỉ nhận ra robot bằng mã này, đăng ký xong không đổi được. Chọn đúng tầng robot đang đứng.
        </div>
      )}
      {edit && !fresh && (
        <p className="muted" style={hint}>
          Robot đã có lịch sử vận hành nên không đổi loại và tầng (BR-29). Cần robot ở tầng khác thì đăng ký robot mới, mã khác.
        </p>
      )}
      {station?.ports != null && sharing.length >= station.ports && (
        <div className="note warn" role="status">
          {station.name} chỉ có {station.ports} cổng và đã là nhà của {sharing.join(', ')}. Thêm robot này thì sẽ có lúc robot phải chờ cổng sạc. Nên chọn trạm khác hoặc
          tăng số cổng ở màn Vị trí &amp; điểm dừng.
        </div>
      )}
      {!homes.length && (
        <div className="note warn">
          Tầng này chưa có điểm “{T.homeLabel}” ({LOCATION_KIND[T.homeKind]}). Thêm điểm đó ở màn Vị trí &amp; điểm dừng trước.
        </div>
      )}
      <p className="muted" style={hint}>
        Số ngăn lấy theo loại robot, sửa ở bảng “Loại robot” của màn này.{edit ? '' : ' Robot mới gửi trạng thái đầu tiên thì chuyển sang Sẵn sàng.'}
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

// itemModal() của engine; không có item là thêm mới (mã và loại nhiệm vụ chỉ nhập được lúc thêm)
export function ItemModal({ item: i, types, robotTypes, onClose }) {
  const run = useCommand()
  const [form, setForm] = useState({
    code: i?.code ?? '',
    type: i?.missionType ?? types.find((t) => t.enabled)?.code ?? '',
    name: i?.name ?? '',
    unit: i?.unit ?? '',
    kg: i ? String(i.kg) : '',
    cap: i ? String(i.capPerSlot) : '',
    pack: i?.pack || '',
    lim: i?.limitedBy || '',
  })
  const m = types.find((t) => t.code === form.type)
  const rt = robotTypes.find((t) => t.code === m?.robotType)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const num = (v) => (String(v).trim() === '' ? null : +v)

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await run(i ? 'items.update' : 'items.create', {
        code: i ? i.code : form.code.trim().toUpperCase(),
        ...(i ? {} : { missionType: form.type }),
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
    <Modal title={i ? 'Sửa mặt hàng' : 'Thêm mặt hàng'} onClose={onClose}>
      <p className="muted" style={{ margin: '-8px 0 0', fontSize: 12.5 }}>
        {i && <><span className="mono">{i.code}</span> · {m?.name} · </>}
        {rt?.name}: ngăn {rt?.slotSize || ''}, tối đa {rt?.slotKg} kg mỗi ngăn.
      </p>
      <div className="form">
        {!i && (
          <>
            <label className="f">
              Mã mặt hàng
              <input value={form.code} onChange={set('code')} maxLength={20} placeholder="VD: TH-IBU" style={{ textTransform: 'uppercase' }} />
            </label>
            <label className="f">
              Loại nhiệm vụ
              <select value={form.type} onChange={set('type')}>
                {types.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.name}{t.enabled ? '' : ' (đang tắt)'}
                  </option>
                ))}
              </select>
            </label>
          </>
        )}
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
        Tối đa mỗi ngăn × khối lượng một đơn vị phải ≤ {rt?.slotKg} kg.{' '}
        {i ? 'Đổi sức chứa chỉ áp dụng cho các dòng nhập sau; đơn đã tạo giữ nguyên.' : 'Mã và loại nhiệm vụ không đổi được sau khi thêm.'}
      </p>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel={i ? 'Lưu' : 'Thêm mặt hàng'} busy={busy} />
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

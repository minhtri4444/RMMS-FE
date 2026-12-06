import { useState } from 'react'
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

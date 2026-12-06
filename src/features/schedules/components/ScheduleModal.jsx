import { useState } from 'react'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useCommand } from '../../../hooks/useCommand'

const REC = [
  ['Hằng ngày', [1, 2, 3, 4, 5, 6, 7]],
  ['Hằng tuần · T2, T4, T6', [1, 3, 5]],
]

// modal 'sched' của engine; clock là giờ gợi ý ("HH:MM"), hint chỉ có khi chạy giả lập
export function ScheduleModal({ types, floors, clock, hint, onClose }) {
  const run = useCommand()
  const [form, setForm] = useState({ type: types[0]?.code || '', floor: floors[0]?.code || '', time: clock, rec: 0 })
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))

  const submit = async () => {
    setBusy(true)
    setError('')
    try {
      await run('schedules.create', { missionType: form.type, floor: form.floor, time: form.time, recurrence: REC[form.rec][1] }, { silent: true })
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }

  return (
    <Modal title="Tạo lịch định kỳ" onClose={onClose}>
      {types.length ? (
        <>
          <div className="form">
            <label className="f">
              Loại
              <select value={form.type} onChange={set('type')}>
                {types.map((m) => (
                  <option key={m.code} value={m.code}>
                    {m.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="f">
              Tầng
              <select value={form.floor} onChange={set('floor')}>
                {floors.map((f) => (
                  <option key={f.code} value={f.code}>
                    {f.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="f">
              Giờ chạy
              <input type="time" value={form.time} onChange={set('time')} />
            </label>
            <label className="f">
              Lặp lại
              <select value={form.rec} onChange={set('rec')}>
                {REC.map(([label], i) => (
                  <option key={label} value={i}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {hint && <p className="muted">Gợi ý: đặt giờ chạy vài phút sau đồng hồ giả lập ({hint}) để xem robot tự chạy.</p>}
        </>
      ) : (
        <div className="note warn">Các loại nhiệm vụ chạy theo lịch đều đang tắt. Nhờ Administrator bật lại ở màn Loại nhiệm vụ &amp; luật.</div>
      )}
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Tạo lịch" busy={busy} disabled={!types.length} />
    </Modal>
  )
}

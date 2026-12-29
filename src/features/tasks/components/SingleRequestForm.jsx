import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, PlusCircle, RotateCcw } from 'lucide-react'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { PRIORITIES, PRIORITY_LABEL } from '../../../constants/roles'
import { SCREENS } from '../../../constants/navigation'
import { formatKg } from '../../../utils/format'
import { createFormKey } from '../../../utils/formKey'
import { notify } from '../../../utils/notify'
import { SplitCells } from './SplitCells'

const ASK_ABOVE = 10 // tách ra nhiều nhiệm vụ hơn số này thì hỏi lại, đề phòng gõ thừa số 0
const EMPTY = { missionType: '', itemCode: '', quantity: '10', department: '', priority: 'NORMAL', deadline: '', note: '' }

export function SingleRequestForm() {
  const run = useCommand()
  const items = useResource('items').data
  const departments = useResource('departments').data
  const missionTypes = useResource('missionTypes').data
  const [form, setForm] = useState(EMPTY)
  const [preview, setPreview] = useState(null)
  const [created, setCreated] = useState(null)
  const [busy, setBusy] = useState(false)
  const [question, setQuestion] = useState(null) // hỏi lại trước khi tạo (đơn quá lớn, hoặc giống hệt đơn vừa tạo): { body, message, confirm, options }
  const [formKey] = useState(createFormKey)

  const types = useMemo(() => (missionTypes ? missionTypes.items.filter((m) => m.mode === 'BATCH' && m.enabled) : []), [missionTypes])
  const missionType = form.missionType || types[0]?.code || ''
  const typeItems = useMemo(() => (items ? items.items.filter((i) => i.missionType === missionType) : []), [items, missionType])
  const item = typeItems.find((i) => i.code === form.itemCode) || typeItems[0]
  // Mẫu xét nghiệm chỉ giao tới phòng xét nghiệm của tầng (mã tận cùng -LAB, cùng luật với backend)
  const onlyLab = types.find((m) => m.code === missionType)?.pickupKind === 'SPECIMEN'
  const depts = useMemo(() => (departments ? departments.items : []).filter((d) => !onlyLab || d.code.toUpperCase().endsWith('-LAB')), [departments, onlyLab])
  const department = depts.find((d) => d.code === form.department)?.code || depts[0]?.code || ''
  const floors = [...new Map(depts.map((d) => [d.floor, d.floorName])).entries()]
  const maxQty = items?.maxPerRow ?? 200

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }))
  const body = useMemo(
    () => ({ department, itemCode: item?.code || '', quantity: form.quantity, priority: form.priority, deadline: form.deadline, note: form.note }),
    [department, item, form.quantity, form.priority, form.deadline, form.note],
  )

  useEffect(() => {
    if (!body.department || !body.itemCode) return undefined
    let stale = false
    const t = setTimeout(() => {
      run('requests.preview', body, { silent: true })
        .then((p) => !stale && setPreview(p))
        .catch(() => !stale && setPreview(null))
    }, 250)
    return () => {
      stale = true
      clearTimeout(t)
    }
  }, [run, body])

  const submit = async ({ many = false, confirmDuplicate = false } = {}) => {
    if (parts.length > ASK_ABOVE && !many) {
      setQuestion({ body, message: `Đơn này tách thành ${parts.length} nhiệm vụ. Kiểm tra lại số lượng trước khi tạo.`, confirm: `Vẫn tạo ${parts.length} nhiệm vụ`, options: { many: true } })
      return
    }
    setBusy(true)
    try {
      const res = await run('requests.create', { ...body, key: formKey.of(body), ...(confirmDuplicate && { confirmDuplicate }) }, { silent: true })
      formKey.done()
      setQuestion(null)
      setCreated({ count: res.tasks.length, code: res.requestCode })
      setForm((f) => ({ ...f, quantity: '10', note: '', deadline: '' }))
    } catch (err) {
      if (err.code === 'REQUEST_DUPLICATE') setQuestion({ body, message: err.message, confirm: 'Vẫn tạo đơn mới', options: { many, confirmDuplicate: true } })
      else notify(err.message, 'crit')
    } finally {
      setBusy(false)
    }
  }

  const parts = preview?.valid ? preview.parts : []
  const asking = question?.body === body // sửa form thì thôi hỏi
  // Giờ đã qua trong hôm nay được hiểu là ngày mai: nói ra trước khi tạo đơn
  const otherDay = preview?.deadline && preview.deadline === form.deadline && preview.deadlineText !== form.deadline ? preview.deadlineText : null

  return (
    <div className="grid g2">
      <div className="card">
        <h2>Thông tin nhiệm vụ</h2>
        <div className="form">
          <label className="f">
            Loại nhiệm vụ
            <select value={missionType} onChange={(e) => setForm((f) => ({ ...f, missionType: e.target.value, itemCode: '' }))}>
              {types.map((m) => (
                <option key={m.code} value={m.code}>
                  {m.name}
                </option>
              ))}
            </select>
          </label>
          <label className="f">
            Điểm lấy
            <input value={preview?.pickupName || '—'} disabled />
          </label>
          <label className="f">
            Món hàng
            <select value={item?.code || ''} onChange={set('itemCode')}>
              {typeItems.map((i) => (
                <option key={i.code} value={i.code}>
                  {i.name} ({i.unit})
                </option>
              ))}
            </select>
          </label>
          <label className="f">
            Số lượng{item ? ` (${item.unit})` : ''}
            <input type="number" min="1" max={maxQty} value={form.quantity} onChange={set('quantity')} />
          </label>
          <label className="f">
            Khoa nhận
            <select value={department} onChange={set('department')}>
              {floors.map(([code, name]) => (
                <optgroup key={code} label={name}>
                  {depts.filter((d) => d.floor === code).map((d) => (
                    <option key={d.code} value={d.code}>
                      {d.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          <label className="f">
            Ưu tiên
            <select value={form.priority} onChange={set('priority')}>
              {PRIORITIES.map((p) => (
                <option key={p} value={p}>
                  {PRIORITY_LABEL[p]}
                </option>
              ))}
            </select>
          </label>
          <label className="f">
            Hạn giao (tuỳ chọn)
            <input type="time" value={form.deadline} onChange={set('deadline')} />
            {otherDay && <span style={{ color: 'var(--warn)', fontSize: 12 }}>Hiểu là {otherDay}</span>}
          </label>
          <label className="f" style={{ gridColumn: '1/-1' }}>
            Ghi chú
            <input value={form.note} onChange={set('note')} placeholder="Ví dụ: giao tận tay điều dưỡng trưởng" />
          </label>
        </div>
      </div>

      <div className="card">
        <div className="trip-h" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>Xem trước tách ngăn</h2>
          {item && (
            <span className="muted" style={{ fontSize: 12.5 }}>
              ≤ {item.capPerSlot} {item.unit}/ngăn
            </span>
          )}
        </div>
        {parts.length ? (
          <div className="tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Phần</th>
                  <th>Món hàng</th>
                  <th>Số lượng</th>
                  <th>Ngăn</th>
                </tr>
              </thead>
              <tbody>
                {parts.map((p, i) => (
                  <tr key={i}>
                    <td className="mono">
                      {i + 1}/{parts.length}
                    </td>
                    <td>{preview.itemName}</td>
                    <td className="num">
                      {p.quantity} {preview.unit} · {formatKg(p.weightKg)}
                    </td>
                    <td>
                      <SplitCells parts={[p]} cap={preview.capPerSlot} unit={preview.unit} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="empty">{preview?.error || `Nhập số lượng từ 1 đến ${maxQty}.`}</div>
        )}
        <div className="actions" style={{ justifyContent: 'flex-end', marginTop: 14 }}>
          <button type="button" className="btn" onClick={() => setForm(EMPTY)}>
            <RotateCcw size={14} />
            Làm lại
          </button>
          <button type="button" className="btn pri" onClick={() => submit()} disabled={!parts.length || busy || asking}>
            <PlusCircle size={15} />
            Tạo {parts.length || ''} nhiệm vụ
          </button>
        </div>
        {asking && (
          <div className="note warn" style={{ marginTop: 12 }} role="alert">
            <span>{question.message}</span>
            <span className="actions">
              <button type="button" className="btn sm" onClick={() => setQuestion(null)} disabled={busy}>
                Thôi
              </button>
              <button type="button" className="btn sm pri" onClick={() => submit(question.options)} disabled={busy}>
                {question.confirm}
              </button>
            </span>
          </div>
        )}
        {created && !asking && (
          <div className="note ok" style={{ marginTop: 12 }}>
            <span>
              Đã tạo <b>{created.count} nhiệm vụ</b> ({created.code}).
            </span>
            <span className="actions">
              <Link className="btn sm" to={SCREENS.queue.path}>Hàng chờ</Link>
              <Link className="btn sm pri" to={SCREENS.dispatch.path}>
                Điều phối <ArrowRight size={13} />
              </Link>
            </span>
          </div>
        )}
      </div>
    </div>
  )
}

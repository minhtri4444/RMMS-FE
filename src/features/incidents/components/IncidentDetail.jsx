import { useState } from 'react'
import { Check } from 'lucide-react'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { Rich } from '../../../components/ui/Rich'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { cleanUiText, formatDuration } from '../../../utils/format'
import { CargoModal } from './CargoModal'

const cleanIncidentLine = (text) => cleanUiText(text)?.replace(/^([^·]+?)\s+cử\s+\1\s+/u, '$1 tự nhận ')

function Timeline({ items }) {
  if (!items.length) return null
  return (
    <>
      <h2 style={{ marginTop: 16 }}>Diễn biến</h2>
      <div className="seq">
        {items.map((x, i) => (
          <div key={i} className="s tl">
            <span className="mono muted">{x.time}</span>
            <span>
              {cleanIncidentLine(x.text)}
              {x.who && <span className="muted"> · {x.who}</span>}
            </span>
          </div>
        ))}
      </div>
    </>
  )
}

function Remaining({ incident: i }) {
  if (i.remaining.length)
    return (
      <>
        <h2 style={{ marginTop: 12 }}>Điểm chưa giao ({i.remaining.length})</h2>
        <div className="seq" style={{ marginBottom: 12 }}>
          {i.remaining.map((t, k) => (
            <div key={t.id} className="s">
              <span className="n">{k + 1}</span>
              <span>
                <b>{t.departmentName}</b> <span className="mono muted">{t.id}</span>
              </span>
              <span>
                <PriorityChip priority={t.priority} />
              </span>
            </div>
          ))}
        </div>
      </>
    )
  if (i.stopsLeft.length)
    return (
      <>
        <h2 style={{ marginTop: 12 }}>Điểm còn lại ({i.stopsLeft.length})</h2>
        <div className="seq" style={{ marginBottom: 12 }}>
          {i.stopsLeft.map((name, k) => (
            <div key={k} className="s">
              <span className="n">{k + 1}</span>
              <span>
                <b>{name}</b>
              </span>
              <span />
            </div>
          ))}
        </div>
      </>
    )
  return null
}

function HumanModal({ incident: i, onClose, onConfirm }) {
  const ops = i.decision.operators
  const [name, setName] = useState((ops.find((o) => o.isMe) || ops[0] || {}).name || '')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const submit = async () => {
    setBusy(true)
    try {
      await onConfirm(name)
      onClose()
    } catch (err) {
      setError(err.message)
      setBusy(false)
    }
  }
  return (
    <Modal title={`Cử Operator xử lý — ${i.id}`} onClose={onClose}>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        Người được cử sẽ {i.decision.humanTask}. Cử xong thì sự cố <b>vẫn chưa đóng</b>: khi người đó làm xong, quay lại màn này bấm xác nhận.
      </p>
      <label className="f">
        Chọn Operator
        <select value={name} onChange={(e) => setName(e.target.value)}>
          {ops.map((o) => (
            <option key={o.name} value={o.name}>
              {o.name}
              {o.busyWith ? ` · đang xử lý ${o.busyWith} sự cố` : ' · rảnh'}
            </option>
          ))}
        </select>
      </label>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Xác nhận cử" closeLabel="Quay lại" busy={busy} disabled={!name} />
    </Modal>
  )
}

// Cử người rồi vẫn chưa xong: ba bước, bước đang dở nổi lên, nút xác nhận nằm ngay trong bước cuối.
function HandDelivery({ human: h, canOperate, onDone }) {
  return (
    <section className="hand" aria-label="Tiến độ giao tay">
      <b className="hand-t">Chưa xong: đang chờ {h.name}</b>
      <div className="seq">
        <div className="s done">
          <span className="n">✓</span>
          <span>Đã cử {h.name}</span>
          <span />
        </div>
        <div className="s cur">
          <span className="n">2</span>
          <span>
            {h.name} {h.doing}
          </span>
          <span className="muted num">{formatDuration(h.elapsedSeconds)}</span>
        </div>
        <div className="s">
          <span className="n">3</span>
          <span>
            {canOperate ? `${h.name} báo làm xong thì bấm nút này để đóng sự cố.` : 'Đang chờ Operator xác nhận.'}
            {canOperate && (
              <div>
                <button type="button" className="btn pri" onClick={onDone}>
                  <Check size={15} />
                  {cleanUiText(h.confirm.label)}
                </button>
              </div>
            )}
            {canOperate && h.confirm.hint && <div className="muted" style={{ fontSize: 12.5, marginTop: 6 }}>{cleanUiText(h.confirm.hint)}</div>}
          </span>
          <span />
        </div>
      </div>
    </section>
  )
}

export function IncidentDetail({ incident: i, canOperate, onAct }) {
  const [ask, setAsk] = useState(null) // hộp thoại đang mở: 'HUMAN' chọn người đi, 'CARGO' hỏi hàng đang ở đâu
  const quiet = (p) => p.catch(() => {})
  const asks = (action) => (action === 'HUMAN' ? 'HUMAN' : action === 'AS_FAULT' && i.decision.cargoCheck ? 'CARGO' : null)
  const choose = (action) => (asks(action) ? setAsk(asks(action)) : quiet(onAct({ action })))
  const accept = () => (asks(i.decision.proposal.action) ? choose(i.decision.proposal.action) : quiet(onAct({ action: 'ACCEPT' })))

  const header = (
    <>
      <div className="trip-h">
        <h2 style={{ margin: 0, fontSize: 16 }}>
          {i.id} · {i.typeName}
          {i.selfFailed ? ' (tự xử lý thất bại)' : ''}
        </h2>
        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {i.status === 'OPEN' && <Chip tone={i.severity.tone}>{i.severity.label}</Chip>}
          <Chip tone={i.phase.tone}>{i.phase.label}</Chip>
        </span>
      </div>
      <div className="trip-meta" style={{ margin: '10px 0 12px' }}>
        <span>{i.robotLabel ? `Robot ${i.robotLabel}` : 'Hệ thống'}</span>
        <span>Phát hiện {i.detectedAt}</span>
        {i.openSeconds != null && <span>Mở {formatDuration(i.openSeconds)}</span>}
        {i.resolvedAfterSeconds != null && <span>Xử lý sau {formatDuration(i.resolvedAfterSeconds)}</span>}
        {i.disconnectTimeout != null && <span>Mất tín hiệu quá {i.disconnectTimeout} s</span>}
      </div>
    </>
  )
  const cargo = i.cargoNote && (
    <div className="note block" style={{ marginBottom: 10 }}>
      <Rich parts={i.cargoNote} />
    </div>
  )

  if (i.resolution)
    return (
      <>
        {header}
        <div className="note ok block">
          {cleanUiText(i.resolution.text)} — <b>{i.resolution.by}</b>
        </div>
        {(cargo || i.remaining.length > 0 || i.stopsLeft.length > 0) && <h2 style={{ marginTop: 16 }}>Lúc xảy ra sự cố</h2>}
        {cargo}
        <Remaining incident={i} />
        <Timeline items={i.timeline} />
      </>
    )

  if (i.self)
    return (
      <>
        {header}
        <div className="note warn block">
          <b>Robot đang tự xử lý</b> (tối đa {i.self.max} lần thử). Nếu không thành công sẽ chuyển sang chờ Operator.
        </div>
        <div className="seq" style={{ margin: '10px 0' }}>
          {i.self.steps.map((s, k) => (
            <div key={k} className={`s ${k < i.self.tries ? 'done' : k === i.self.tries ? 'cur' : ''}`}>
              <span className="n">{k < i.self.tries ? '✓' : k + 1}</span>
              <span>
                Lần {k + 1}: {s}
              </span>
              <span className="muted num">{k === i.self.tries && i.self.secondsLeft != null ? `${i.self.secondsLeft} s` : ''}</span>
            </div>
          ))}
        </div>
        {cargo}
        <Timeline items={i.timeline} />
      </>
    )

  if (i.human)
    return (
      <>
        {header}
        {cargo}
        <Remaining incident={i} />
        <HandDelivery human={i.human} canOperate={canOperate} onDone={() => quiet(onAct({ action: 'HUMAN_DONE', after: i.human.confirm.after }))} />
        <Timeline items={i.timeline} />
      </>
    )

  const d = i.decision
  return (
    <>
      {header}
      {cargo}
      <Remaining incident={i} />
      <div className="note block">
        <b>Đề xuất:</b> {cleanUiText(d.proposal.label)}
        {d.proposal.target && (
          <>
            {' → '}
            <b>{d.proposal.target.id}</b> (rảnh, pin {d.proposal.target.battery}%)
          </>
        )}
        {d.proposal.note && ` — ${cleanUiText(d.proposal.note)}`}
      </div>
      {d.why && <p className="muted" style={{ fontSize: 12.5, margin: '6px 0' }}>{cleanUiText(d.why)}</p>}
      {canOperate ? (
        <div className="actions" style={{ marginTop: 10 }}>
          <button type="button" className="btn pri" onClick={accept}>
            <Check size={15} />
            Chấp nhận đề xuất
          </button>
          {d.options.map((o) => (
            <button key={o.action} type="button" className="btn" disabled={o.disabled} title={o.disabledReason || undefined} onClick={() => choose(o.action)}>
              {cleanUiText(o.label)}
            </button>
          ))}
        </div>
      ) : (
        <div className="note warn block" style={{ marginTop: 10 }}>Đang chờ Operator xử lý.</div>
      )}
      <Timeline items={i.timeline} />
      {ask === 'HUMAN' && <HumanModal incident={i} onClose={() => setAsk(null)} onConfirm={(assignee) => onAct({ action: 'HUMAN', assignee })} />}
      {ask === 'CARGO' && d.cargoCheck && <CargoModal incident={i} onClose={() => setAsk(null)} onConfirm={(answer) => onAct({ action: 'AS_FAULT', ...answer })} />}
    </>
  )
}

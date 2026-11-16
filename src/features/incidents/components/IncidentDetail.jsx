import { useState } from 'react'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { Rich } from '../../../components/ui/Rich'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { formatDuration } from '../../../utils/format'

function Timeline({ items }) {
  if (!items.length) return null
  return (
    <>
      <h2 style={{ marginTop: 14 }}>Diễn biến</h2>
      <div className="seq">
        {items.map((x, i) => (
          <div key={i} className="s tl">
            <span className="mono muted">{x.time}</span>
            <span>
              {x.text}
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
        <h2>Điểm chưa giao ({i.remaining.length})</h2>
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
        <h2>Điểm chưa đi qua ({i.stopsLeft.length})</h2>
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

// Hộp "Cử Operator đến xử lý"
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
    <Modal title={`Cử Operator đến xử lý — ${i.id}`} onClose={onClose}>
      <p className="muted" style={{ margin: 0 }}>
        Người được cử sẽ {i.decision.humanTask}. Sau khi giao xong, bạn xác nhận để đóng sự cố.
      </p>
      <label className="f">
        Operator được cử
        <select value={name} onChange={(e) => setName(e.target.value)}>
          {ops.map((o) => (
            <option key={o.name} value={o.name}>
              {o.name}
              {o.busyWith ? ` · đang xử lý ${o.busyWith} sự cố` : ' · đang rảnh'}
            </option>
          ))}
        </select>
      </label>
      <ModalFooter error={error} onClose={onClose} onSubmit={submit} submitLabel="Cử người này" closeLabel="Quay lại" busy={busy} disabled={!name} />
    </Modal>
  )
}

/**
 * Chi tiết một cảnh báo / sự cố theo 4 giai đoạn: robot tự xử lý, chờ Operator, đang giao tay, đã xử lý.
 * onAct(body): gửi cách xử lý ({ action, assignee?, after? }), trả Promise.
 */
export function IncidentDetail({ incident: i, canOperate, onAct }) {
  const [askHuman, setAskHuman] = useState(false)
  const quiet = (p) => p.catch(() => {})
  const choose = (action) => (action === 'HUMAN' ? setAskHuman(true) : quiet(onAct({ action })))
  // Chấp nhận đề xuất = ACCEPT; đề xuất là cử người thì cần chọn người trước
  const accept = () => (i.decision.proposal.action === 'HUMAN' ? setAskHuman(true) : quiet(onAct({ action: 'ACCEPT' })))

  const header = (
    <>
      <div className="trip-h">
        <h2 style={{ margin: 0 }}>
          {i.id} · {i.typeName}
          {i.selfFailed ? ' (không tự xử lý được)' : ''}
        </h2>
        <span style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
          {i.status === 'OPEN' && <Chip tone={i.severity.tone}>{i.severity.label}</Chip>}
          <Chip tone={i.phase.tone}>{i.phase.label}</Chip>
        </span>
      </div>
      <div className="actions" style={{ marginTop: 6 }}>
        <span className="chip plain mono" title="Mã tình huống trong tài liệu 05/11">{i.doc.code}</span>
        <Chip tone={i.doc.tone} plain title="Trạng thái trong tài liệu 05/11">{i.doc.label}</Chip>
        <span className="muted" style={{ fontSize: 12 }}>{i.doc.note}</span>
      </div>
      <p className="muted" style={{ margin: '4px 0 12px' }}>
        {i.robotLabel ? `Robot ${i.robotLabel}` : 'Thành phần hệ thống'} · phát hiện lúc {i.detectedAt}
        {i.openSeconds != null && ` · đã mở ${formatDuration(i.openSeconds)}`}
        {i.resolvedAfterSeconds != null && ` · xử lý sau ${formatDuration(i.resolvedAfterSeconds)}`}
        {i.disconnectTimeout != null && ` · không nhận được trạng thái quá ${i.disconnectTimeout} s hoặc broker phát Last Will`}
      </p>
    </>
  )
  const cargo = i.cargoNote && (
    <div className="note" style={{ marginBottom: 10 }}>
      <Rich parts={i.cargoNote} />
    </div>
  )

  if (i.resolution)
    return (
      <>
        {header}
        {cargo}
        <Remaining incident={i} />
        <div className="note ok">
          {i.resolution.text} — {i.resolution.by}
        </div>
        <Timeline items={i.timeline} />
      </>
    )

  if (i.self)
    return (
      <>
        {header}
        <div className="note warn">
          <b>Robot đang tự xử lý, chưa cần Operator can thiệp.</b> Thử tối đa {i.self.max} lần. Nếu vẫn không được, nhiệm vụ dừng lại và robot chuyển sang ERROR/BLOCKED.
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
        <div className="note">
          <b>{i.human.name}</b> {i.human.doing} · đã đi {formatDuration(i.human.elapsedSeconds)}. Giao xong, Operator xác nhận để đóng sự cố; nhiệm vụ ghi kết quả
          COMPLETED_BY_HUMAN.
        </div>
        {canOperate ? (
          <>
            <div className="actions" style={{ marginTop: 8 }}>
              <button type="button" className="btn pri" onClick={() => quiet(onAct({ action: 'HUMAN_DONE', after: i.human.confirm.after }))}>
                {i.human.confirm.label}
              </button>
            </div>
            {i.human.confirm.hint && <p className="muted" style={{ fontSize: 12.5 }}>{i.human.confirm.hint}</p>}
          </>
        ) : (
          <div className="note warn" style={{ marginTop: 8 }}>Đang chờ Operator xác nhận. Supervisor chỉ xem (BR-30).</div>
        )}
        <Timeline items={i.timeline} />
      </>
    )

  const d = i.decision
  return (
    <>
      {header}
      {cargo}
      <Remaining incident={i} />
      <div className="note">
        <b>Đề xuất:</b> {d.proposal.label}
        {d.proposal.target && (
          <>
            {' → '}
            <b>{d.proposal.target.id}</b> (cùng loại, cùng tầng, đang rảnh, pin {d.proposal.target.battery}%)
          </>
        )}
        {d.proposal.note && ` — ${d.proposal.note}`}
      </div>
      <p className="muted" style={{ fontSize: 12.5, margin: '6px 0' }}>{d.why}</p>
      {canOperate ? (
        <div className="actions" style={{ marginTop: 8 }}>
          <button type="button" className="btn pri" onClick={accept}>
            Chấp nhận đề xuất
          </button>
          {d.options.map((o) => (
            <button key={o.action} type="button" className="btn" disabled={o.disabled} title={o.disabledReason || undefined} onClick={() => choose(o.action)}>
              {o.label}
            </button>
          ))}
        </div>
      ) : (
        <div className="note warn" style={{ marginTop: 8 }}>Đang chờ Operator xử lý. Supervisor chỉ xem (BR-30).</div>
      )}
      <Timeline items={i.timeline} />
      {askHuman && <HumanModal incident={i} onClose={() => setAskHuman(false)} onConfirm={(assignee) => onAct({ action: 'HUMAN', assignee })} />}
    </>
  )
}

import { useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { PRIORITY_LABEL } from '../../../constants/roles'
import { SCREENS } from '../../../constants/navigation'
import { USE_MOCK } from '../../../services/api/apiClient'
import { formatKg } from '../../../utils/format'
import { SplitCells } from './SplitCells'
import { ItemCatalog } from './ItemCatalog'

function SplitSummary({ row }) {
  if (!row.valid || !row.parts) return <span className="muted">—</span>
  const total = row.parts.reduce((a, p) => a + p.weightKg, 0)
  return (
    <>
      <b>{row.parts.length} nhiệm vụ</b>{' '}
      <span className="muted">
        = {row.parts.map((p) => p.quantity).join(' + ')} {row.unit}
      </span>
      <SplitCells parts={row.parts} cap={row.capPerSlot} unit={row.unit} />
      <div className="muted" style={{ fontSize: 12 }}>
        tối đa {row.capPerSlot} {row.unit}/ngăn · tổng {formatKg(total)}
      </div>
    </>
  )
}

function DraftTable({ draft, onDiscard, onCommit, busy }) {
  const { rows, summary } = draft
  return (
    <div className="card">
      <div className="trip-h" style={{ marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}>{draft.fileName}</h2>
        <span className="actions">
          <Chip tone="ok">{summary.valid} dòng hợp lệ</Chip>
          {summary.invalid > 0 && <Chip tone="crit">{summary.invalid} dòng lỗi</Chip>}
          <Chip tone="accent">Sinh {summary.tasks} nhiệm vụ</Chip>
        </span>
      </div>
      {draft.warning && (
        <div className="note warn" style={{ margin: '0 0 10px' }}>
          {draft.warning}
        </div>
      )}
      {summary.valid > 0 && (
        <div className="note" style={{ margin: '0 0 10px' }}>
          <b>
            {summary.valid} dòng → {summary.tasks} nhiệm vụ
          </b>
          , mỗi nhiệm vụ một ngăn. Dòng lỗi bị bỏ qua và ghi vào lịch sử import (C1).
        </div>
      )}
      <div className="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Dòng</th>
              <th>Mã yêu cầu</th>
              <th>Giao tới</th>
              <th>Món hàng</th>
              <th>SL</th>
              <th>Ưu tiên</th>
              <th>Hạn</th>
              <th>Chia ngăn</th>
              <th>Kết quả</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.row} className={r.valid ? '' : 'bad'}>
                <td className="num">{r.row}</td>
                <td className="mono nw">{r.requestCode || '(tự tạo)'}</td>
                <td>
                  {r.departmentName} <span className="mono muted nw">{r.department}</span>
                  {r.floor && (
                    <div className="muted" style={{ fontSize: 12 }}>
                      {r.floor}
                    </div>
                  )}
                </td>
                <td>
                  {r.itemName && <b>{r.itemName}</b>} <span className="mono muted nw">{r.itemCode}</span>
                </td>
                <td className="num nw">
                  {r.quantity} {r.unit || ''}
                </td>
                <td>{PRIORITY_LABEL[r.priority] ? <PriorityChip priority={r.priority} /> : r.priority}</td>
                <td className="num">{r.deadline || '—'}</td>
                <td style={{ minWidth: 150 }}>
                  <SplitSummary row={r} />
                </td>
                <td>
                  {r.valid ? <span style={{ color: 'var(--ok)' }}>✓ Hợp lệ</span> : <span style={{ color: 'var(--crit)' }}>✕ {r.error}</span>}
                  {r.note && (
                    <div className="muted" style={{ fontSize: 12 }}>
                      {r.note}
                    </div>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="actions" style={{ justifyContent: 'space-between', marginTop: 12 }}>
        <span className="muted" style={{ fontSize: 12.5 }}>
          Các dòng cùng mã yêu cầu thuộc một yêu cầu. Bỏ trống mã thì hệ thống tự tạo.
        </span>
        <span className="actions">
          <button type="button" className="btn" onClick={onDiscard}>
            Chọn file khác
          </button>
          <button type="button" className="btn pri" onClick={onCommit} disabled={!summary.valid || busy}>
            Tạo {summary.tasks} nhiệm vụ
          </button>
        </span>
      </div>
    </div>
  )
}

// Import file Excel theo mẫu: chọn file → backend kiểm tra từng dòng (lô DRAFT) → tạo nhiệm vụ
export function ImportPanel() {
  const run = useCommand()
  const navigate = useNavigate()
  const fileInput = useRef(null)
  const inbox = useResource('hospitalFiles').data
  const history = useResource('imports').data
  const [draft, setDraft] = useState(null)
  const [draftFileId, setDraftFileId] = useState(null)
  const [fatal, setFatal] = useState(null)
  const [busy, setBusy] = useState(false)
  const [dragging, setDragging] = useState(false)

  const open = async (command, args, label, fileId = null) => {
    setBusy(true)
    setFatal(null)
    try {
      if (draft) await run('imports.discard', { id: draft.id }, { silent: true }).catch(() => {})
      setDraft(await run(command, args, { silent: true }))
      setDraftFileId(fileId)
    } catch (err) {
      setDraft(null)
      setFatal({ file: label, message: err.message })
    } finally {
      setBusy(false)
    }
  }

  const pickFile = (file) => file && open('imports.upload', { file }, file.name)

  const discard = async () => {
    if (draft) await run('imports.discard', { id: draft.id }, { silent: true }).catch(() => {})
    setDraft(null)
    setDraftFileId(null)
  }

  const commit = async () => {
    setBusy(true)
    try {
      await run('imports.commit', { id: draft.id })
      setDraft(null)
      navigate(SCREENS.dispatch.path)
    } catch {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="steps">
        <span className={draft ? 'done' : 'on'}>1. Chọn file</span>
        <span className={draft ? 'on' : ''}>2. Kiểm tra từng dòng</span>
        <span>3. Tạo nhiệm vụ</span>
      </div>

      <div className="grid g2">
        <div
          className={`drop ${dragging ? 'on' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault()
            setDragging(false)
            pickFile(e.dataTransfer.files[0])
          }}
        >
          <div>
            <b>Kéo file Excel (.xlsx) vào đây hoặc chọn từ máy</b>
            <div className="muted" style={{ fontSize: 12.5 }}>
              Chỉ nhận file theo mẫu RMMS. Mỗi dòng một món hàng; dòng vượt sức chứa một ngăn được tự tách.
            </div>
          </div>
          <div className="actions">
            <button type="button" className="btn" onClick={() => fileInput.current.click()} disabled={busy}>
              Chọn file…
            </button>
            <input
              ref={fileInput}
              type="file"
              hidden
              accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
              onChange={(e) => {
                pickFile(e.target.files[0])
                e.target.value = ''
              }}
            />
            {USE_MOCK && (
              <button type="button" className="btn" onClick={() => open('imports.sample', undefined, 'yeu-cau-mau-khoa.xlsx')} disabled={busy}>
                Dùng bộ dòng mẫu (10 dòng)
              </button>
            )}
          </div>
        </div>

        <div className="card">
          <h2>
            File bệnh viện gửi hôm nay <span className="muted" style={{ fontWeight: 400 }}>(email, ngoài hệ thống)</span>
          </h2>
          <div className="list">
            {inbox?.items.map((f) => (
              <div key={f.id} className="it" style={{ cursor: 'default' }}>
                <div style={{ minWidth: 0 }}>
                  <span className="mono">{f.fileName}</span>
                  <div className="muted" style={{ fontSize: 12 }}>
                    {f.receivedAt} · {f.from} · {f.rows} dòng
                  </div>
                </div>
                {f.imported ? (
                  <Chip tone="ok">đã import</Chip>
                ) : draftFileId === f.id ? (
                  <Chip tone="accent">đang kiểm tra</Chip>
                ) : (
                  <button type="button" className="btn sm pri" onClick={() => open('imports.fromHospitalFile', { fileId: f.id }, f.fileName, f.id)} disabled={busy}>
                    Mở
                  </button>
                )}
              </div>
            ))}
            {inbox && !inbox.items.length && (
              <p className="muted" style={{ margin: 0 }}>
                Chưa có file nào.
              </p>
            )}
          </div>
        </div>
      </div>

      {fatal && (
        <div className="note crit" role="alert">
          <b>{fatal.file}:</b> {fatal.message}
        </div>
      )}

      {draft && <DraftTable draft={draft} onDiscard={discard} onCommit={commit} busy={busy} />}

      <div className="card tbl-wrap">
        <h2>Lịch sử import hôm nay</h2>
        <table>
          <thead>
            <tr>
              <th>Lô nhập</th>
              <th>File</th>
              <th>Người nhập</th>
              <th>Giờ</th>
              <th>Dòng</th>
              <th>Hợp lệ</th>
              <th>Lỗi</th>
              <th>Nhiệm vụ sinh ra</th>
            </tr>
          </thead>
          <tbody>
            {history?.items.map((b) => (
              <tr key={b.id}>
                <td className="mono">{b.id}</td>
                <td className="mono" style={{ fontSize: 12.5 }}>{b.fileName}</td>
                <td>{b.by}</td>
                <td className="num">{b.time}</td>
                <td className="num">{b.total}</td>
                <td className="num">{b.accepted}</td>
                <td className="num">{b.rejected}</td>
                <td className="num">{b.tasks}</td>
              </tr>
            ))}
            {history && !history.items.length && (
              <tr>
                <td colSpan="8" className="muted">Chưa có.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ItemCatalog />
    </>
  )
}

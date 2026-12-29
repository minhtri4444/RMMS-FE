import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { FileSpreadsheet, Mail, Upload } from 'lucide-react'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { Chip, PriorityChip } from '../../../components/ui/Chips'
import { PRIORITY_LABEL } from '../../../constants/roles'
import { SCREENS } from '../../../constants/navigation'
import { USE_MOCK } from '../../../services/api/apiClient'
import { cleanUiText, formatKg } from '../../../utils/format'
import { SplitCells } from './SplitCells'
import { ItemCatalog } from './ItemCatalog'
import { taskService } from '../taskService'

function SplitSummary({ row }) {
  if (!row.valid || !row.parts) return <span className="muted">—</span>
  const total = row.parts.reduce((a, p) => a + p.weightKg, 0)
  return (
    <>
      <b>{row.parts.length} NV</b>{' '}
      <span className="muted">
        ({row.parts.map((p) => p.quantity).join(' + ')} {row.unit})
      </span>
      <SplitCells parts={row.parts} cap={row.capPerSlot} unit={row.unit} />
      <div className="muted" style={{ fontSize: 11.5 }}>
        ≤ {row.capPerSlot} {row.unit}/ngăn · {formatKg(total)}
      </div>
    </>
  )
}

// Dòng nào đã nhập rồi thì hỏi: chỉ tạo dòng mới, hay khoa cần thêm thật
function CommitButtons({ summary, busy, onCommit }) {
  const { tasks, newTasks, imported } = summary
  if (!imported)
    return (
      <button type="button" className="btn pri" onClick={() => onCommit()} disabled={!summary.valid || busy}>
        Tạo {tasks} nhiệm vụ
      </button>
    )
  return (
    <>
      <button type="button" className="btn" onClick={() => onCommit(true)} disabled={busy}>
        {newTasks ? `Tạo cả dòng đã nhập (${tasks} nhiệm vụ)` : `Vẫn tạo lại ${tasks} nhiệm vụ`}
      </button>
      {newTasks > 0 && (
        <button type="button" className="btn pri" onClick={() => onCommit(false)} disabled={busy}>
          Chỉ tạo dòng mới ({newTasks} nhiệm vụ)
        </button>
      )}
    </>
  )
}

function RowCheck({ row }) {
  if (!row.valid) return <span style={{ color: 'var(--crit)', fontWeight: 500 }}>✕ {cleanUiText(row.error)}</span>
  if (!row.imported) return <span style={{ color: 'var(--ok)', fontWeight: 600 }}>✓ Hợp lệ</span>
  return (
    <>
      <span style={{ color: 'var(--warn)', fontWeight: 600 }}>Đã nhập lúc {row.imported.at}</span>
      <div className="muted" style={{ fontSize: 12 }}>từ {row.imported.fileName}</div>
    </>
  )
}

function DraftTable({ draft, onDiscard, onCommit, busy }) {
  const { rows, summary } = draft
  return (
    <div className="card">
      <div className="trip-h" style={{ marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>
          <FileSpreadsheet size={16} />
          {draft.fileName}
        </h2>
        <span className="actions">
          <Chip tone="ok">{summary.valid} hợp lệ</Chip>
          {summary.imported > 0 && <Chip tone="warn">{summary.imported} đã nhập rồi</Chip>}
          {summary.invalid > 0 && <Chip tone="crit">{summary.invalid} lỗi</Chip>}
          <Chip tone="accent">{summary.tasks} nhiệm vụ</Chip>
        </span>
      </div>
      {draft.warning && (
        <div className="note warn block" style={{ margin: '0 0 10px' }}>
          {draft.warning}
        </div>
      )}
      {summary.imported > 0 && (
        <div className="note warn block" style={{ margin: '0 0 10px' }}>
          <b>{summary.newTasks ? `${summary.imported} dòng` : `Cả ${summary.imported} dòng hợp lệ`} đã được nhập trước đó.</b> Tạo lại thì khoa nhận hàng hai lần. Chỉ tạo
          lại khi khoa cần thêm thật.
        </div>
      )}
      <div className="tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Dòng</th>
              <th>Giao tới</th>
              <th>Món hàng</th>
              <th>Ưu tiên</th>
              <th>Chia ngăn</th>
              <th>Kiểm tra</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.row} className={r.valid ? '' : 'bad'}>
                <td className="num nw">
                  <b>#{r.row}</b>
                  <div className="mono muted" style={{ fontSize: 11.5 }}>{r.requestCode || '(tự tạo)'}</div>
                </td>
                <td>
                  <div>{r.departmentName || r.department}</div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    <span className="mono">{r.department}</span>
                    {r.floor ? ` · ${r.floor}` : ''}
                  </div>
                </td>
                <td>
                  <div>
                    {r.itemName ? <b>{r.itemName}</b> : <span className="mono">{r.itemCode}</span>}{' '}
                    <span className="num nw">· {r.quantity} {r.unit || ''}</span>
                  </div>
                  <div className="muted" style={{ fontSize: 12 }}>
                    <span className="mono">{r.itemCode}</span>
                    {r.deadline ? ` · hạn ${r.deadlineText || r.deadline}` : ''}
                  </div>
                </td>
                <td className="nw">{PRIORITY_LABEL[r.priority] ? <PriorityChip priority={r.priority} /> : r.priority}</td>
                <td style={{ minWidth: 130 }}>
                  <SplitSummary row={r} />
                </td>
                <td style={{ minWidth: 150 }}>
                  <RowCheck row={r} />
                  {r.note && <div className="muted" style={{ fontSize: 12 }}>{r.note}</div>}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="actions" style={{ justifyContent: 'flex-end', marginTop: 12 }}>
        <button type="button" className="btn" onClick={onDiscard}>
          Chọn file khác
        </button>
        <CommitButtons summary={summary} busy={busy} onCommit={onCommit} />
      </div>
    </div>
  )
}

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

  // Bản nháp nằm ở BE: tải lại trang hay sang màn khác rồi quay về vẫn thấy lại, không phải mở file lần nữa
  useEffect(() => {
    let alive = true
    taskService.currentImport().then((r) => {
      if (!alive || !r?.draft) return
      setDraft((d) => d ?? r.draft)
      setDraftFileId((f) => f ?? r.draft.fileId ?? null)
    }).catch(() => {})
    return () => {
      alive = false
    }
  }, [])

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

  const commit = async (includeImported) => {
    setBusy(true)
    try {
      await run('imports.commit', { id: draft.id, includeImported })
      setDraft(null)
      navigate(SCREENS.dispatch.path)
    } catch (err) {
      // Người khác vừa nhập đúng những dòng này: tải lại bản nháp để thấy dòng nào đã có, rồi mới chọn
      if (err.code === 'IMPORT_DUPLICATE') await taskService.importDraft(draft.id).then(setDraft, () => {})
      setBusy(false)
    }
  }

  return (
    <>
      <div className="steps">
        <span className={draft ? 'done' : 'on'}>1. Chọn file</span>
        <span className={draft ? 'on' : ''}>2. Kiểm tra dòng</span>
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
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, minWidth: 0 }}>
            <div className="drop-ic" aria-hidden="true">
              <Upload size={19} />
            </div>
            <div>
              <b>Kéo thả file Excel (.xlsx) vào đây</b>
              <div className="muted" style={{ fontSize: 12.5 }}>
                Theo mẫu RMMS · tự động tách ngăn nếu vượt sức chứa
              </div>
            </div>
          </div>
          <div className="actions">
            <button type="button" className="btn pri" onClick={() => fileInput.current.click()} disabled={busy}>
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
                File mẫu (10 dòng)
              </button>
            )}
          </div>
        </div>

        <div className="card">
          <h2>
            <Mail size={15} />
            File bệnh viện gửi hôm nay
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
                  <Chip tone="ok">Đã import</Chip>
                ) : draftFileId === f.id ? (
                  <Chip tone="accent">Đang kiểm tra</Chip>
                ) : (
                  <button type="button" className="btn sm pri" onClick={() => open('imports.fromHospitalFile', { fileId: f.id }, f.fileName, f.id)} disabled={busy}>
                    Mở
                  </button>
                )}
              </div>
            ))}
            {inbox && !inbox.items.length && <p className="muted" style={{ margin: 0, fontSize: 13 }}>Chưa có file nào.</p>}
          </div>
        </div>
      </div>

      {fatal && (
        <div className="note crit block" role="alert">
          <b>{fatal.file}:</b> {fatal.message}
        </div>
      )}

      {draft && <DraftTable draft={draft} onDiscard={discard} onCommit={commit} busy={busy} />}

      <div className="card tbl-wrap">
        <h2>Lịch sử import hôm nay</h2>
        <table>
          <thead>
            <tr>
              <th>Lô</th>
              <th>File</th>
              <th>Người nhập</th>
              <th>Giờ</th>
              <th>Dòng</th>
              <th>Hợp lệ</th>
              <th>Không tạo</th>
              <th>Nhiệm vụ</th>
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
                <td className="num"><b>{b.tasks}</b></td>
              </tr>
            ))}
            {history && !history.items.length && (
              <tr>
                <td colSpan="8" className="muted">Chưa có lịch sử import.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <ItemCatalog />
    </>
  )
}

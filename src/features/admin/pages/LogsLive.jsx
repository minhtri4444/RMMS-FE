import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { adminService } from '../adminService'
import { saveBlob } from '../../../utils/download'
import { formatDateTime } from '../../../utils/format'
import { notify } from '../../../utils/notify'

const rowLabel = { flexDirection: 'row', alignItems: 'center', gap: 6 }

export function LogsLive() {
  const [q, setQ] = useState('')
  const [action, setAction] = useState('')
  const [search, setSearch] = useState({})
  const logs = useResource('logs', search)

  const apply = (e) => {
    e.preventDefault()
    setSearch({ ...(q.trim() ? { q: q.trim() } : {}), ...(action ? { action } : {}) })
  }
  const exportCsv = () =>
    adminService
      .exportLogs(search)
      .then((blob) => saveBlob(blob, 'nhat-ky.csv'))
      .catch((e) => notify(e.message, 'crit'))

  return (
    <>
      <PageHeader
        screen="logs"
        actions={
          <button type="button" className="btn" onClick={exportCsv}>
            Xuất nhật ký (.csv)
          </button>
        }
      >
        Ai làm gì, lúc nào. Ghi cả thao tác của người dùng lẫn sự kiện hệ thống.
      </PageHeader>
      <form className="fbar" onSubmit={apply}>
        <label className="f" style={rowLabel}>
          Hành động
          <input value={action} onChange={(e) => setAction(e.target.value)} placeholder="AUTH_LOGIN, PLAN_RELEASED…" />
        </label>
        <label className="f" style={rowLabel}>
          Tìm
          <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="mã robot, nhiệm vụ, người…" />
        </label>
        <button type="submit" className="btn sm">
          Lọc
        </button>
        {logs.data && (
          <span className="muted" style={{ fontSize: 12.5 }}>
            {logs.data.total} dòng{logs.data.total > logs.data.items.length ? ` · hiển thị ${logs.data.items.length} dòng mới nhất` : ''}
          </span>
        )}
      </form>
      <Resource state={logs}>
        {(data) => (
          <div className="card tbl-wrap">
            <table>
              <thead>
                <tr>
                  <th>Giờ</th>
                  <th>Người / hệ thống</th>
                  <th>Hành động</th>
                  <th>Nội dung</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((l) => (
                  <tr key={l.id}>
                    <td className="mono nw">{formatDateTime(l.timestamp)}</td>
                    <td>{l.actor ? `${l.actor.fullName} (${l.actor.username})` : 'Hệ thống'}</td>
                    <td className="mono">{l.action}</td>
                    <td>{l.message}</td>
                  </tr>
                ))}
                {!data.items.length && (
                  <tr>
                    <td colSpan="4" className="muted">Không có dòng nào khớp bộ lọc.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
    </>
  )
}

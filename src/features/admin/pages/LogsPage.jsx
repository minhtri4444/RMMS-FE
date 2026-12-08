import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Download } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Loading } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { usePolling } from '../../../hooks/usePolling'
import { ROLES } from '../../../constants/roles'
import { selectRole } from '../../auth/authSlice'

const rowLabel = { flexDirection: 'row', alignItems: 'center', gap: 6 }

export function LogsPage() {
  const run = useCommand()
  const role = useSelector(selectRole)
  const [who, setWho] = useState('all')
  const [act, setAct] = useState('all')
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  useEffect(() => {
    const t = setTimeout(() => setQ(text.trim()), 300)
    return () => clearTimeout(t)
  }, [text])
  const filter = { who, act, q }
  const { data, reload } = useResource('logs', filter)
  usePolling(reload, 3000)
  const [last, setLast] = useState(null)
  if (data && data !== last) setLast(data)
  const page = data || last
  if (!page) return <Loading />
  const L = page.items
  const total = page.total
  return (
    <>
      <PageHeader
        screen="logs"
        actions={
          <button type="button" className="btn" onClick={() => run('logs.export', filter).catch(() => {})}>
            <Download size={14} />
            Xuất CSV
          </button>
        }
      >
        {'Ai làm gì, lúc nào. Ghi cả thao tác của người dùng lẫn sự kiện hệ thống.' + (role === ROLES.SUPERVISOR ? ' Bạn đang xem ở chế độ chỉ xem.' : '')}
      </PageHeader>
      <div className="fbar">
        <label className="f" style={rowLabel}>
          Người thao tác
          <select value={who} onChange={(e) => setWho(e.target.value)}>
            <option value="all">Tất cả</option>
            {page.actors.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="f" style={rowLabel}>
          Hành động
          <select value={act} onChange={(e) => setAct(e.target.value)}>
            <option value="all">Tất cả</option>
            {page.actions.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="f" style={rowLabel}>
          Tìm
          <input value={text} onChange={(e) => setText(e.target.value)} placeholder="mã robot, nhiệm vụ…" />
        </label>
        <span className="muted" style={{ fontSize: 12.5 }}>
          {total} dòng{total > 300 ? ' · hiển thị 300 dòng mới nhất' : ''}
        </span>
      </div>
      <div className="card tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Giờ</th>
              <th>Người / hệ thống</th>
              <th>Vai trò</th>
              <th>Hành động</th>
              <th>Đối tượng</th>
            </tr>
          </thead>
          <tbody>
            {L.map((l) => (
              <tr key={l.id}>
                <td className="mono">{l.t}</td>
                <td>{l.who}</td>
                <td className="muted">{l.role}</td>
                <td>{l.act}</td>
                <td>{l.obj}</td>
              </tr>
            ))}
            {!L.length && (
              <tr>
                <td colSpan="5" className="muted">Không có dòng nào khớp bộ lọc.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

import { useEffect, useState } from 'react'
import { useSelector } from 'react-redux'
import { Download } from 'lucide-react'
import { DayFilter } from '../../../components/ui/DayFilter'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Pager } from '../../../components/ui/Pager'
import { Loading } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { usePolling } from '../../../hooks/usePolling'
import { ROLES } from '../../../constants/roles'
import { rangeOfPick } from '../../../utils/days'
import { selectRole } from '../../auth/authSlice'

const PAGE_SIZE = 50
const rowLabel = { flexDirection: 'row', alignItems: 'center', gap: 6 }

export function LogsPage() {
  const run = useCommand()
  const role = useSelector(selectRole)
  const [who, setWho] = useState('all')
  const [act, setAct] = useState('all')
  const [day, setDay] = useState('all')
  const [text, setText] = useState('')
  const [q, setQ] = useState('')
  const [pageNo, setPageNo] = useState(1)
  // Đổi bộ lọc thì về trang 1: trang đang xem có thể không còn trong kết quả mới
  const refilter = (set, value) => {
    set(value)
    setPageNo(1)
  }
  useEffect(() => {
    const t = setTimeout(() => {
      if (text.trim() !== q) refilter(setQ, text.trim())
    }, 300)
    return () => clearTimeout(t)
  }, [text, q])
  const filter = { who, act, q, ...rangeOfPick(day) }
  const { data, reload } = useResource('logs', { ...filter, page: pageNo, pageSize: PAGE_SIZE })
  // Chỉ trang mới nhất tự cập nhật; đang đọc trang cũ thì để yên, không cho dòng mới đẩy bảng trôi đi
  usePolling(reload, 3000, pageNo === 1)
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
        <DayFilter anyDay value={day} onChange={(v) => refilter(setDay, v)} />
        <label className="f" style={rowLabel}>
          Người thao tác
          <select value={who} onChange={(e) => refilter(setWho, e.target.value)}>
            <option value="all">Tất cả</option>
            {page.actors.map((n) => (
              <option key={n}>{n}</option>
            ))}
          </select>
        </label>
        <label className="f" style={rowLabel}>
          Hành động
          <select value={act} onChange={(e) => refilter(setAct, e.target.value)}>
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
          {total} dòng · mới nhất ở trang 1
        </span>
      </div>
      <div className="card tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Lúc</th>
              <th>Người / hệ thống</th>
              <th>Vai trò</th>
              <th>Hành động</th>
              <th>Đối tượng</th>
            </tr>
          </thead>
          <tbody>
            {L.map((l) => (
              <tr key={l.id}>
                <td className="mono nw">{l.t}</td>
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
      <Pager page={pageNo} pages={Math.ceil(total / PAGE_SIZE)} onChange={setPageNo} />
    </>
  )
}

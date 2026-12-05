import { useSim } from '../../../sim/useSim'
import { Head } from '../../../sim/SimUi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { LogsLive } from './LogsLive'

const rowLabel = { flexDirection: 'row', alignItems: 'center', gap: 6 }

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function LogsSim() {
  const sim = useSim('sc07', 3000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S } = sim
    const Q = S.logQ
    const names = [...new Set(S.logs.map((l) => l.who))]
    const acts = [...new Set(S.logs.map((l) => l.act))].sort()
    const roleOf = (w) => {
      const u = S.users.find((x) => x.name === w)
      return u ? sim.ROLE[u.role] : 'Hệ thống'
    }
    let L = S.logs
      .slice()
      .reverse()
      .filter((l) => (Q.who === 'all' || l.who === Q.who) && (Q.act === 'all' || l.act === Q.act) && (!Q.q || (l.obj + ' ' + l.act + ' ' + l.who).toLowerCase().includes(Q.q.toLowerCase())))
    const total = L.length
    L = L.slice(0, 300)
    return (
      <>
        <Head screen="logs" sub={'Ai làm gì, lúc nào. Ghi cả thao tác của người dùng lẫn sự kiện hệ thống.' + (sim.can() || S.role === 'admin' ? '' : ' Bạn đang xem ở chế độ chỉ xem.')}>
          <button type="button" className="btn" data-act="tpl2">
            Xuất nhật ký (.csv)
          </button>
        </Head>
        <div className="fbar">
          <label className="f" style={rowLabel}>
            Người thao tác
            <select id="lg-who" data-chg="logQ" defaultValue={Q.who}>
              <option value="all">Tất cả</option>
              {names.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="f" style={rowLabel}>
            Hành động
            <select id="lg-act" data-chg="logQ" defaultValue={Q.act}>
              <option value="all">Tất cả</option>
              {acts.map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          <label className="f" style={rowLabel}>
            Tìm
            <input id="lg-q" data-chg="logQ" defaultValue={Q.q} placeholder="mã robot, nhiệm vụ…" />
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
              {L.map((l, i) => (
                <tr key={total - i}>
                  <td className="mono">{l.t}</td>
                  <td>{l.who}</td>
                  <td className="muted">{roleOf(l.who)}</td>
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
  })
}

// Có backend thì dùng bản gọi API thật (LogsLive.jsx)
export function LogsPage() {
  return USE_MOCK ? <LogsSim /> : <LogsLive />
}

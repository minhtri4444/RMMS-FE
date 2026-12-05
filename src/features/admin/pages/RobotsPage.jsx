import { useSim } from '../../../sim/useSim'
import { Battery, Head, RobotState, TypeTag } from '../../../sim/SimUi'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { RobotsLive } from './RobotsLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function RobotsSim() {
  const sim = useSim('sc05')
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, RTYPE, locName } = sim
    const fs = sim.fleetState()
    const susp = S.robots.filter((r) => r.suspended).length
    const attn = fs.maint + fs.fault
    return (
      <>
        <Head screen="robots" sub="Danh sách robot và các thao tác quản lý: sửa thông tin, tạm ngưng, kích hoạt lại, xoá. Robot mới gửi trạng thái đầu tiên thì chuyển sang Sẵn sàng.">
          <button type="button" className="btn pri" data-act="modal" data-k="robot">
            Đăng ký robot
          </button>
        </Head>
        <div className="kpis">
          <Kpi label="Tổng robot" value={S.robots.length} sub={`${S.floors.length} tầng · ${Object.keys(RTYPE).length} loại`} />
          <Kpi label="Đang làm việc" value={fs.work} sub={`${fs.idle} sẵn sàng · ${fs.charge} đang sạc`} />
          <Kpi label="Tạm ngưng" value={susp} sub={susp ? 'không nhận việc mới' : 'tất cả đang hoạt động'} />
          <Kpi label="Cần chú ý" value={attn} sub={attn ? `${fs.fault} lỗi/mất kết nối · ${fs.maint} bảo trì` : 'không có'} color={fs.fault ? 'var(--crit)' : undefined} />
        </div>
        <div className="card tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Robot</th>
                <th>Tầng · trạm sạc</th>
                <th>Pin</th>
                <th>Trạng thái</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {S.robots.map((r) => (
                <tr key={r.id}>
                  <td>
                    <b className="nw">{r.id}</b>
                    <div>
                      <TypeTag sim={sim} type={r.type} />
                    </div>
                    {r.note && <div className="muted" style={{ fontSize: 12 }}>{r.note}</div>}
                  </td>
                  <td>
                    {r.floor}
                    <div className="muted" style={{ fontSize: 12 }}>
                      {locName(r.home)}
                      {r.state === 'charging' && r.station ? ` · đang sạc tại ${locName(r.station)}` : ''}
                    </div>
                  </td>
                  <td style={{ width: 100 }}>
                    <Battery sim={sim} value={r.battery} />
                    <div className="muted num" style={{ fontSize: 12 }}>{Math.round(r.battery)}%</div>
                  </td>
                  <td>
                    <RobotState robot={r} />
                  </td>
                  <td>
                    <div className="t-act">
                      <button type="button" className="btn sm" data-act="modal" data-k="robotEdit" data-id={r.id}>
                        Sửa
                      </button>
                      {r.suspended ? (
                        <button type="button" className="btn sm pri" data-act="robotResume" data-id={r.id}>
                          Kích hoạt lại
                        </button>
                      ) : (
                        <button type="button" className="btn sm" data-act="robotSusp" data-id={r.id}>
                          Tạm ngưng
                        </button>
                      )}
                      <button type="button" className="btn sm danger" data-act="robotDelAsk" data-id={r.id}>
                        Xoá
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {!S.robots.length && (
                <tr>
                  <td colSpan="5" className="muted">Chưa có robot. Bấm “Đăng ký robot”.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        {S.retired.length > 0 && (
          <div className="card tbl-wrap">
            <h2>Robot đã xoá ({S.retired.length})</h2>
            <table>
              <thead>
                <tr>
                  <th>Robot</th>
                  <th>Loại</th>
                  <th>Tầng</th>
                  <th>Xoá lúc</th>
                  <th>Bởi</th>
                </tr>
              </thead>
              <tbody>
                {S.retired.map((x) => (
                  <tr key={x.id}>
                    <td>
                      <b>{x.id}</b>
                    </td>
                    <td>
                      <TypeTag sim={sim} type={x.type} />
                    </td>
                    <td>{x.floor}</td>
                    <td className="num">{sim.hhmm(x.retiredT)}</td>
                    <td>{x.by}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>Lịch sử nhiệm vụ và sự cố của robot đã xoá vẫn được giữ trong hàng đợi và nhật ký.</p>
          </div>
        )}
        <div className="card tbl-wrap">
          <h2>Loại robot</h2>
          <table>
            <thead>
              <tr>
                <th>Loại</th>
                <th>Tên</th>
                <th>Số ngăn</th>
                <th>Tải mỗi ngăn</th>
                <th>Tải trọng</th>
                <th>Tốc độ</th>
                <th>Nhà / trạm sạc</th>
                <th>Robot đang dùng</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {Object.entries(RTYPE).map(([k, v]) => (
                <tr key={k}>
                  <td>
                    <TypeTag sim={sim} type={k} />
                  </td>
                  <td>
                    <b>{v.name}</b>
                    <div className="muted" style={{ fontSize: 12 }}>{v.desc || ''}</div>
                  </td>
                  <td className="num">
                    {v.slots || '—'}
                    {v.slots ? <div className="muted" style={{ fontSize: 12 }}>{v.slotDim || ''}</div> : null}
                  </td>
                  <td className="num">{v.slots ? v.slotKg + ' kg' : '—'}</td>
                  <td className="num">
                    {v.payload} {v.payloadUnit || 'kg'}
                  </td>
                  <td className="num">{v.speed} m/s</td>
                  <td>{v.homeLabel}</td>
                  <td className="num">{S.robots.filter((r) => r.type === k).length}</td>
                  <td>
                    <div className="t-act">
                      <button type="button" className="btn sm" data-act="modal" data-k="rtype" data-id={k}>
                        Sửa
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="note">
          Giả định về ngăn, tải trọng và thời gian chờ của từng loại robot ở màn{' '}
          <a href="#" data-act="nav" data-r="sc06">
            Loại nhiệm vụ &amp; luật
          </a>
          .
        </div>
        <div className="note">
          <b>Tạm ngưng</b>: robot không nhận việc mới và không nằm trong kế hoạch điều phối; robot đang chạy sẽ ngưng sau khi về trạm. <b>Xoá</b>: chỉ khi robot không có chuyến
          và không còn sự cố mở. Robot khác loại không thay nhau (BR-13). Mỗi robot gắn cố định một tầng (BR-29).
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (RobotsLive.jsx)
export function RobotsPage() {
  return USE_MOCK ? <RobotsSim /> : <RobotsLive />
}

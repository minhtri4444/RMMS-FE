import { useSim } from '../../../sim/useSim'
import { Head, Html } from '../../../sim/SimUi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { FloorsLive } from './FloorsLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function FloorsSim() {
  const sim = useSim('sc03', 3000)
  if (!sim) return <Loading />
  return sim.inFloor(() => (
    <>
      <Head screen="floors" sub="Mỗi tầng có một bản đồ riêng. Thêm tầng, đổi tên, thay hoặc gỡ ảnh nền, xoá tầng không còn dùng. Không cần sửa code (tiêu chí demo 1).">
        <button type="button" className="btn pri" data-act="modal" data-k="floor">
          Thêm tầng
        </button>
      </Head>
      <div className="grid g2 gwide">
        {sim.S.floors.map((f) => {
          const u = sim.floorUse(f.code)
          return (
            <div key={f.code} className="card">
              <div className="trip-h">
                <div>
                  <h2 style={{ margin: 0 }}>
                    {f.name} <span className="mono muted">{f.code}</span>
                  </h2>
                  {f.desc && <div className="muted" style={{ fontSize: 12.5, marginTop: 2 }}>{f.desc}</div>}
                </div>
                <div className="t-act">
                  <button type="button" className="btn sm" data-act="modal" data-k="floorEdit" data-f={f.code}>
                    Đổi tên / sửa
                  </button>
                </div>
              </div>
              <div className="rd-grid" style={{ margin: '12px 0' }}>
                {[
                  [u.locs, 'vị trí'],
                  [u.robots, 'robot'],
                  [u.open, 'nhiệm vụ đang mở'],
                  [u.scheds, 'lịch định kỳ'],
                ].map(([n, label]) => (
                  <div key={label} className="mini">
                    <b>{n}</b>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
              {/* bản đồ có ảnh nền do Administrator tải lên: dùng bản vẽ của lõi mô phỏng */}
              <div className="map-wrap">
                <Html html={sim.mapSVG(f.code, { robots: false })} />
              </div>
              <div className="actions" style={{ marginTop: 10 }}>
                <button type="button" className="btn sm" data-act="goLocs" data-f={f.code}>
                  Sửa vị trí →
                </button>
                <label className="btn sm" htmlFor={`mapIn-${f.code}`}>
                  {f.bg ? 'Thay ảnh nền' : 'Tải ảnh nền'}
                </label>
                <input id={`mapIn-${f.code}`} type="file" accept="image/*" hidden data-floor={f.code} />
                {f.bg && (
                  <button type="button" className="btn sm" data-act="bgClear" data-f={f.code}>
                    Gỡ ảnh nền
                  </button>
                )}
                <span style={{ flex: 1 }} />
                <button type="button" className="btn sm danger" data-act="floorDelAsk" data-f={f.code}>
                  Xoá tầng
                </button>
              </div>
            </div>
          )
        })}
      </div>
      <div className="note">
        Mã tầng gắn với mã vị trí và lịch sử nên không đổi được; tên hiển thị thì đổi tự do. Tầng chỉ xoá được khi không còn robot, nhiệm vụ đang mở hay lịch định kỳ.
      </div>
    </>
  ))
}

// Có backend thì dùng bản gọi API thật (FloorsLive.jsx)
export function FloorsPage() {
  return USE_MOCK ? <FloorsSim /> : <FloorsLive />
}

import { useSim } from '../../../sim/useSim'
import { FloorTabs, Head, Html } from '../../../sim/SimUi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { LocationsLive } from './LocationsLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function LocationsSim() {
  const sim = useSim('sc04', 3000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S } = sim
    const L = S.locs.filter((l) => l.floor === S.floor)
    const f = S.floors.find((x) => x.code === S.floor)
    return (
      <>
        <Head screen="locations" sub="Đặt các điểm lên bản đồ: phòng thuốc, kho, khoa nhận, trạm rác, điểm gom rác, trạm sạc, đoạn hành lang. Sửa tên, loại, toạ độ hoặc xoá điểm không còn dùng.">
          <FloorTabs sim={sim} />
          <button type="button" className={`btn ${S.placing ? 'pri' : ''}`} data-act="placeToggle">
            {S.placing ? 'Bấm lên bản đồ để đặt điểm…' : 'Thêm điểm'}
          </button>
        </Head>
        {f && (
          <>
            {/* bấm lên bản đồ để đặt điểm: dùng bản vẽ của lõi mô phỏng (có ảnh nền, nhãn, chế độ đặt điểm) */}
            <div className="map-wrap">
              <Html html={sim.mapSVG(S.floor, { robots: false, labels: true, place: true })} />
            </div>
            <Html html={sim.legend()} />
          </>
        )}
        <div className="card tbl-wrap">
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên</th>
                <th>Loại</th>
                <th>Toạ độ</th>
                <th>Đang được dùng</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {L.map((l) => {
                const use = sim.locUse(l)
                return (
                  <tr key={l.code}>
                    <td className="mono">{l.code}</td>
                    <td>{l.name}</td>
                    <td>
                      {sim.LKIND[l.kind]}
                      {sim.isStation(l) && (
                        <div className="muted" style={{ fontSize: 12 }}>
                          {sim.stPorts(l)} cổng sạc · {sim.chargingAt(l.code).length} đang dùng
                        </div>
                      )}
                    </td>
                    <td className="num muted">
                      {Math.round(l.x)}, {Math.round(l.y)}
                    </td>
                    <td className="muted" style={{ fontSize: 12.5 }}>
                      {use.length ? use.map((x, i) => <div key={i}>{x}</div>) : '—'}
                    </td>
                    <td>
                      <div className="t-act">
                        <button type="button" className="btn sm" data-act="modal" data-k="locEdit" data-c={l.code}>
                          Sửa
                        </button>
                        <button type="button" className="btn sm danger" data-act="locDelAsk" data-c={l.code}>
                          Xoá
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {!L.length && (
                <tr>
                  <td colSpan="6" className="muted">Tầng này chưa có vị trí nào. Bấm “Thêm điểm” rồi chọn trên bản đồ.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (LocationsLive.jsx)
export function LocationsPage() {
  return USE_MOCK ? <LocationsSim /> : <LocationsLive />
}

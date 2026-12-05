import { useSim } from '../../../sim/useSim'
import { Head, Html, TypeTag } from '../../../sim/SimUi'
import { Chip } from '../../../components/ui/Chips'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { ConfigLive } from './ConfigLive'

// Ô số chưa lưu: người dùng gõ tự do, bấm "Lưu cấu hình" thì bộ điều khiển đọc theo id
const Num = ({ id, label, value, ...rest }) => (
  <label className="f">
    {label}
    <input id={id} type="number" defaultValue={value} key={value} {...rest} />
  </label>
)

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function ConfigSim() {
  const sim = useSim('sc06', 3000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, PRI, MTYPE } = sim
    const c = S.config
    return (
      <>
        <Head
          screen="config"
          sub="Mọi giá trị dưới đây là dữ liệu cấu hình (BR-28). Đổi xong bấm Lưu, không cần sửa code. Loại nhiệm vụ sửa trực tiếp trong bảng; loại robot ở màn Robot, danh mục hàng ở màn Danh mục hàng."
        >
          <button type="button" className="btn pri" data-act="saveCfg">
            Lưu cấu hình
          </button>
        </Head>
        <div className="grid g2">
          <div className="card">
            <h2>Ngưỡng &amp; thời gian</h2>
            <div className="form">
              <Num id="c-stopProd" label="Thời gian dừng mỗi điểm khi vận hành (giây)" value={c.stopProd} min="5" />
              <Num id="c-lowBat" label="Pin thấp, không nhận chuyến (%)" value={c.lowBat} min="5" max="60" />
              <Num id="c-schedWait" label="Lịch định kỳ chờ tối đa (phút)" value={c.schedWait} min="1" />
              <Num id="c-timeout" label="Mất kết nối sau (giây)" value={c.timeout} min="2" />
            </div>
          </div>
          <div className="card">
            <h2>Mức ưu tiên (điểm cơ bản, BR-07)</h2>
            <div className="form">
              {Object.keys(PRI).map((k) => (
                <Num key={k} id={`c-lv-${k}`} label={`${PRI[k]} (${k})`} value={c.levels[k]} />
              ))}
            </div>
            <p className="muted" style={{ fontSize: 12.5, margin: '10px 0 0' }}>
              Điểm ưu tiên = điểm mức + cộng theo hạn (≤30 phút +25, ≤60 +15, ≤120 +5) + cộng theo thời gian chờ (tối đa +20). Điểm phải tăng dần: Thường &lt; Cao &lt; Khẩn.
            </p>
            <h2 style={{ marginTop: 14 }}>Mục tiêu của AI (NSF-02)</h2>
            <div className="form">
              {Object.keys(PRI).map((k) => (
                <Num key={k} id={`c-w-${k}`} label={`Trọng số ${PRI[k]} khi tính trễ`} value={c.w[k]} min="1" />
              ))}
              <Num id="c-beta" label="β: phút có trọng số đổi cho 1 mét" value={c.beta} step="0.001" min="0" max="1" />
            </div>
            <p className="muted" style={{ fontSize: 12.5, margin: '10px 0 0' }}>
              AI chọn kế hoạch có <b>tổng phút trễ × trọng số</b> nhỏ nhất. Nếu bằng nhau thì chọn kế hoạch giao sớm và đi ít đường hơn (Σ trọng số × thời điểm giao + β × quãng
              đường).
            </p>
          </div>
        </div>
        <div className="card tbl-wrap">
          <h2>Loại nhiệm vụ</h2>
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Tên</th>
                <th>Robot thực hiện</th>
                <th>Điểm lấy hàng</th>
                <th>Cách nhận việc</th>
                <th>Xác nhận giao hàng</th>
                <th>Trạng thái</th>
                <th>Hôm nay</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {Object.entries(MTYPE).map(([k, m]) => (
                <tr key={k} className={m.enabled ? '' : 'off'}>
                  <td className="mono">{k}</td>
                  <td>
                    <b>{m.name}</b>
                    <div className="muted" style={{ fontSize: 12 }}>{m.desc || ''}</div>
                  </td>
                  <td>
                    <TypeTag sim={sim} type={m.robot} />
                  </td>
                  <td style={{ fontSize: 12.5 }}>
                    {m.mode === 'BATCH'
                      ? S.floors.map((f) => {
                          const p = sim.pickupOf(k, f.code)
                          return (
                            <div key={f.code}>
                              {f.code}: {p ? p.name : <span style={{ color: 'var(--warn)' }}>chưa đặt</span>}
                            </div>
                          )
                        })
                      : k === 'WASTE_COLLECTION'
                        ? 'Mọi điểm gom rác của tầng'
                        : 'Các đoạn hành lang của tầng'}
                  </td>
                  <td>{m.mode === 'BATCH' ? 'Import theo lô' : 'Lịch định kỳ'}</td>
                  <td style={{ fontSize: 12.5 }}>
                    <Html html={sim.confCell(m)} />
                  </td>
                  <td>
                    <Chip tone={m.enabled ? 'ok' : 'muted'}>{m.enabled ? 'Đang bật' : 'Đang tắt'}</Chip>
                  </td>
                  <td className="num">{S.tasks.filter((t) => t.type === k).length}</td>
                  <td>
                    <div className="t-act">
                      <button type="button" className="btn sm" data-act="modal" data-k="mtype" data-id={k}>
                        Sửa
                      </button>
                      <button type="button" className="btn sm" data-act="mtypeToggle" data-id={k}>
                        {m.enabled ? 'Tắt' : 'Bật'}
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="note">
          Loại robot và số ngăn ở màn{' '}
          <a href="#" data-act="nav" data-r="sc05">
            Robot
          </a>
          ; danh mục hàng và sức chứa mỗi ngăn ở màn{' '}
          <a href="#" data-act="nav" data-r="sc08">
            Danh mục hàng
          </a>
          .
        </div>
        <Html html={sim.assumptionCard()} />
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (ConfigLive.jsx)
export function ConfigPage() {
  return USE_MOCK ? <ConfigSim /> : <ConfigLive />
}

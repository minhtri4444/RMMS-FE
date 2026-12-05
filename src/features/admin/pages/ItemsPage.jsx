import { useSim } from '../../../sim/useSim'
import { Head } from '../../../sim/SimUi'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { ItemsLive } from './ItemsLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function ItemsSim() {
  const sim = useSim('sc08', 3000)
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, MTYPE, RTYPE, fkg } = sim
    const types = Object.keys(MTYPE).filter((k) => MTYPE[k].mode === 'BATCH')
    return (
      <>
        <Head
          screen="items"
          sub="Món hàng robot được chở và số lượng tối đa vừa một ngăn. Món không có trong danh mục thì không tạo được nhiệm vụ (C3); số lượng vượt sức chứa một ngăn được tự tách (C2, BR-34)."
        />
        <div className="kpis">
          <Kpi label="Mặt hàng" value={S.items.length} sub={sim.batchTypes().map((k) => MTYPE[k].name + ': ' + S.items.filter((i) => i.type === k).length).join(' · ')} />
          <Kpi label="File mẫu import" value={sim.TPL_VER} sub="sinh lại mỗi khi danh mục đổi" />
        </div>
        <div className="card tbl-wrap">
          <h2>Danh mục mặt hàng &amp; sức chứa mỗi ngăn</h2>
          <p className="muted" style={{ fontSize: 12.5, margin: '-4px 0 10px' }}>
            Tối đa mỗi ngăn × khối lượng một đơn vị không được vượt tải mỗi ngăn của robot. Đổi sức chứa chỉ áp dụng cho các yêu cầu tạo sau.
          </p>
          <table>
            <thead>
              <tr>
                <th>Mã</th>
                <th>Mặt hàng</th>
                <th>Quy cách</th>
                <th>Khối lượng</th>
                <th>Tối đa mỗi ngăn</th>
                <th>Một ngăn đầy</th>
                <th>Giới hạn bởi</th>
                <th />
              </tr>
            </thead>
            {types.map((k) => {
              const m = MTYPE[k]
              const rt = RTYPE[m.robot]
              return (
                <tbody key={k}>
                  <tr className="grp">
                    <td colSpan="8">
                      <b>{m.name}</b>{' '}
                      <span className="muted">
                        · {rt.name}: {rt.slots} ngăn {rt.slotDim || ''}, tối đa {rt.slotKg} kg mỗi ngăn{m.enabled ? '' : ' · loại này đang tắt'}
                      </span>
                    </td>
                  </tr>
                  {S.items.filter((i) => i.type === k).map((i) => {
                    const full = i.cap * i.kg
                    return (
                      <tr key={i.code}>
                        <td className="mono nw">{i.code}</td>
                        <td>
                          <b>{i.name}</b>
                        </td>
                        <td className="muted" style={{ fontSize: 12.5 }}>{i.pack}</td>
                        <td className="num nw">
                          {fkg(i.kg)} / {i.unit}
                        </td>
                        <td className="num nw">
                          <b>{i.cap}</b> {i.unit}
                        </td>
                        <td className="num nw">
                          {fkg(full)} <span className="muted">· {Math.round((full / rt.slotKg) * 100)}% tải ngăn</span>
                        </td>
                        <td className="muted" style={{ fontSize: 12.5 }}>{i.lim}</td>
                        <td>
                          <button type="button" className="btn sm" data-act="modal" data-k="item" data-id={i.code}>
                            Sửa
                          </button>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              )
            })}
          </table>
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (ItemsLive.jsx)
export function ItemsPage() {
  return USE_MOCK ? <ItemsSim /> : <ItemsLive />
}

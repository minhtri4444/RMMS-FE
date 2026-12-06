import { useState } from 'react'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Chip, RobotTag } from '../../../components/ui/Chips'
import { Loading } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { SCREENS } from '../../../constants/navigation'
import { LOCATION_KIND } from '../../../constants/locations'
import { MtypeModal } from '../components/AdminModals'

const small = { fontSize: 12.5 }
const note = { fontSize: 12.5, margin: '10px 0 0' }
const CONF_WHY = {
  MEDICINE_DELIVERY: 'Thuốc theo y lệnh, khoa thường có điều dưỡng ở quầy',
  SUPPLY_DELIVERY: 'Vật tư không gấp, khoa có thể đang bận nên cho lâu hơn',
  SPECIMEN_TRANSPORT: 'Mẫu để lâu bị hỏng nên chờ ngắn nhất',
}
const mmss = (s) => {
  const v = Math.max(0, Math.ceil(s || 0))
  return Math.floor(v / 60) + ':' + String(v % 60).padStart(2, '0')
}
const splitQty = (q, cap) => {
  const out = []
  for (let left = q; left > 0; left -= cap) out.push(Math.min(cap, left))
  return out
}

// confCell() của engine
const ConfCell = ({ type: m }) =>
  m.mode === 'BATCH' ? (
    <>
      Cảm biến ngăn tự xác nhận · chờ tối đa <b>{mmss(m.confirmTimeout)}</b>
      <div className="muted" style={{ fontSize: 12 }}>quá giờ còn hàng → báo Operator (A1)</div>
    </>
  ) : (
    'Không áp dụng (robot chỉ đi qua điểm)'
  )

const Num = ({ label, value, onChange, ...rest }) => (
  <label className="f">
    {label}
    <input type="number" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
  </label>
)

// assumptionCard() của engine
function AssumptionCard({ config, types, robotTypes, items }) {
  const drain = 0.012 * 60
  const chg = 0.05 * 60
  const runMin = Math.round(100 / drain)
  const chgMin = Math.round((90 - config.lowBat) / chg)
  const ex = items.find((i) => i.code === 'TH-NACL') || items[0]
  const exQ = ex ? ex.capPerSlot * 2 + Math.max(1, Math.floor(ex.capPerSlot / 2)) : 0
  const exP = ex ? splitQty(exQ, ex.capPerSlot) : []
  const tag = (code) => <RobotTag color={(robotTypes.find((t) => t.code === code) || {}).color} label={code} />
  return (
    <div className="card tbl-wrap">
      <h2>Giả định theo loại robot và loại công việc</h2>
      <p className="muted" style={{ fontSize: 12.5, margin: '-4px 0 10px' }}>
        Số liệu giả định của prototype, cần nhóm và bệnh viện xác nhận. Trong Webots, mỗi ngăn gắn một cảm biến báo ngăn trống.
      </p>
      <table>
        <thead>
          <tr>
            <th>Loại robot</th>
            <th>Công việc</th>
            <th>Ngăn chứa</th>
            <th>Tải mỗi ngăn</th>
            <th>Tải trọng tối đa</th>
            <th>Tốc độ</th>
            <th>Nhà / trạm sạc</th>
          </tr>
        </thead>
        <tbody>
          {robotTypes.map((v) => {
            const full = v.slots ? +(v.slots * v.slotKg).toFixed(2) : null
            const okp = full == null || full <= v.payload
            const jobs = types.filter((m) => m.robotType === v.code)
            return (
              <tr key={v.code}>
                <td>
                  {tag(v.code)}
                  <div className="muted" style={{ fontSize: 12 }}>{v.name}</div>
                </td>
                <td style={small}>
                  {jobs.length
                    ? jobs.map((m, i) => (
                        <span key={m.code}>
                          {i > 0 && <br />}
                          {m.name}
                        </span>
                      ))
                    : '—'}
                </td>
                <td className="num">
                  {v.slots ? (
                    <>
                      <b>{v.slots}</b> ngăn
                      <div className="muted" style={{ fontSize: 12 }}>
                        {v.slotSize || ''}
                        {v.slotLiters ? ' · ' + v.slotLiters + ' L' : ''}
                      </div>
                    </>
                  ) : (
                    'không có ngăn'
                  )}
                </td>
                <td className="num">{v.slots ? `≤ ${v.slotKg} kg` : '—'}</td>
                <td className="num">
                  <b>{v.payload}</b> {v.payloadUnit || 'kg'}
                  <div className="muted" style={{ fontSize: 12 }}>
                    {full != null ? (
                      <>
                        {v.slots} × {v.slotKg} = {full} kg{' '}
                        <Chip tone={okp ? 'ok' : 'crit'} plain>
                          {okp ? 'trong tải' : 'vượt tải'}
                        </Chip>
                      </>
                    ) : v.code === 'WASTE_CART' ? (
                      '1 thùng kín'
                    ) : (
                      '1 bình nước'
                    )}
                  </div>
                </td>
                <td className="num">{v.speed} m/s</td>
                <td style={small}>{LOCATION_KIND[v.homeKind] || v.homeKind}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <table style={{ marginTop: 14 }}>
        <thead>
          <tr>
            <th>Loại công việc</th>
            <th>Robot</th>
            <th>Danh mục</th>
            <th>Xác nhận giao hàng</th>
            <th>Vì sao thời gian chờ như vậy</th>
          </tr>
        </thead>
        <tbody>
          {types.map((m) => (
            <tr key={m.code}>
              <td>
                <b>{m.name}</b>
                <div className="muted" style={{ fontSize: 12 }}>{m.mode === 'BATCH' ? 'Nhập theo lô' : 'Theo lịch định kỳ'}</div>
              </td>
              <td>{tag(m.robotType)}</td>
              <td className="num">{m.mode === 'BATCH' ? items.filter((i) => i.missionType === m.code).length + ' mặt hàng' : '—'}</td>
              <td style={small}>
                <ConfCell type={m} />
              </td>
              <td className="muted" style={small}>
                {m.mode === 'BATCH' ? CONF_WHY[m.code] || '' : 'Không có người nhận'}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <ul className="plain" style={{ margin: '12px 0 0', fontSize: 12.5, lineHeight: 1.55 }}>
        <li>
          <b>File bệnh viện là tổng nhu cầu:</b> mỗi dòng ghi khoa, mặt hàng, số lượng. Hệ thống tự chia dòng thành ⌈số lượng / tối đa mỗi ngăn⌉ đơn, ngăn đầy trước, ngăn cuối chứa phần lẻ.
          {ex ? ` Ví dụ ${ex.name}: ${exQ} ${ex.unit}, tối đa ${ex.capPerSlot} ${ex.unit}/ngăn → ${exP.length} đơn ${exP.join(' + ')}.` : ''}
        </li>
        <li>
          <b>Một ngăn = một đơn = một mặt hàng của một khoa.</b> Không trộn hàng hay trộn khoa trong một ngăn, để mỗi ngăn trống ứng đúng một đơn đã giao và khoa không lấy nhầm. Sức
          chứa tối đa mỗi ngăn của từng mặt hàng lấy theo thể tích hoặc khối lượng, cái nào chạm trước, và luôn có tối đa × khối lượng một đơn vị ≤ tải mỗi ngăn. Số ngăn × tải mỗi
          ngăn ≤ tải trọng, nên lúc lập kế hoạch chỉ cần đếm ngăn (BR-11).
        </li>
        <li>
          <b>Robot tự xác nhận giao hàng bằng cảm biến:</b> tới khoa, robot mở các ngăn của khoa đó. Nhân viên khoa lấy hàng ra; ngăn phải được lấy hết hàng, cảm biến báo ngăn trống
          thì robot gửi <span className="mono">COMPARTMENT_EMPTY</span> và đơn mới thành Hoàn thành. Lấy chưa hết thì ngăn vẫn tính là còn hàng. Robot có thêm nút “Đã lấy hàng”:
          bấm thì robot đi ngay, quên bấm thì robot tự đi sau 15 giây khi ngăn đã trống (A2), bấm khi ngăn còn hàng thì robot không đi và báo tại chỗ (A3).
        </li>
        <li>
          <b>Hết thời gian chờ:</b> mỗi loại việc có thời gian chờ riêng (bảng trên). Hết giờ mà ngăn vẫn còn hàng, hệ thống báo Operator chọn chờ thêm hoặc cho đi tiếp (không phản hồi
          2 phút thì robot tự đi). Đơn còn hàng ghi <b>DELIVERY_FAILED</b>, robot giao nốt rồi mang hàng về điểm lấy; Operator chọn giao lại hoặc huỷ (A1).
        </li>
        <li>
          <b>Pin:</b> hao {drain.toFixed(2).replace('.', ',')}% mỗi phút khi chạy (khoảng {runMin} phút từ 100%), sạc {chg}% mỗi phút (từ {config.lowBat}% lên 90% mất khoảng {chgMin}{' '}
          phút). Dưới {config.lowBat}% không nhận chuyến và tự về sạc.
        </li>
        <li>
          <b>Trạm sạc:</b> mỗi trạm có số cổng cố định. Trạm nhà đầy thì sang trạm khác cùng tầng, hết cổng thì chờ. Robot lau hành lang chỉ dùng trạm CLEAN.
        </li>
        <li>
          <b>Điểm lấy hàng:</b> robot dừng {config.stopProd} giây để nạp hàng vào các ngăn. Nhiều ngăn giao cùng một khoa thì robot dừng một lần. Giờ giao tính từ lúc robot tới khoa.
        </li>
      </ul>
    </div>
  )
}

const formOf = (c) => ({
  stopProd: String(c.stopProd),
  lowBat: String(c.lowBat),
  schedWait: String(c.schedWait),
  timeout: String(c.timeout),
  levels: Object.fromEntries(Object.entries(c.levels).map(([k, v]) => [k, String(v)])),
  w: Object.fromEntries(Object.entries(c.w).map(([k, v]) => [k, String(v)])),
  beta: String(c.beta),
})
const num = (v) => (String(v).trim() === '' ? null : +v)

function ConfigBody({ config: c, types, robotTypes, items, floors, locations }) {
  const run = useCommand()
  const [form, setForm] = useState(() => formOf(c))
  const [edit, setEdit] = useState(null)
  const PRI = c.priorities
  const set = (k) => (v) => setForm((f) => ({ ...f, [k]: v }))
  const setIn = (g, k) => (v) => setForm((f) => ({ ...f, [g]: { ...f[g], [k]: v } }))
  const save = () =>
    run('config.save', {
      stopProd: num(form.stopProd),
      lowBat: num(form.lowBat),
      schedWait: num(form.schedWait),
      timeout: num(form.timeout),
      levels: Object.fromEntries(Object.keys(PRI).map((k) => [k, num(form.levels[k])])),
      w: Object.fromEntries(Object.keys(PRI).map((k) => [k, num(form.w[k])])),
      beta: num(form.beta),
    }).catch(() => {})
  const toggle = (m) => run('missionTypes.toggle', { code: m.code, active: !m.enabled }).catch(() => {})
  const editing = edit && types.find((m) => m.code === edit)
  return (
    <>
      <PageHeader
        screen="config"
        actions={
          <button type="button" className="btn pri" onClick={save}>
            Lưu cấu hình
          </button>
        }
      >
        Mọi giá trị dưới đây là dữ liệu cấu hình (BR-28). Đổi xong bấm Lưu, không cần sửa code. Loại nhiệm vụ sửa trực tiếp trong bảng; loại robot ở màn Robot, danh mục hàng ở màn
        Danh mục hàng.
      </PageHeader>
      <div className="grid g2">
        <div className="card">
          <h2>Ngưỡng &amp; thời gian</h2>
          <div className="form">
            <Num label="Thời gian dừng mỗi điểm khi vận hành (giây)" value={form.stopProd} onChange={set('stopProd')} min="5" />
            <Num label="Pin thấp, không nhận chuyến (%)" value={form.lowBat} onChange={set('lowBat')} min="5" max="60" />
            <Num label="Lịch định kỳ chờ tối đa (phút)" value={form.schedWait} onChange={set('schedWait')} min="1" />
            <Num label="Mất kết nối sau (giây)" value={form.timeout} onChange={set('timeout')} min="2" />
          </div>
        </div>
        <div className="card">
          <h2>Mức ưu tiên (điểm cơ bản, BR-07)</h2>
          <div className="form">
            {Object.keys(PRI).map((k) => (
              <Num key={k} label={`${PRI[k]} (${k})`} value={form.levels[k] ?? ''} onChange={setIn('levels', k)} />
            ))}
          </div>
          <p className="muted" style={note}>
            Điểm ưu tiên = điểm mức + cộng theo hạn (≤30 phút +25, ≤60 +15, ≤120 +5) + cộng theo thời gian chờ (tối đa +20). Điểm phải tăng dần: Thường &lt; Cao &lt; Khẩn.
          </p>
          <h2 style={{ marginTop: 14 }}>Mục tiêu của AI (NSF-02)</h2>
          <div className="form">
            {Object.keys(PRI).map((k) => (
              <Num key={k} label={`Trọng số ${PRI[k]} khi tính trễ`} value={form.w[k] ?? ''} onChange={setIn('w', k)} min="1" />
            ))}
            <Num label="β: phút có trọng số đổi cho 1 mét" value={form.beta} onChange={set('beta')} step="0.001" min="0" max="1" />
          </div>
          <p className="muted" style={note}>
            AI chọn kế hoạch có <b>tổng phút trễ × trọng số</b> nhỏ nhất. Nếu bằng nhau thì chọn kế hoạch giao sớm và đi ít đường hơn (Σ trọng số × thời điểm giao + β × quãng đường).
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
            {types.map((m) => (
              <tr key={m.code} className={m.enabled ? '' : 'off'}>
                <td className="mono">{m.code}</td>
                <td>
                  <b>{m.name}</b>
                  <div className="muted" style={{ fontSize: 12 }}>{m.description || ''}</div>
                </td>
                <td>
                  <RobotTag color={(robotTypes.find((t) => t.code === m.robotType) || {}).color} label={m.robotType} />
                </td>
                <td style={small}>
                  {m.mode === 'BATCH'
                    ? floors.map((f) => {
                        const p = m.pickupOf?.[f.code]
                        return (
                          <div key={f.code}>
                            {f.code}: {p ? p.name : <span style={{ color: 'var(--warn)' }}>chưa đặt</span>}
                          </div>
                        )
                      })
                    : m.code === 'WASTE_COLLECTION'
                      ? 'Mọi điểm gom rác của tầng'
                      : 'Các đoạn hành lang của tầng'}
                </td>
                <td>{m.mode === 'BATCH' ? 'Import theo lô' : 'Lịch định kỳ'}</td>
                <td style={small}>
                  <ConfCell type={m} />
                </td>
                <td>
                  <Chip tone={m.enabled ? 'ok' : 'muted'}>{m.enabled ? 'Đang bật' : 'Đang tắt'}</Chip>
                </td>
                <td className="num">{m.today}</td>
                <td>
                  <div className="t-act">
                    <button type="button" className="btn sm" onClick={() => setEdit(m.code)}>
                      Sửa
                    </button>
                    <button type="button" className="btn sm" onClick={() => toggle(m)}>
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
        Loại robot và số ngăn ở màn <Link to={SCREENS.robots.path}>Robot</Link>; danh mục hàng và sức chứa mỗi ngăn ở màn <Link to={SCREENS.items.path}>Danh mục hàng</Link>.
      </div>
      <AssumptionCard config={c} types={types} robotTypes={robotTypes} items={items} />
      {editing && <MtypeModal type={editing} robotTypes={robotTypes} floors={floors} locations={locations} onClose={() => setEdit(null)} />}
    </>
  )
}

export function ConfigPage() {
  const config = useResource('config').data
  const types = useResource('missionTypes').data?.items
  const robotTypes = useResource('robotTypes').data?.items
  const items = useResource('items').data?.items || []
  const floors = useResource('floors').data?.items || []
  const locations = useResource('locations.admin').data?.items || []
  if (!config || !types || !robotTypes) return <Loading />
  const { priorities, ...values } = config
  return (
    <ConfigBody
      key={JSON.stringify(values) + Object.keys(priorities).join()}
      config={config}
      types={types}
      robotTypes={robotTypes}
      items={items}
      floors={floors}
      locations={locations}
    />
  )
}

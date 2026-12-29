import { useState } from 'react'
import { Save } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Chip, RobotTag } from '../../../components/ui/Chips'
import { Loading } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { LOCATION_KIND } from '../../../constants/locations'
import { BATTERY } from '../../../constants/battery'
import { MtypeModal } from '../components/AdminModals'

const small = { fontSize: 12.5 }
const CONF_WHY = {
  MEDICINE_DELIVERY: 'Thuốc theo y lệnh, khoa thường có điều dưỡng trực quầy',
  SUPPLY_DELIVERY: 'Vật tư không gấp nên cho thời gian chờ dài hơn',
  SPECIMEN_TRANSPORT: 'Mẫu xét nghiệm cần bảo quản nên chờ ngắn nhất',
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

const ConfCell = ({ type: m }) =>
  m.mode === 'BATCH' ? (
    <>
      Cảm biến ngăn · chờ <b>{mmss(m.confirmTimeout)}</b>
      <div className="muted" style={{ fontSize: 12 }}>hết giờ còn hàng → báo Operator</div>
    </>
  ) : (
    'Không áp dụng'
  )

const Num = ({ label, value, onChange, ...rest }) => (
  <label className="f">
    {label}
    <input type="number" value={value} onChange={(e) => onChange(e.target.value)} {...rest} />
  </label>
)

function AssumptionCard({ config, types, robotTypes, items }) {
  const range = Math.floor(10 / BATTERY.drainPerMeter) * 10
  const chargeSeconds = Math.round((BATTERY.full - config.lowBat) / BATTERY.chargePerSecond)
  const ex = items.find((i) => i.code === 'TH-NACL') || items[0]
  const exQ = ex ? ex.capPerSlot * 2 + Math.max(1, Math.floor(ex.capPerSlot / 2)) : 0
  const exP = ex ? splitQty(exQ, ex.capPerSlot) : []
  const tag = (code) => {
    const t = robotTypes.find((x) => x.code === code) || {}
    return <RobotTag color={t.color} label={t.name || code} />
  }
  return (
    <details className="card tbl-wrap">
      <summary>
        <b>Thông số &amp; giả định vận hành</b> <span className="muted">(mô tả chi tiết loại robot, cảm biến và pin)</span>
      </summary>
      <div style={{ marginTop: 12 }}>
        <table>
          <thead>
            <tr>
              <th>Loại robot</th>
              <th>Công việc</th>
              <th>Ngăn chứa</th>
              <th>Tải / ngăn</th>
              <th>Tải trọng</th>
              <th>Tốc độ</th>
              <th>Trạm nhà</th>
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
                      'không có'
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
                            {okp ? 'đạt' : 'vượt'}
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
              <th>Xác nhận giao</th>
              <th>Ghi chú thời gian chờ</th>
            </tr>
          </thead>
          <tbody>
            {types.map((m) => (
              <tr key={m.code}>
                <td>
                  <b>{m.name}</b>
                  <div className="muted" style={{ fontSize: 12 }}>{m.mode === 'BATCH' ? 'Theo lô' : 'Định kỳ'}</div>
                </td>
                <td>{tag(m.robotType)}</td>
                <td className="num">{m.mode === 'BATCH' ? items.filter((i) => i.missionType === m.code).length + ' món' : '—'}</td>
                <td style={small}><ConfCell type={m} /></td>
                <td className="muted" style={small}>{m.mode === 'BATCH' ? CONF_WHY[m.code] || '' : 'Không có người nhận'}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <ul className="plain" style={{ margin: '12px 0 0', fontSize: 12.5, lineHeight: 1.55 }}>
          <li>
            <b>Tự tách ngăn:</b> 1 ngăn = 1 đơn = 1 mặt hàng của 1 khoa.
            {ex ? ` Ví dụ ${ex.name}: ${exQ} ${ex.unit} (≤ ${ex.capPerSlot}/ngăn) → ${exP.length} đơn (${exP.join(' + ')}).` : ''}
          </li>
          <li>
            <b>Xác nhận giao hàng:</b> cảm biến báo ngăn trống hoàn toàn mới ghi Hoàn thành; nút “Đã lấy hàng” giúp đi ngay, quên bấm tự đi sau 15 giây.
          </li>
          <li>
            <b>Pin:</b> hao {String(BATTERY.drainPerMeter).replace('.', ',')}% mỗi mét (đầy pin đi được khoảng {range} m), sạc {BATTERY.chargePerSecond}% mỗi giây (
            {config.lowBat}% → {BATTERY.full}% mất khoảng {chargeSeconds} giây). Bản mô phỏng sạc nhanh hơn robot thật để dễ theo dõi.
          </li>
        </ul>
      </div>
    </details>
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
            <Save size={15} />
            Lưu cấu hình
          </button>
        }
      >
        Thay đổi ngưỡng pin, thời gian chờ, điểm ưu tiên, trọng số AI và cấu hình loại nhiệm vụ mà không cần sửa mã nguồn.
      </PageHeader>
      <div className="grid g2">
        <div className="card">
          <h2>Ngưỡng vận hành</h2>
          <div className="form">
            <Num label="Dừng mỗi điểm (giây)" value={form.stopProd} onChange={set('stopProd')} min="5" />
            <Num label="Ngưỡng pin thấp (%)" value={form.lowBat} onChange={set('lowBat')} min="5" max="60" />
            <Num label="Chờ lịch định kỳ (phút)" value={form.schedWait} onChange={set('schedWait')} min="1" />
            <Num label="Mất kết nối sau (giây)" value={form.timeout} onChange={set('timeout')} min="2" />
          </div>
        </div>
        <div className="card">
          <h2>Điểm ưu tiên cơ bản</h2>
          <div className="form">
            {Object.keys(PRI).map((k) => (
              <Num key={k} label={PRI[k]} value={form.levels[k] ?? ''} onChange={setIn('levels', k)} />
            ))}
          </div>
          <h2 style={{ marginTop: 16 }}>Trọng số tối ưu AI</h2>
          <div className="form">
            {Object.keys(PRI).map((k) => (
              <Num key={k} label={`Trễ · ${PRI[k]}`} value={form.w[k] ?? ''} onChange={setIn('w', k)} min="1" />
            ))}
            <Num label="Hệ số β (phút/m)" value={form.beta} onChange={set('beta')} step="0.001" min="0" max="1" />
          </div>
        </div>
      </div>
      <div className="card tbl-wrap">
        <h2>Loại nhiệm vụ</h2>
        <table>
          <thead>
            <tr>
              <th>Loại nhiệm vụ</th>
              <th>Robot</th>
              <th>Điểm lấy hàng</th>
              <th>Cách nhận</th>
              <th>Xác nhận giao</th>
              <th>Trạng thái</th>
              <th>Hôm nay</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {types.map((m) => (
              <tr key={m.code} className={m.enabled ? '' : 'off'}>
                <td style={{ minWidth: 170 }}>
                  <b>{m.name}</b>
                  <div className="mono muted" style={{ fontSize: 11.5 }}>{m.code}</div>
                  <div className="muted" style={{ fontSize: 12 }}>{m.description || ''}</div>
                </td>
                <td className="rt-wrap">
                  <RobotTag color={(robotTypes.find((t) => t.code === m.robotType) || {}).color} label={(robotTypes.find((t) => t.code === m.robotType) || {}).name || m.robotType} />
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
                      ? 'Mọi điểm rác tầng'
                      : 'Các đoạn hành lang'}
                </td>
                <td>{m.mode === 'BATCH' ? 'Theo lô' : 'Định kỳ'}</td>
                <td style={small}>
                  <ConfCell type={m} />
                </td>
                <td>
                  <Chip tone={m.enabled ? 'ok' : 'muted'}>{m.enabled ? 'Bật' : 'Tắt'}</Chip>
                </td>
                <td className="num">{m.today}</td>
                <td>
                  <div className="t-act" style={{ flexWrap: 'wrap' }}>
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

import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { Chip } from '../../../components/ui/Chips'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'

const Num = ({ label, value, onChange, ...rest }) => (
  <label className="f">
    {label}
    <input type="number" value={value} onChange={(e) => onChange(e.target.value === '' ? '' : +e.target.value)} {...rest} />
  </label>
)

// Form giữ bản sao cấu hình; bấm Lưu mới gửi PUT /config
function ConfigForm({ config }) {
  const run = useCommand()
  const [c, setC] = useState(config)
  const set = (key) => (v) => setC((x) => ({ ...x, [key]: v }))
  const setIn = (group, key) => (v) => setC((x) => ({ ...x, [group]: { ...x[group], [key]: v } }))
  const P = config.priorities
  return (
    <>
      <div className="actions" style={{ justifyContent: 'flex-end', marginBottom: 8 }}>
        <button type="button" className="btn pri" onClick={() => run('config.save', c)}>
          Lưu cấu hình
        </button>
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>Ngưỡng &amp; thời gian</h2>
          <div className="form">
            <Num label="Thời gian dừng mỗi điểm lấy (giây)" value={c.stopProd} onChange={set('stopProd')} min="5" />
            <Num label="Pin thấp, không nhận chuyến (%)" value={c.lowBat} onChange={set('lowBat')} min="5" max="60" />
            <Num label="Lịch định kỳ chờ tối đa (phút)" value={c.schedWait} onChange={set('schedWait')} min="1" />
            <Num label="Mất kết nối sau (giây)" value={c.timeout} onChange={set('timeout')} min="2" />
          </div>
        </div>
        <div className="card">
          <h2>Mức ưu tiên (điểm cơ bản, BR-07)</h2>
          <div className="form">
            {Object.keys(P).map((k) => (
              <Num key={k} label={`${P[k]} (${k})`} value={c.levels[k]} onChange={setIn('levels', k)} />
            ))}
          </div>
          <h2 style={{ marginTop: 14 }}>Mục tiêu của AI (NSF-02)</h2>
          <div className="form">
            {Object.keys(P).map((k) => (
              <Num key={k} label={`Trọng số ${P[k]} khi tính trễ`} value={c.w[k]} onChange={setIn('w', k)} min="1" />
            ))}
            <Num label="β: phút có trọng số đổi cho 1 mét" value={c.beta} onChange={set('beta')} step="0.001" min="0" max="1" />
          </div>
          <p className="muted" style={{ fontSize: 12.5, margin: '10px 0 0' }}>
            AI chọn kế hoạch có <b>tổng phút trễ × trọng số</b> nhỏ nhất; bằng nhau thì chọn kế hoạch giao sớm và đi ít đường hơn. Backend gửi trọng số này sang AI mỗi lần lập kế hoạch.
          </p>
        </div>
      </div>
    </>
  )
}

export function ConfigLive() {
  const config = useResource('config')
  const missionTypes = useResource('missionTypes')
  const run = useCommand()
  return (
    <>
      <PageHeader screen="config">Mọi giá trị dưới đây là dữ liệu cấu hình (BR-28). Đổi xong bấm Lưu, không cần sửa code.</PageHeader>
      <Resource state={config}>{(c) => <ConfigForm key={JSON.stringify(c)} config={c} />}</Resource>
      <Resource state={missionTypes}>
        {(data) => (
          <div className="card tbl-wrap">
            <h2>Loại nhiệm vụ</h2>
            <table>
              <thead>
                <tr>
                  <th>Mã</th>
                  <th>Tên</th>
                  <th>Robot thực hiện</th>
                  <th>Cách nhận việc</th>
                  <th>Chờ xác nhận</th>
                  <th>Trạng thái</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {data.items.map((m) => (
                  <tr key={m.code} className={m.enabled ? '' : 'off'}>
                    <td className="mono">{m.code}</td>
                    <td>
                      <b>{m.name}</b>
                      <div className="muted" style={{ fontSize: 12 }}>{m.description}</div>
                    </td>
                    <td>{m.robotType}</td>
                    <td>{m.mode === 'BATCH' ? 'Import theo lô' : 'Lịch định kỳ'}</td>
                    <td className="num">{m.confirmTimeout ? `${m.confirmTimeout} giây` : '—'}</td>
                    <td>
                      <Chip tone={m.enabled ? 'ok' : 'muted'}>{m.enabled ? 'Đang bật' : 'Đang tắt'}</Chip>
                    </td>
                    <td>
                      <button type="button" className="btn sm" onClick={() => run('missionTypes.setActive', { code: m.code, active: !m.enabled })}>
                        {m.enabled ? 'Tắt' : 'Bật'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
    </>
  )
}

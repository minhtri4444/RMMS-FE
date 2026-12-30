import { useState } from 'react'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { USE_MOCK } from '../../../services/api/apiClient'

// Không bày trong danh sách. Hệ thống vẫn tự xếp kế hoạch dự phòng khi AI thật sự không trả lời.
const HIDDEN = new Set(['E3'])

// Giả lập tình huống để demo: mock, hoặc backend ở môi trường Development (Webots). onCreated(incidentId): chọn sự cố vừa tạo.
export function ScenarioPanel({ onCreated }) {
  const run = useCommand()
  const [scenario, setScenario] = useState('B2')
  const [robotId, setRobotId] = useState('')
  const [busy, setBusy] = useState(false)
  const state = useResource('scenarios', { scenario })
  const [last, setLast] = useState(null)
  const data = state.data || last
  if (state.data && state.data !== last) setLast(state.data)
  if (!data) return null

  const robots = [...data.ready, ...data.forward]
  const groups = data.groups.map((g) => ({ ...g, items: g.items.filter((x) => !HIDDEN.has(x.code)) })).filter((g) => g.items.length)
  const picked = robots.some((r) => r.id === robotId) ? robotId : ''

  const create = async () => {
    setBusy(true)
    try {
      const res = await run('scenarios.run', { scenario, robotId: picked })
      if (res.incidentId) onCreated(res.incidentId)
    } catch {
      // lỗi đã hiện ở thông báo
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="card">
        <h2>Giả lập tình huống ({USE_MOCK ? 'chỉ có khi chạy mô phỏng' : 'chỉ có ở môi trường Development'})</h2>
        {USE_MOCK ? (
          <p className="muted" style={{ fontSize: 12.5, margin: '0 0 8px' }}>
            Chọn tình huống rồi bấm Tạo. Hệ thống tự chọn robot đang ở đúng trạng thái; nếu chưa có thì <b>tua nhanh</b> một robot đang chạy, hoặc <b>tạo một chuyến mẫu</b> 3
            điểm giao cho robot rảnh rồi tua tới đúng thời điểm. Ngoài ra A1 còn tự xảy ra khi bật “Có khoa không lấy hàng”, A2 tự xảy ra với khoảng 1/5 ngăn.
          </p>
        ) : (
          <p className="muted" style={{ fontSize: 12.5, margin: '0 0 8px' }}>
            Chọn tình huống rồi bấm Tạo. Hệ thống chọn robot đang ở đúng trạng thái. Mất kết nối và pin yếu được gửi xuống robot Webots (<b>FAULT</b>); robot báo lỗi thì
            dừng bằng lệnh <b>STOP</b>; các tình huống khác chỉ ghi sự cố. Webots không tua nhanh được: lập kế hoạch, phát lệnh rồi tạo tình huống khi robot tới đúng lúc.
          </p>
        )}
        <div className="actions" style={{ alignItems: 'flex-end', flexWrap: 'wrap', gap: 10 }}>
          <label className="f" style={{ minWidth: 300 }}>
            Tình huống
            <select
              value={scenario}
              onChange={(e) => {
                setScenario(e.target.value)
                setRobotId('')
              }}
            >
              {groups.map((g) => (
                <optgroup key={g.label} label={g.label}>
                  {g.items.map((x) => (
                    <option key={x.code} value={x.code}>
                      {x.label}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
          {data.needsRobot && (
            <label className="f" style={{ minWidth: 300 }}>
              Robot
              <select value={picked} onChange={(e) => setRobotId(e.target.value)}>
                <option value="">{data.autoLabel}</option>
                {data.ready.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
                {data.forward.length > 0 && (
                  <optgroup label="Tua nhanh tới đúng thời điểm">
                    {data.forward.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.label}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
          )}
          <button type="button" className="btn pri" onClick={create} disabled={busy}>
            Tạo tình huống
          </button>
        </div>
        <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>{data.hint}</p>
      </div>

      <details className="card tbl-wrap">
        <summary>
          <b>Danh sách tình huống</b> <span className="muted">· cách tạo từng tình huống khi demo</span>
        </summary>
        <table style={{ marginTop: 10 }}>
          <thead>
            <tr>
              <th>Mã</th>
              <th>Tình huống</th>
              <th>Cách tạo</th>
            </tr>
          </thead>
          <tbody>
            {data.docRows.map((r) => (
              <tr key={r.code}>
                <td className="mono nw">{r.code}</td>
                <td>{r.name}</td>
                <td className="muted" style={{ fontSize: 12.5 }}>{r.how}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>Nhóm D (bản đồ) thuộc màn của Administrator.</p>
      </details>
    </>
  )
}

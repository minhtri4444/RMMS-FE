import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Loading } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'

export function MqttPage() {
  const [includeState, setIncludeState] = useState(false)
  const { data, reload } = useResource('mqtt.messages', { includeState })
  usePolling(reload, 3000)
  if (!data) return <Loading />
  const list = data.items
  return (
    <>
      <PageHeader
        screen="mqtt"
        actions={
          <label className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" checked={includeState} onChange={(e) => setIncludeState(e.target.checked)} />
            Hiện cả trạng thái định kỳ
          </label>
        }
      >
        Màn kỹ thuật, không phải màn của Operator: cho cả nhóm thấy backend nói chuyện với robot ra sao. Định dạng chỉ là <b>minh hoạ</b>; hợp đồng chính thức do người phụ trách
        tích hợp robot chốt.
      </PageHeader>
      <div className="card tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Giờ</th>
              <th>Chiều</th>
              <th>Topic</th>
              <th>Nội dung</th>
            </tr>
          </thead>
          <tbody>
            {list.map((m, i) => (
              <tr key={i}>
                <td className="mono nw">{m.t}</td>
                <td className="nw">{m.dir}</td>
                <td className="mono">{m.topic}</td>
                <td>
                  <pre className="json">{JSON.stringify(m.payload)}</pre>
                </td>
              </tr>
            ))}
            {!list.length && (
              <tr>
                <td colSpan="4" className="muted">Chưa có tin nhắn. Phát lệnh một kế hoạch để thấy lệnh order.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </>
  )
}

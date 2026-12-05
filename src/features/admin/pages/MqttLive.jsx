import { useState } from 'react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { Resource } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { usePolling } from '../../../hooks/usePolling'
import { formatClockSec } from '../../../utils/format'

export function MqttLive() {
  const [includeState, setIncludeState] = useState(false)
  const msgs = useResource('mqtt', { includeState })
  usePolling(msgs.reload, 2000)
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
        Màn kỹ thuật: 80 tin MQTT gần nhất giữa backend và robot (IN: robot gửi lên, OUT: backend gửi xuống). Chỉ có ở môi trường Development.
      </PageHeader>
      <Resource state={msgs}>
        {(data) => (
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
                {data.items.map((m, i) => (
                  <tr key={m.at + i}>
                    <td className="mono nw">{formatClockSec(m.at)}</td>
                    <td className="nw">{m.direction === 'OUT' ? 'Backend → robot' : 'Robot → backend'}</td>
                    <td className="mono">{m.topic}</td>
                    <td>
                      <pre className="json">{JSON.stringify(m.payload)}</pre>
                    </td>
                  </tr>
                ))}
                {!data.items.length && (
                  <tr>
                    <td colSpan="4" className="muted">Chưa có tin nhắn. Phát lệnh một kế hoạch để thấy lệnh order.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </Resource>
    </>
  )
}

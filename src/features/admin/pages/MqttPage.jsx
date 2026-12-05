import { useSim } from '../../../sim/useSim'
import { Head } from '../../../sim/SimUi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { MqttLive } from './MqttLive'

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function MqttSim() {
  const sim = useSim('mqtt')
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S } = sim
    const list = S.mqtt
      .filter((m) => S.mqttState || !(m.payload.status && !m.payload.event && m.payload.status !== 'IDLE'))
      .slice()
      .reverse()
      .slice(0, 80)
    return (
      <>
        <Head
          screen="mqtt"
          sub={
            <>
              Màn kỹ thuật, không phải màn của Operator: cho cả nhóm thấy backend nói chuyện với robot ra sao. Định dạng chỉ là <b>minh hoạ</b>; hợp đồng chính thức do người phụ
              trách tích hợp robot chốt.
            </>
          }
        >
          <label className="muted" style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
            <input type="checkbox" data-chg="mqttState" defaultChecked={S.mqttState} />
            Hiện cả trạng thái định kỳ
          </label>
        </Head>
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
                <tr key={S.mqtt.length - i}>
                  <td className="mono nw">{sim.hhmmss(m.t)}</td>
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
  })
}

// Có backend thì dùng bản gọi API thật (MqttLive.jsx)
export function MqttPage() {
  return USE_MOCK ? <MqttSim /> : <MqttLive />
}

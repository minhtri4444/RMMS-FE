import { useSim } from '../../../sim/useSim'
import { Battery, FloorTabs, Head, RobotState } from '../../../sim/SimUi'
import { Chip } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { Loading } from '../../../components/ui/States'
import { USE_MOCK } from '../../../services/api/apiClient'
import { ChargingLive } from './ChargingLive'

const STATE_VN = { moving: 'đang chạy', stopped: 'đang dừng', returning: 'về trạm', idle: 'ở trạm', fault: 'lỗi', maintenance: 'bảo trì', suspended: 'tạm ngưng', waiting: 'chờ kết nối' }

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function ChargingSim() {
  const sim = useSim('sc18')
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, RTYPE, locName, stPorts, stFree, chargingAt } = sim
    const all = S.locs.filter(sim.isStation)
    const L = all.filter((l) => l.floor === S.floor)
    const tot = all.reduce((a, l) => a + stPorts(l), 0)
    const charging = S.robots.filter((r) => r.state === 'charging')
    const wait = S.robots.filter((r) => r.chgWait && r.state === 'idle')
    const full = all.filter((l) => stFree(l) <= 0).length
    const etaTo90 = (r) => Math.max(0, (90 - r.battery) / 0.05)
    return (
      <>
        <Head
          screen="charging"
          sub="Mỗi trạm sạc có số cổng cố định. Hệ thống ghi robot nào đang sạc ở trạm nào. Trạm nhà đầy thì robot sang trạm khác còn cổng trống cùng tầng; hết cổng thì chờ. Robot sạc tới 90% rồi nhận việc lại."
        >
          {S.role === 'admin' && (
            <button type="button" className="btn" data-act="nav" data-r="sc04">
              Sửa số cổng sạc
            </button>
          )}
        </Head>
        <div className="kpis">
          <Kpi label="Cổng sạc đang dùng" value={`${charging.length} / ${tot}`} sub={S.floors.length > 1 ? `${all.length} trạm trên ${S.floors.length} tầng` : `${all.length} trạm của ${S.floors[0]?.name || 'tầng'}`} />
          <Kpi label="Trạm đã đầy" value={full} sub={full ? 'robot sau phải đi trạm khác' : 'còn cổng ở mọi trạm'} color={full ? 'var(--warn)' : undefined} />
          <Kpi label="Robot chờ cổng sạc" value={wait.length} sub={wait.length ? wait.map((r) => r.id).join(', ') : 'không có'} />
          <Kpi label={`Pin thấp (dưới ${S.config.lowBat}%)`} value={S.robots.filter((r) => r.battery < S.config.lowBat).length} sub="không nhận chuyến mới" />
        </div>
        <FloorTabs sim={sim} />
        <div className="grid g2">
          {L.map((l) => {
            const g = chargingAt(l.code)
            const p = stPorts(l)
            const fr = stFree(l)
            const homeOf = S.robots.filter((r) => r.home === l.code && r.state !== 'charging')
            const toward = S.robots.filter((r) => r.goCharge && r.state === 'returning' && r.target === l.code)
            return (
              <div key={l.code} className="stn">
                <div className="trip-h">
                  <div>
                    <b>{l.name}</b> <span className="mono muted">{l.code}</span>
                    <div className="muted" style={{ fontSize: 12 }}>
                      {sim.LKIND[l.kind]}
                      {l.kind === 'CLEAN_STATION' ? ' · chỉ robot lau hành lang' : ' · xe thuốc, vật tư, gom rác'}
                    </div>
                  </div>
                  <Chip tone={fr <= 0 ? 'warn' : g.length ? 'accent' : 'ok'}>{fr <= 0 ? 'Đầy' : g.length ? 'Đang dùng' : 'Trống'}</Chip>
                </div>
                <div className="ports">
                  {Array.from({ length: p }, (_, k) => (
                    <i key={k} className={k < g.length ? 'f' : ''} />
                  ))}
                  <span className="muted num" style={{ marginLeft: 6, fontSize: 12.5 }}>
                    {g.length}/{p} cổng đang sạc
                  </span>
                </div>
                {g.map((r) => (
                  <div key={r.id} className="actions" style={{ justifyContent: 'space-between' }}>
                    <span>
                      <a href="#" data-act="robot" data-id={r.id}>
                        <b>{r.id}</b>
                      </a>{' '}
                      <span className="muted">
                        {RTYPE[r.type].name}
                        {r.home !== l.code ? ' · trạm nhà: ' + locName(r.home) : ''}
                      </span>
                    </span>
                    <span style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                      <span style={{ width: 70 }}>
                        <Battery sim={sim} value={r.battery} />
                      </span>
                      <span className="num muted" style={{ fontSize: 12.5 }}>
                        {Math.round(r.battery)}% · đủ 90% sau {sim.durS(etaTo90(r))}
                      </span>
                    </span>
                  </div>
                ))}
                {!g.length && <div className="muted" style={{ fontSize: 12.5 }}>Không có robot nào đang sạc ở đây.</div>}
                {toward.length > 0 && <div className="muted" style={{ fontSize: 12.5 }}>Đang tới: {toward.map((r) => r.id).join(', ')}</div>}
                <div className="muted" style={{ fontSize: 12 }}>
                  Robot lấy trạm này làm nhà: {homeOf.length ? homeOf.map((r) => `${r.id} (${STATE_VN[r.state] || r.state})`).join(', ') : 'không có / đang sạc tại chỗ'}
                </div>
              </div>
            )
          })}
          {!L.length && <div className="empty">Tầng này chưa có trạm sạc. Administrator thêm ở màn Vị trí &amp; điểm dừng.</div>}
        </div>
        <div className="card tbl-wrap">
          <h2>Robot và trạm sạc</h2>
          <table>
            <thead>
              <tr>
                <th>Robot</th>
                <th>Tầng</th>
                <th>Trạm nhà</th>
                <th>Đang sạc tại</th>
                <th>Pin</th>
                <th>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {S.robots.map((r) => (
                <tr key={r.id} className="click" data-act="robot" data-id={r.id}>
                  <td>
                    <b className="nw">{r.id}</b>
                    <div className="muted" style={{ fontSize: 12 }}>{RTYPE[r.type].name}</div>
                  </td>
                  <td>{r.floor}</td>
                  <td>{locName(r.home)}</td>
                  <td>
                    {r.state === 'charging' && r.station ? (
                      <>
                        <b>{locName(r.station)}</b> {r.station !== r.home && <Chip tone="warn" plain>trạm khác</Chip>}
                      </>
                    ) : r.goCharge && r.state === 'returning' && r.target ? (
                      <span className="muted">đang tới {locName(r.target)}</span>
                    ) : r.chgWait && r.state === 'idle' ? (
                      <Chip tone="warn" plain>chờ cổng sạc</Chip>
                    ) : (
                      <span className="muted">—</span>
                    )}
                  </td>
                  <td style={{ width: 100 }}>
                    <Battery sim={sim} value={r.battery} />
                    <div className="muted num" style={{ fontSize: 12 }}>{Math.round(r.battery)}%</div>
                  </td>
                  <td>
                    <RobotState robot={r} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="note">
          Giả định: sạc 3% mỗi phút, từ {S.config.lowBat}% lên 90% mất khoảng {Math.round((90 - S.config.lowBat) / 3)} phút. Robot dưới {S.config.lowBat}% không nhận chuyến
          và tự về sạc. Số cổng sạc do Administrator đặt ở màn Vị trí &amp; điểm dừng.
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (ChargingLive.jsx)
export function ChargingPage() {
  return USE_MOCK ? <ChargingSim /> : <ChargingLive />
}

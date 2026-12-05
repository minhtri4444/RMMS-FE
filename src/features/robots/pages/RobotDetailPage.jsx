import { useSelector } from 'react-redux'
import { useSim } from '../../../sim/useSim'
import { Battery, Head, Html, RobotState, TaskChips } from '../../../sim/SimUi'
import { Chip } from '../../../components/ui/Chips'
import { Loading } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { selectHumans, selectRobots } from '../../live/liveSlice'
import { FloorMap } from '../../live/components/FloorMap'
import { USE_MOCK } from '../../../services/api/apiClient'
import { RobotDetailLive } from './RobotDetailLive'

// Bảng ngăn chứa hàng: mỗi ngăn một đơn, trạng thái theo cảm biến
function SlotsCard({ sim, r }) {
  const T = sim.RTYPE[r.type]
  if (!T.slots) return null
  const tr = sim.trip(r.tripId)
  const pk = tr && (tr.kind === 'DELIVERY' || tr.kind === 'REASSIGN') ? tr.stops.find((s) => s.kind === 'pickup') : null
  const ids = pk ? pk.taskIds : []
  const loaded = !!(pk && pk.done)
  const a = r.await && r.state === 'stopped' ? r.await : null
  return (
    <div className="card tbl-wrap">
      <div className="trip-h" style={{ marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}>Ngăn chứa hàng</h2>
        {a && <Chip tone="warn">Chờ khoa lấy hàng · còn {sim.mmss(r.stopLeft)}</Chip>}
      </div>
      <table>
        <thead>
          <tr>
            <th>Ngăn</th>
            <th>Đơn</th>
            <th>Mặt hàng</th>
            <th>Giao tới</th>
            <th>Cảm biến</th>
            <th>Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: r.slots }, (_, k) => {
            const t = ids.map(sim.task).find((x) => x && x.slot === k + 1)
            if (!t)
              return (
                <tr key={k}>
                  <td className="num">{k + 1}</td>
                  <td colSpan="5" className="muted">Trống</td>
                </tr>
              )
            const c = a && a.cells.find((x) => x.taskId === t.id)
            const has = !loaded ? null : c ? !c.done : t.status === 'completed' ? false : t.status === 'failed' ? !!t.onboard : true
            return (
              <tr key={k}>
                <td className="num">{k + 1}</td>
                <td className="mono nw">{t.id}</td>
                <td>{sim.tItem(t) || t.note || ''}</td>
                <td>{sim.locName(t.dest)}</td>
                <td className="nw">{has == null ? '—' : has ? 'Còn hàng' : 'Trống'}</td>
                <td>
                  {c ? c.done ? <Chip tone="ok">Đã lấy, ngăn trống</Chip> : <Chip tone="warn">Ngăn mở, chờ khoa lấy</Chip> : !loaded ? <Chip>Chưa nạp hàng</Chip> : <TaskChips sim={sim} task={t} />}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
      <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>
        Mỗi ngăn {T.slotDim || ''}, tối đa {T.slotKg} kg, chứa một mặt hàng của một khoa. Cảm biến ngăn chỉ báo ngăn còn hàng hay đã trống. Khoa phải lấy hết hàng, cảm biến
        báo ngăn trống thì robot gửi <span className="mono">COMPARTMENT_EMPTY</span> và đơn mới được ghi Hoàn thành. Có người bấm nút “Đã lấy hàng” thì robot đi ngay; quên
        bấm thì robot tự đi sau 15 giây (A2). Hết thời gian chờ mà ngăn còn hàng thì báo Operator (A1).
      </p>
    </div>
  )
}

function loadedSlots(sim, r) {
  const tr = sim.trip(r.tripId)
  const pk = tr && (tr.kind === 'DELIVERY' || tr.kind === 'REASSIGN') ? tr.stops.find((s) => s.kind === 'pickup') : null
  const a = r.await && r.state === 'stopped' ? r.await : null
  if (!(pk && pk.done)) return 0
  return pk.taskIds.filter((id) => {
    const t = sim.task(id)
    if (!t) return false
    const c = a && a.cells.find((x) => x.taskId === id)
    if (c) return !c.done
    if (t.status === 'completed' || t.status === 'cancelled' || t.misTaken) return false
    if (t.status === 'failed') return !!t.onboard
    return true
  }).length
}

// Bản mô phỏng: chạy khi VITE_USE_MOCK khác false (không có backend)
function RobotDetailSim() {
  const sim = useSim('sc14')
  const liveRobots = useSelector(selectRobots)
  const humans = useSelector(selectHumans)
  const r0 = sim ? sim.robot(sim.S.selRobot) || sim.S.robots[0] : null
  const map = useResource('floors.map', { floor: r0?.floor }, { skip: !r0 })
  if (!sim) return <Loading />
  return sim.inFloor(() => {
    const { S, RTYPE, locName } = sim
    const r = sim.robot(S.selRobot) || S.robots[0]
    if (!r)
      return (
        <>
          <Head screen="robotDetail" />
          <div className="empty">Chưa có robot nào trong đội.</div>
        </>
      )
    const T = RTYPE[r.type]
    const tr = sim.trip(r.tripId)
    const op = sim.can()
    const evs = S.logs.filter((l) => l.obj.includes(r.id)).slice(-6).reverse()
    const running = ['moving', 'returning'].includes(r.state)
    return (
      <>
        <Head screen="robotDetail" sub={`${T.name} · ${r.floor} · trạm ${locName(r.home)}`}>
          <button type="button" className="btn" data-act="nav" data-r="sc13">
            ← Bản đồ
          </button>
        </Head>
        <div className="kpis">
          <div className="kpi">
            <span>Robot</span>
            <b style={{ fontSize: 22 }}>{r.id}</b>
            <RobotState robot={r} />
          </div>
          <div className="kpi">
            <span>Pin</span>
            <b>{Math.round(r.battery)}%</b>
            <Battery sim={sim} value={r.battery} />
          </div>
          <div className="kpi">
            <span>Tốc độ</span>
            <b>{r.connected && running ? sim.spd(r).toFixed(1) : '0.0'} m/s</b>
            <span>Ngăn: {r.slots || '—'}</span>
          </div>
          <div className="kpi">
            <span>Ngăn đang có hàng (cảm biến)</span>
            <b>{T.slots ? `${loadedSlots(sim, r)} / ${r.slots}` : '—'}</b>
            <span className="sb">{T.slots ? `${r.slots} ngăn × tối đa ${T.slotKg} kg` : r.type === 'WASTE_CART' ? 'thùng rác kín' : 'bình nước'}</span>
          </div>
          <div className="kpi">
            <span>Trạng thái gửi lần cuối</span>
            <b>{r.connected ? '< 1 s' : Math.round(S.simT - r.lastSeen) + ' s'}</b>
            <span>{r.connected ? `MQTT rmms/v1/${r.id}/state` : `Quá ${S.config.timeout} s → sự cố`}</span>
          </div>
        </div>
        {r.suspended && (
          <div className="note warn">
            {r.state === 'suspended' ? 'Robot đang tạm ngưng, không nhận việc mới. Administrator kích hoạt lại ở màn Robot.' : 'Robot sẽ tạm ngưng sau khi hoàn thành chuyến và về trạm.'}
          </div>
        )}
        <SlotsCard sim={sim} r={r} />
        {r.state === 'charging' && r.station && (
          <div className="note ok" style={{ margin: '12px 0' }}>
            {r.id} đang sạc tại <b>{locName(r.station)}</b> ({sim.chargingAt(r.station).length}/{sim.stPorts(sim.loc(r.station))} cổng)
            {r.station !== r.home ? `, không phải trạm nhà (${locName(r.home)}) vì trạm nhà đã đầy` : ''}.{' '}
            <a href="#" data-act="nav" data-r="sc18">
              Xem trạm sạc
            </a>
          </div>
        )}
        <Html html={sim.perfStrip(r)} />
        <div className="grid g2">
          <div className="card">
            <h2>Chuyến hiện tại</h2>
            {tr ? (
              <>
                <div className="muted" style={{ marginBottom: 6 }}>
                  <span className="mono">{tr.id}</span> · {tr.kind === 'WASTE' ? 'Gom rác' : tr.kind === 'CLEAN' ? 'Lau hành lang' : 'Giao hàng'} · bắt đầu {sim.hhmm(tr.start)}
                </div>
                <div className="seq">
                  {tr.stops.map((st, i) => (
                    <div key={i} className={`s ${st.done ? 'done' : i === tr.idx ? 'cur' : ''}`}>
                      <span className="n">{st.done ? '✓' : i + 1}</span>
                      <span>
                        {st.kind === 'pickup' ? 'Lấy hàng · ' : st.kind === 'return' ? 'Trả hàng · ' : ''}
                        <b>{locName(st.loc)}</b>
                        {st.taskIds.length > 0 && st.kind !== 'pickup' && <span className="mono muted"> {st.taskIds.join(', ')}</span>}
                      </span>
                      <span className="muted num">
                        {st.done ? sim.hhmm(st.doneT) : i === tr.idx ? (r.await ? 'chờ khoa lấy hàng ' + sim.mmss(r.stopLeft) : r.state === 'stopped' ? 'đang dừng' : 'đang tới') : ''}
                      </span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="empty">Không có chuyến. Robot {r.state === 'idle' ? 'đang chờ ở trạm' : '—'}.</div>
            )}
          </div>
          <div className="card">
            <h2>Bản đồ</h2>
            <div className="map-wrap">{map.data && <FloorMap map={map.data} robots={liveRobots} humans={humans} selectedId={r.id} />}</div>
          </div>
        </div>
        <div className="grid g2">
          <div className="card">
            <h2>Sự kiện gần đây</h2>
            {evs.length ? (
              <div className="list">
                {evs.map((e, i) => (
                  <div key={i} className="it" style={{ cursor: 'default' }}>
                    <span>
                      <span className="mono muted">{e.t}</span> {e.act}
                    </span>
                    <span className="muted" style={{ fontSize: 12.5, textAlign: 'right' }}>{e.obj}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="muted">Chưa có.</p>
            )}
          </div>
          {op ? (
            <div className="card">
              <h2>Thao tác (UC-18)</h2>
              <div className="actions">
                <button type="button" className="btn" data-act="rCharge" data-id={r.id} disabled={!r.connected || r.state === 'charging' || !!r.tripId || !!r.suspended}>
                  Gửi đi sạc
                </button>
                <button type="button" className="btn" data-act="rMaint" data-id={r.id} disabled={!!r.tripId || r.state === 'maintenance' || !!r.suspended}>
                  Gửi bảo trì
                </button>
                <button type="button" className="btn" data-act="rBack" data-id={r.id} disabled={r.state !== 'maintenance' || !r.connected || !!r.suspended}>
                  Đưa về hoạt động
                </button>
              </div>
              <p className="muted" style={{ fontSize: 12.5 }}>Robot đang có chuyến thì không gửi sạc/bảo trì trực tiếp — xử lý qua sự cố để không mất nhiệm vụ.</p>
              <h2 style={{ marginTop: 14 }}>Giả lập (chỉ có khi chạy mô phỏng)</h2>
              <div className="actions">
                {r.connected ? (
                  <button type="button" className="btn sim" data-act="simDisc" data-id={r.id}>
                    Ngắt kết nối robot
                  </button>
                ) : (
                  <button type="button" className="btn sim" data-act="simConn" data-id={r.id}>
                    Kết nối lại
                  </button>
                )}
                <button type="button" className="btn sim" data-act="simFault" data-id={r.id} disabled={!r.connected}>
                  Robot báo lỗi
                </button>
                <button type="button" className="btn sim" data-act="simLow" data-id={r.id} disabled={!r.connected}>
                  Pin còn 15%
                </button>
                <button type="button" className="btn sim" data-act="simObst" data-o="ok" data-id={r.id} disabled={!r.connected || !running}>
                  Vật cản (tự vượt được)
                </button>
                <button type="button" className="btn sim" data-act="simObst" data-o="fail" data-id={r.id} disabled={!r.connected || !running}>
                  Vật cản (bị chặn)
                </button>
              </div>
              <p className="muted" style={{ fontSize: 12.5 }}>Đường đông, đi sai hướng và các tổ hợp khác: dùng khung “Giả lập tình huống” ở màn Cảnh báo &amp; sự cố.</p>
            </div>
          ) : (
            <div className="card">
              <h2>Thao tác</h2>
              <p className="muted">Supervisor chỉ xem, không có quyền vận hành (BR-30).</p>
            </div>
          )}
        </div>
      </>
    )
  })
}

// Có backend thì dùng bản gọi API thật (RobotDetailLive.jsx)
export function RobotDetailPage() {
  return USE_MOCK ? <RobotDetailSim /> : <RobotDetailLive />
}

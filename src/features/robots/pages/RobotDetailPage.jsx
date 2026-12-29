import { useSelector } from 'react-redux'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, Play, Wrench, Zap } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { BatteryBar, Chip, RobotStateChips } from '../../../components/ui/Chips'
import { robotBattery } from '../../../utils/robot'
import { Loading } from '../../../components/ui/States'
import { Mini, RatingChip } from '../../../components/ui/Report'
import { pctS } from '../../../utils/format'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { SCREENS } from '../../../constants/navigation'
import { ROLES } from '../../../constants/roles'
import { USE_MOCK } from '../../../services/api/apiClient'
import { selectRole } from '../../auth/authSlice'
import { selectHumans, selectRobots } from '../../live/liveSlice'
import { FloorMap } from '../../live/components/FloorMap'
import { EmergencyStop } from '../components/EmergencyStop'

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function SlotsCard({ d, r }) {
  if (!d.typeSlots) return null
  const a = r.await
  return (
    <div className="card tbl-wrap">
      <div className="trip-h" style={{ marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>
          Ngăn chứa hàng{' '}
          <span className="muted" style={{ fontWeight: 400, fontSize: 12.5 }}>
            ({d.slotDim ? `${d.slotDim} · ` : ''}≤ {d.slotKg} kg/ngăn)
          </span>
        </h2>
        {a && <Chip tone="warn">Chờ lấy hàng · {mmss(a.secondsLeft)}</Chip>}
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
          {d.slotRows.map((s) =>
            !s.taskId ? (
              <tr key={s.slot}>
                <td className="num">{s.slot}</td>
                <td colSpan="5" className="muted">Trống</td>
              </tr>
            ) : (
              <tr key={s.slot}>
                <td className="num">{s.slot}</td>
                <td className="mono nw">{s.taskId}</td>
                <td>{s.item}</td>
                <td>{s.dest}</td>
                <td className="nw">{s.sensor}</td>
                <td>
                  {s.chips.map((c, i) => (
                    <span key={i}>
                      {i > 0 && ' '}
                      <Chip tone={c.tone} plain={c.plain} title={c.title || undefined}>
                        {c.text}
                      </Chip>
                    </span>
                  ))}
                </td>
              </tr>
            ),
          )}
        </tbody>
      </table>
    </div>
  )
}

function PerfStrip({ t, sup }) {
  const navigate = useNavigate()
  return (
    <div className="card">
      <div className="trip-h" style={{ marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>Hiệu suất hôm nay</h2>
        {sup && (
          <button type="button" className="btn sm" onClick={() => navigate(SCREENS.robotPerf.path)}>
            Bảng hiệu suất →
          </button>
        )}
      </div>
      <div className="rd-grid">
        <Mini l="Điểm" v={t.score == null ? '—' : t.score} sub={<RatingChip score={t.score} />} />
        <Mini l="Robot tự giao" v={t.done} sub={`${t.byHuman ? `${t.byHuman} người giao tay · ` : ''}${t.failed} thất bại`} />
        <Mini l="Đúng hạn" v={pctS(t.ontime)} sub={t.dlN ? `${t.dlN - t.lateN}/${t.dlN} đơn` : 'chưa có hạn'} />
        <Mini l="Sự cố" v={t.incidents} sub={t.incidentsOpen ? `${t.incidentsOpen} đang mở` : 'đã xử lý hết'} />
      </div>
    </div>
  )
}

export function RobotDetailPage() {
  const run = useCommand()
  const [params] = useSearchParams()
  const role = useSelector(selectRole)
  const liveRobots = useSelector(selectRobots)
  const humans = useSelector(selectHumans)
  const id = params.get('id') || liveRobots[0]?.id
  const res = useResource('robots.detail', { id }, { skip: !id })
  const d = res.data
  const r = (d && liveRobots.find((x) => x.id === d.robot.id)) || d?.robot
  const map = useResource('floors.map', { floor: r?.floor }, { skip: !r })
  const lowBat = useResource('config').data?.lowBat ?? 20
  const act = (name, extra) => run(name, { id: r.id, ...extra }).catch(() => {})

  if (!id && !liveRobots.length)
    return (
      <>
        <PageHeader screen="robotDetail" />
        <div className="empty">Chưa có robot nào trong đội.</div>
      </>
    )
  if (res.error)
    return (
      <>
        <PageHeader screen="robotDetail" />
        <div className="empty">{res.error.message || 'Robot không còn trong đội'}</div>
      </>
    )
  if (!d || !r) return <Loading />

  const op = role === ROLES.OPERATOR
  const tr = d.trip
  const running = ['moving', 'returning'].includes(r.displayState)
  const state = r.displayState
  const trip = !!r.tripId
  return (
    <>
      <PageHeader
        screen="robotDetail"
        actions={
          <>
            {op && <EmergencyStop robot={r} />}
            <Link className="btn" to={SCREENS.live.path}>
              <ArrowLeft size={15} />
              Bản đồ
            </Link>
          </>
        }
      >
        {`${d.typeName} · ${r.floor} · trạm ${r.homeName}`}
      </PageHeader>
      <div className="kpis">
        <div className="kpi">
          <span className="kpi-lbl">Robot</span>
          <b style={{ fontSize: 22 }}>{r.id}</b>
          <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 2 }}>
            <RobotStateChips robot={r} />
          </div>
        </div>
        <div className="kpi">
          <span className="kpi-lbl">Pin</span>
          <b>{robotBattery(r) === null ? '—' : `${Math.round(r.battery)}%`}</b>
          <BatteryBar value={robotBattery(r)} threshold={lowBat} />
        </div>
        <div className="kpi">
          <span className="kpi-lbl">Tốc độ</span>
          <b>{r.isConnected && running ? (+d.speed).toFixed(1) : '0.0'} m/s</b>
          <span className="sb">{d.typeName} · {r.floor}</span>
        </div>
        <div className="kpi">
          <span className="kpi-lbl">Ngăn đang có hàng</span>
          <b>{d.typeSlots ? `${d.loadedSlots} / ${r.slots}` : '—'}</b>
          <span className="sb">{d.typeSlots ? `${r.slots} ngăn × ≤ ${d.slotKg} kg` : r.type === 'WASTE_CART' ? 'thùng rác kín' : 'bình nước'}</span>
        </div>
        <div className="kpi">
          <span className="kpi-lbl">Tín hiệu gần nhất</span>
          <b>{r.isConnected ? '< 1 s' : (d.lastSeenSeconds ?? '—') + ' s'}</b>
          <span className="sb">{r.isConnected ? 'Kết nối ổn định' : `Mất quá ${d.timeout} s → sự cố`}</span>
        </div>
      </div>
      {r.operatorStopped && (
        <div className="note crit block" role="status">
          <b>{r.id}</b> đang dừng khẩn: đứng yên{trip ? ' và giữ nguyên chuyến' : ''}. {op ? 'Robot chỉ chạy lại khi bấm “Chạy tiếp”.' : 'Operator của tầng cho robot chạy tiếp khi đã an toàn.'}
        </div>
      )}
      {r.suspended && (
        <div className="note warn block">
          {state === 'suspended' ? 'Robot đang tạm ngưng (không nhận việc mới). Admin kích hoạt lại ở mục Robot.' : 'Robot sẽ tạm ngưng sau khi hoàn thành chuyến và về trạm.'}
        </div>
      )}
      <SlotsCard d={d} r={r} />
      {state === 'charging' && d.chargingAt && (
        <div className="note ok">
          <span>
            <b>{r.id}</b> đang sạc tại <b>{d.chargingAt.name}</b> ({d.chargingAt.used}/{d.chargingAt.ports} cổng)
            {d.chargingAt.code !== r.home ? ` · trạm thay thế (trạm nhà đầy)` : ''}.
          </span>
          <Link className="btn sm" to={SCREENS.charging.path}>Xem trạm sạc</Link>
        </div>
      )}
      {role !== ROLES.ADMIN && d.today && <PerfStrip t={d.today} sup={role === ROLES.SUPERVISOR} />}
      <div className="grid g2">
        <div className="card">
          <h2>Chuyến hiện tại</h2>
          {tr ? (
            <>
              <div className="muted" style={{ marginBottom: 8, fontSize: 13 }}>
                <span className="mono">{tr.id}</span> · {tr.kindName} · bắt đầu {tr.start || '—'}
              </div>
              <div className="seq">
                {tr.stops.map((st, i) => (
                  <div key={i} className={`s ${st.done ? 'done' : st.current ? 'cur' : ''}`}>
                    <span className="n">{st.done ? '✓' : i + 1}</span>
                    <span>
                      {st.kind === 'pickup' ? 'Lấy hàng · ' : st.kind === 'return' ? 'Trả hàng · ' : ''}
                      <b>{st.name}</b>
                      {st.taskIds.length > 0 && st.kind !== 'pickup' && <span className="mono muted"> {st.taskIds.join(', ')}</span>}
                    </span>
                    <span className="muted num" style={{ fontSize: 12 }}>
                      {st.done ? st.doneAt : st.current ? (r.await ? 'chờ lấy ' + mmss(r.await.secondsLeft) : state === 'stopped' ? 'đang dừng' : 'đang tới') : ''}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty">Không có chuyến đang chạy.</div>
          )}
        </div>
        <div className="card">
          <h2>Vị trí trên tầng {r.floor}</h2>
          <div className="map-wrap">{map.data && <FloorMap map={map.data} robots={liveRobots} humans={humans} selectedId={r.id} />}</div>
        </div>
      </div>
      <div className="grid g2">
        <div className="card">
          <h2>Sự kiện gần đây</h2>
          {d.events.length ? (
            <div className="list">
              {d.events.map((e, i) => (
                <div key={i} className="it" style={{ cursor: 'default' }}>
                  <span>
                    <span className="mono muted">{e.t}</span> {e.act}
                  </span>
                  <span className="muted" style={{ fontSize: 12.5, textAlign: 'right' }}>{e.obj}</span>
                </div>
              ))}
            </div>
          ) : (
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>Chưa có sự kiện.</p>
          )}
        </div>
        {op ? (
          <div className="card">
            <h2>Điều khiển nhanh</h2>
            <div className="actions">
              <button type="button" className="btn" onClick={() => act('robots.charge')} disabled={!r.isConnected || state === 'charging' || trip || r.suspended}>
                <Zap size={14} />
                Gửi đi sạc
              </button>
              <button type="button" className="btn" onClick={() => act('robots.maintenance')} disabled={trip || state === 'maintenance' || r.suspended}>
                <Wrench size={14} />
                Bảo trì
              </button>
              <button type="button" className="btn pri" onClick={() => act('robots.backToService')} disabled={state !== 'maintenance' || !r.isConnected || r.suspended}>
                <Play size={14} />
                Hoạt động lại
              </button>
            </div>
            {trip && <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>Robot đang có chuyến: chỉ dừng khẩn được. Ba nút trên dùng khi robot rảnh, hoặc xử lý ở màn Sự cố.</p>}
            {USE_MOCK && (
              <>
                <h2 style={{ marginTop: 16 }}>Giả lập nhanh (mô phỏng)</h2>
                <div className="actions">
                  {r.isConnected ? (
                    <button type="button" className="btn sim sm" onClick={() => act('robots.simulate', { action: 'disconnect' })}>
                      Ngắt kết nối
                    </button>
                  ) : (
                    <button type="button" className="btn sim sm" onClick={() => act('robots.simulate', { action: 'connect' })}>
                      Kết nối lại
                    </button>
                  )}
                  <button type="button" className="btn sim sm" onClick={() => act('robots.simulate', { action: 'fault' })} disabled={!r.isConnected}>
                    Báo lỗi
                  </button>
                  <button type="button" className="btn sim sm" onClick={() => act('robots.simulate', { action: 'low' })} disabled={!r.isConnected}>
                    Pin 15%
                  </button>
                  <button type="button" className="btn sim sm" onClick={() => act('robots.simulate', { action: 'obstacleOk' })} disabled={!r.isConnected || !running}>
                    Vật cản (vượt)
                  </button>
                  <button type="button" className="btn sim sm" onClick={() => act('robots.simulate', { action: 'obstacleFail' })} disabled={!r.isConnected || !running}>
                    Vật cản (chặn)
                  </button>
                </div>
              </>
            )}
          </div>
        ) : (
          <div className="card">
            <h2>Điều khiển</h2>
            <p className="muted" style={{ margin: 0, fontSize: 13 }}>Chế độ chỉ xem (không có quyền điều khiển robot).</p>
          </div>
        )}
      </div>
    </>
  )
}

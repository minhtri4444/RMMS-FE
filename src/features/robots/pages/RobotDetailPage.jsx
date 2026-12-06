import { useSelector } from 'react-redux'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { BatteryBar, Chip, RobotStateChips } from '../../../components/ui/Chips'
import { Loading } from '../../../components/ui/States'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { SCREENS } from '../../../constants/navigation'
import { ROLES } from '../../../constants/roles'
import { USE_MOCK } from '../../../services/api/apiClient'
import { selectRole } from '../../auth/authSlice'
import { selectHumans, selectRobots } from '../../live/liveSlice'
import { FloorMap } from '../../live/components/FloorMap'

const mmss = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`
const pctS = (v) => (v == null ? '—' : Math.round(v * 100) + '%')
// rating() của engine
const rating = (sc) => (sc == null ? ['Chưa có dữ liệu', '', '—'] : sc >= 90 ? ['Tốt', 'ok', '✓'] : sc >= 75 ? ['Ổn định', 'acc', '●'] : sc >= 60 ? ['Cần theo dõi', 'warn', '▲'] : ['Kém', 'crit', '✕'])

function RatingChip({ score }) {
  const [t, k, ic] = rating(score)
  return (
    <span className={`chip plain ${k}`}>
      {ic} {t}
    </span>
  )
}

// mini() của engine: ô số nhỏ trong dải hiệu suất
const Mini = ({ l, v, sub }) => (
  <div className="mini">
    <span>{l}</span>
    <b>{v}</b>
    {sub ? <span className="sb">{sub}</span> : null}
  </div>
)

// Bảng ngăn chứa hàng: mỗi ngăn một đơn, trạng thái theo cảm biến
function SlotsCard({ d, r }) {
  if (!d.typeSlots) return null
  const a = r.await
  return (
    <div className="card tbl-wrap">
      <div className="trip-h" style={{ marginBottom: 8 }}>
        <h2 style={{ margin: 0 }}>Ngăn chứa hàng</h2>
        {a && <Chip tone="warn">Chờ khoa lấy hàng · còn {mmss(a.secondsLeft)}</Chip>}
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
      <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>
        Mỗi ngăn {d.slotDim || ''}, tối đa {d.slotKg} kg, chứa một mặt hàng của một khoa. Cảm biến ngăn chỉ báo ngăn còn hàng hay đã trống. Khoa phải lấy hết hàng, cảm biến báo
        ngăn trống thì robot gửi <span className="mono">COMPARTMENT_EMPTY</span> và đơn mới được ghi Hoàn thành. Có người bấm nút “Đã lấy hàng” thì robot đi ngay; quên bấm thì
        robot tự đi sau 15 giây (A2). Hết thời gian chờ mà ngăn còn hàng thì báo Operator (A1).
      </p>
    </div>
  )
}

// perfStrip() của engine: Administrator không thấy
function PerfStrip({ t, sup }) {
  const navigate = useNavigate()
  return (
    <div className="card">
      <div className="trip-h" style={{ marginBottom: 10 }}>
        <h2 style={{ margin: 0 }}>Hiệu suất hôm nay</h2>
        {sup && (
          <button type="button" className="btn sm" onClick={() => navigate(SCREENS.robotPerf.path)}>
            Xem bảng hiệu suất
          </button>
        )}
      </div>
      <div className="rd-grid">
        <Mini l={t.score == null ? '—' : t.score} v="Điểm" sub={<RatingChip score={t.score} />} />
        <Mini l={`${t.done}`} v="Nhiệm vụ xong" sub={t.failed ? `${t.failed} thất bại` : 'không thất bại'} />
        <Mini l={pctS(t.ontime)} v="Giao đúng hạn" sub={t.dlN ? `${t.dlN - t.lateN}/${t.dlN} đơn có hạn` : 'chưa có đơn có hạn'} />
        <Mini l={t.incidents} v="Sự cố" sub={t.incidentsOpen ? `${t.incidentsOpen} đang mở` : ''} />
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
          <Link className="btn" to={SCREENS.live.path}>
            ← Bản đồ
          </Link>
        }
      >
        {`${d.typeName} · ${r.floor} · trạm ${r.homeName}`}
      </PageHeader>
      <div className="kpis">
        <div className="kpi">
          <span>Robot</span>
          <b style={{ fontSize: 22 }}>{r.id}</b>
          <RobotStateChips robot={r} />
        </div>
        <div className="kpi">
          <span>Pin</span>
          <b>{Math.round(r.battery)}%</b>
          <BatteryBar value={r.battery} threshold={lowBat} />
        </div>
        <div className="kpi">
          <span>Tốc độ</span>
          <b>{r.isConnected && running ? (+d.speed).toFixed(1) : '0.0'} m/s</b>
          <span>Ngăn: {r.slots || '—'}</span>
        </div>
        <div className="kpi">
          <span>Ngăn đang có hàng (cảm biến)</span>
          <b>{d.typeSlots ? `${d.loadedSlots} / ${r.slots}` : '—'}</b>
          <span className="sb">{d.typeSlots ? `${r.slots} ngăn × tối đa ${d.slotKg} kg` : r.type === 'WASTE_CART' ? 'thùng rác kín' : 'bình nước'}</span>
        </div>
        <div className="kpi">
          <span>Trạng thái gửi lần cuối</span>
          <b>{r.isConnected ? '< 1 s' : (d.lastSeenSeconds ?? '—') + ' s'}</b>
          <span>{r.isConnected ? `MQTT rmms/v1/${r.id}/state` : `Quá ${d.timeout} s → sự cố`}</span>
        </div>
      </div>
      {r.suspended && (
        <div className="note warn">
          {state === 'suspended' ? 'Robot đang tạm ngưng, không nhận việc mới. Administrator kích hoạt lại ở màn Robot.' : 'Robot sẽ tạm ngưng sau khi hoàn thành chuyến và về trạm.'}
        </div>
      )}
      <SlotsCard d={d} r={r} />
      {state === 'charging' && d.chargingAt && (
        <div className="note ok" style={{ margin: '12px 0' }}>
          {r.id} đang sạc tại <b>{d.chargingAt.name}</b> ({d.chargingAt.used}/{d.chargingAt.ports} cổng)
          {d.chargingAt.code !== r.home ? `, không phải trạm nhà (${r.homeName}) vì trạm nhà đã đầy` : ''}. <Link to={SCREENS.charging.path}>Xem trạm sạc</Link>
        </div>
      )}
      {role !== ROLES.ADMIN && d.today && <PerfStrip t={d.today} sup={role === ROLES.SUPERVISOR} />}
      <div className="grid g2">
        <div className="card">
          <h2>Chuyến hiện tại</h2>
          {tr ? (
            <>
              <div className="muted" style={{ marginBottom: 6 }}>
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
                    <span className="muted num">
                      {st.done ? st.doneAt : st.current ? (r.await ? 'chờ khoa lấy hàng ' + mmss(r.await.secondsLeft) : state === 'stopped' ? 'đang dừng' : 'đang tới') : ''}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="empty">Không có chuyến. Robot {state === 'idle' ? 'đang chờ ở trạm' : '—'}.</div>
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
            <p className="muted">Chưa có.</p>
          )}
        </div>
        {op ? (
          <div className="card">
            <h2>Thao tác (UC-18)</h2>
            <div className="actions">
              <button type="button" className="btn" onClick={() => act('robots.charge')} disabled={!r.isConnected || state === 'charging' || trip || r.suspended}>
                Gửi đi sạc
              </button>
              <button type="button" className="btn" onClick={() => act('robots.maintenance')} disabled={trip || state === 'maintenance' || r.suspended}>
                Gửi bảo trì
              </button>
              <button type="button" className="btn" onClick={() => act('robots.backToService')} disabled={state !== 'maintenance' || !r.isConnected || r.suspended}>
                Đưa về hoạt động
              </button>
            </div>
            <p className="muted" style={{ fontSize: 12.5 }}>Robot đang có chuyến thì không gửi sạc/bảo trì trực tiếp — xử lý qua sự cố để không mất nhiệm vụ.</p>
            {USE_MOCK && (
              <>
                <h2 style={{ marginTop: 14 }}>Giả lập (chỉ có khi chạy mô phỏng)</h2>
                <div className="actions">
                  {r.isConnected ? (
                    <button type="button" className="btn sim" onClick={() => act('robots.simulate', { action: 'disconnect' })}>
                      Ngắt kết nối robot
                    </button>
                  ) : (
                    <button type="button" className="btn sim" onClick={() => act('robots.simulate', { action: 'connect' })}>
                      Kết nối lại
                    </button>
                  )}
                  <button type="button" className="btn sim" onClick={() => act('robots.simulate', { action: 'fault' })} disabled={!r.isConnected}>
                    Robot báo lỗi
                  </button>
                  <button type="button" className="btn sim" onClick={() => act('robots.simulate', { action: 'low' })} disabled={!r.isConnected}>
                    Pin còn 15%
                  </button>
                  <button type="button" className="btn sim" onClick={() => act('robots.simulate', { action: 'obstacleOk' })} disabled={!r.isConnected || !running}>
                    Vật cản (tự vượt được)
                  </button>
                  <button type="button" className="btn sim" onClick={() => act('robots.simulate', { action: 'obstacleFail' })} disabled={!r.isConnected || !running}>
                    Vật cản (bị chặn)
                  </button>
                </div>
                <p className="muted" style={{ fontSize: 12.5 }}>Đường đông, đi sai hướng và các tổ hợp khác: dùng khung “Giả lập tình huống” ở màn Cảnh báo &amp; sự cố.</p>
              </>
            )}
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
}

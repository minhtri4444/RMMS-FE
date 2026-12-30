import { useCallback, useState } from 'react'
import { useSelector } from 'react-redux'
import { Activity, AlertTriangle, Cpu, PauseCircle, PlusCircle } from 'lucide-react'
import { PageHeader } from '../../../components/ui/PageHeader'
import { BatteryBar, RobotStateChips, RobotTag } from '../../../components/ui/Chips'
import { fleetState, robotBattery } from '../../../utils/robot'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { selectRobots } from '../../live/liveSlice'
import { BlockedConfirm, RobotModal, RtypeModal } from '../components/AdminModals'

// Không xoá hẳn robot: mã và lịch sử giữ nguyên, lúc nào cũng dùng lại được.
function RetireRobot({ robot, onClose }) {
  const run = useCommand()
  const detail = useResource('robots.detail', { id: robot.id }).data
  const today = detail?.today
  return (
    <BlockedConfirm title={`Ngừng dùng ${robot.id}?`} blockers={detail?.blockers} confirmLabel="Ngừng dùng" onClose={onClose} onConfirm={() => run('robots.remove', { id: robot.id }, { silent: true }).then(onClose)}>
      <p style={{ margin: 0 }}>
        {robot.typeName} · {robot.floor}. Hôm nay đã tự giao {today ? today.done : '…'} nhiệm vụ.
      </p>
      <p className="muted" style={{ margin: 0, fontSize: 13 }}>
        Robot rời khỏi đội và bản đồ, không nhận việc nữa. Lịch sử giữ nguyên, cần lại thì bấm “Dùng lại” ở cuối trang. Chỉ nghỉ một lúc thì chọn “Tạm ngưng”.
      </p>
    </BlockedConfirm>
  )
}

export function RobotsPage() {
  const run = useCommand()
  const robots = useSelector(selectRobots)
  const admin = useResource('robots.admin').data
  const types = useResource('robotTypes').data?.items || []
  const floors = useResource('floors').data?.items || []
  const locations = useResource('locations.admin').data?.items || []
  const lowBat = useResource('config').data?.lowBat ?? 20
  const [modal, setModal] = useState(null)
  const retired = admin?.retired || []
  const fs = fleetState(robots)
  const susp = robots.filter((r) => r.suspended).length
  const attn = fs.maint + fs.fault
  const color = (type) => (types.find((t) => t.code === type) || {}).color
  const typeName = (type) => (types.find((t) => t.code === type) || {}).name || type
  const locName = (code) => (locations.find((l) => l.code === code) || {}).name || code
  const close = useCallback(() => setModal(null), [])
  const act = (name, id) => run(name, { id }).catch(() => {})

  return (
    <>
      <PageHeader
        screen="robots"
        actions={
          <button type="button" className="btn pri" onClick={() => setModal({ k: 'robot' })}>
            <PlusCircle size={15} />
            Đăng ký robot
          </button>
        }
      >
        Quản lý đội robot và cấu hình từng loại robot: đăng ký mới, sửa thông tin, tạm ngưng hoặc ngừng dùng.
      </PageHeader>
      <div className="kpis">
        <Kpi icon={Cpu} label="Tổng robot" value={robots.length} sub={`${floors.length} tầng · ${types.length} loại`} />
        <Kpi icon={Activity} label="Đang làm việc" value={fs.work} sub={`${fs.idle} sẵn sàng · ${fs.charge} sạc${fs.wait ? ` · ${fs.wait} chờ kết nối` : ''}`} />
        <Kpi icon={PauseCircle} label="Tạm ngưng" value={susp} sub={susp ? 'không nhận việc mới' : 'đang hoạt động hết'} />
        <Kpi icon={AlertTriangle} label="Cần chú ý" value={attn} sub={attn ? `${fs.fault} lỗi · ${fs.maint} bảo trì` : 'ổn định'} color={fs.fault ? 'var(--crit)' : undefined} />
      </div>
      <div className="card tbl-wrap">
        <table>
          <thead>
            <tr>
              <th>Robot</th>
              <th>Tầng · trạm sạc</th>
              <th>Pin</th>
              <th>Trạng thái</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {robots.map((r) => (
              <tr key={r.id}>
                <td>
                  <b className="nw">{r.id}</b>
                  <div>
                    <RobotTag color={r.color} label={r.typeName || r.type} />
                  </div>
                  {r.note && <div className="muted" style={{ fontSize: 12 }}>{r.note}</div>}
                </td>
                <td>
                  {r.floor}
                  <div className="muted" style={{ fontSize: 12 }}>
                    {r.homeName}
                    {r.displayState === 'charging' && r.station ? ` · sạc tại ${locName(r.station)}` : ''}
                  </div>
                </td>
                <td style={{ width: 112 }}>
                  <BatteryBar value={robotBattery(r)} threshold={lowBat} showPct />
                </td>
                <td>
                  <RobotStateChips robot={r} />
                  {r.displayState === 'waiting' && (
                    <div className="muted" style={{ fontSize: 12, maxWidth: 260 }}>
                      Chưa nhận được tín hiệu. Robot đã bật chưa, mã {r.id} có trùng tên cài trong robot không?
                    </div>
                  )}
                </td>
                <td>
                  <div className="t-act">
                    <button type="button" className="btn sm" onClick={() => setModal({ k: 'robotEdit', robot: r })}>
                      Sửa
                    </button>
                    {r.suspended ? (
                      <button type="button" className="btn sm pri" onClick={() => act('robots.resume', r.id)}>
                        Kích hoạt lại
                      </button>
                    ) : (
                      <button type="button" className="btn sm" onClick={() => act('robots.suspend', r.id)}>
                        Tạm ngưng
                      </button>
                    )}
                    <button type="button" className="btn sm danger" onClick={() => setModal({ k: 'retire', robot: r })}>
                      Ngừng dùng
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!robots.length && (
              <tr>
                <td colSpan="5" className="muted">Chưa có robot nào.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {retired.length > 0 && (
        <details className="card tbl-wrap" open>
          <summary>
            <b>Robot đã ngừng dùng ({retired.length})</b>
          </summary>
          <table style={{ marginTop: 10 }}>
            <thead>
              <tr>
                <th>Robot</th>
                <th>Loại</th>
                <th>Tầng</th>
                <th>Ngừng lúc</th>
                <th>Bởi</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {retired.map((x) => (
                <tr key={x.id}>
                  <td><b>{x.id}</b></td>
                  <td><RobotTag color={color(x.type)} label={typeName(x.type)} /></td>
                  <td>{x.floor}</td>
                  <td className="num">{x.retiredAt}</td>
                  <td>{x.by}</td>
                  <td>
                    <div className="t-act">
                      <button type="button" className="btn sm pri" onClick={() => act('robots.restore', x.id)}>
                        Dùng lại
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      )}
      <div className="card tbl-wrap">
        <h2>Loại robot</h2>
        <table>
          <thead>
            <tr>
              <th>Loại</th>
              <th>Tên</th>
              <th>Số ngăn</th>
              <th>Tải / ngăn</th>
              <th>Tải trọng</th>
              <th>Tốc độ</th>
              <th>Trạm nhà</th>
              <th>Số xe</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {types.map((v) => (
              <tr key={v.code}>
                <td><RobotTag color={v.color} label={v.code} /></td>
                <td>
                  <b>{v.name}</b>
                  <div className="muted" style={{ fontSize: 12 }}>{v.description || ''}</div>
                </td>
                <td className="num">
                  {v.slots || '—'}
                  {v.slots ? <div className="muted" style={{ fontSize: 12 }}>{v.slotSize || ''}</div> : null}
                </td>
                <td className="num">{v.slots ? v.slotKg + ' kg' : '—'}</td>
                <td className="num">{v.payload} {v.payloadUnit || 'kg'}</td>
                <td className="num">{v.speed} m/s</td>
                <td>{v.homeLabel}</td>
                <td className="num"><b>{robots.filter((r) => r.type === v.code).length}</b></td>
                <td>
                  <div className="t-act">
                    <button type="button" className="btn sm" onClick={() => setModal({ k: 'rtype', type: v })}>
                      Sửa
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {(modal?.k === 'robot' || modal?.k === 'robotEdit') && (
        <RobotModal
          robot={modal.robot}
          robots={robots}
          fresh={!modal.robot || (admin?.fresh || []).includes(modal.robot.id)}
          taken={new Set([...robots.map((r) => r.id), ...retired.map((x) => x.id)])}
          floors={floors}
          types={types}
          locations={locations}
          onClose={close}
        />
      )}
      {modal?.k === 'rtype' && <RtypeModal type={{ ...modal.type, robotCount: robots.filter((r) => r.type === modal.type.code).length }} onClose={close} />}
      {modal?.k === 'retire' && <RetireRobot robot={modal.robot} onClose={close} />}
    </>
  )
}

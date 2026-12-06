import { useCallback, useState } from 'react'
import { useSelector } from 'react-redux'
import { Link } from 'react-router-dom'
import { PageHeader } from '../../../components/ui/PageHeader'
import { BatteryBar, RobotStateChips, RobotTag } from '../../../components/ui/Chips'
import { Kpi } from '../../../components/ui/Kpi'
import { useResource } from '../../../hooks/useResource'
import { useCommand } from '../../../hooks/useCommand'
import { SCREENS } from '../../../constants/navigation'
import { selectRobots } from '../../live/liveSlice'
import { BlockedConfirm, RobotModal, RtypeModal } from '../components/AdminModals'

// fleetState() của engine
function fleetState(robots) {
  const c = { work: 0, charge: 0, idle: 0, maint: 0, fault: 0 }
  robots.forEach((r) => {
    const s = r.displayState
    if (s === 'moving' || s === 'stopped' || s === 'returning') c.work++
    else if (s === 'charging') c.charge++
    else if (s === 'idle' || s === 'waiting') c.idle++
    else if (s === 'maintenance') c.maint++
    else if (s === 'fault' || s === 'offline') c.fault++
  })
  return c
}

function DeleteRobot({ robot, onClose }) {
  const run = useCommand()
  const detail = useResource('robots.detail', { id: robot.id }).data
  const today = detail?.today
  return (
    <BlockedConfirm title={`Xoá robot ${robot.id}?`} blockers={detail?.blockers} confirmLabel="Xoá robot" onClose={onClose} onConfirm={() => run('robots.remove', { id: robot.id }, { silent: true }).then(onClose)}>
      <p style={{ margin: 0 }}>
        {robot.typeName} · {robot.floor}. Hôm nay robot đã làm {today ? today.done : '…'} nhiệm vụ.
      </p>
      <p className="muted" style={{ margin: 0 }}>
        Robot bị gỡ khỏi đội và khỏi bản đồ. Lịch sử nhiệm vụ, chuyến và sự cố vẫn được giữ trong hàng đợi, báo cáo và nhật ký. Chỉ cần nghỉ tạm thì chọn “Tạm ngưng”, sau này kích
        hoạt lại được.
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
  const locName = (code) => (locations.find((l) => l.code === code) || {}).name || code
  const close = useCallback(() => setModal(null), [])
  const act = (name, id) => run(name, { id }).catch(() => {})

  return (
    <>
      <PageHeader
        screen="robots"
        actions={
          <button type="button" className="btn pri" onClick={() => setModal({ k: 'robot' })}>
            Đăng ký robot
          </button>
        }
      >
        Danh sách robot và các thao tác quản lý: sửa thông tin, tạm ngưng, kích hoạt lại, xoá. Robot mới gửi trạng thái đầu tiên thì chuyển sang Sẵn sàng.
      </PageHeader>
      <div className="kpis">
        <Kpi label="Tổng robot" value={robots.length} sub={`${floors.length} tầng · ${types.length} loại`} />
        <Kpi label="Đang làm việc" value={fs.work} sub={`${fs.idle} sẵn sàng · ${fs.charge} đang sạc`} />
        <Kpi label="Tạm ngưng" value={susp} sub={susp ? 'không nhận việc mới' : 'tất cả đang hoạt động'} />
        <Kpi label="Cần chú ý" value={attn} sub={attn ? `${fs.fault} lỗi/mất kết nối · ${fs.maint} bảo trì` : 'không có'} color={fs.fault ? 'var(--crit)' : undefined} />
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
                    <RobotTag color={r.color} label={r.type} />
                  </div>
                  {r.note && <div className="muted" style={{ fontSize: 12 }}>{r.note}</div>}
                </td>
                <td>
                  {r.floor}
                  <div className="muted" style={{ fontSize: 12 }}>
                    {r.homeName}
                    {r.displayState === 'charging' && r.station ? ` · đang sạc tại ${locName(r.station)}` : ''}
                  </div>
                </td>
                <td style={{ width: 100 }}>
                  <BatteryBar value={r.battery} threshold={lowBat} />
                  <div className="muted num" style={{ fontSize: 12 }}>{Math.round(r.battery)}%</div>
                </td>
                <td>
                  <RobotStateChips robot={r} />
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
                    <button type="button" className="btn sm danger" onClick={() => setModal({ k: 'delete', robot: r })}>
                      Xoá
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {!robots.length && (
              <tr>
                <td colSpan="5" className="muted">Chưa có robot. Bấm “Đăng ký robot”.</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      {retired.length > 0 && (
        <div className="card tbl-wrap">
          <h2>Robot đã xoá ({retired.length})</h2>
          <table>
            <thead>
              <tr>
                <th>Robot</th>
                <th>Loại</th>
                <th>Tầng</th>
                <th>Xoá lúc</th>
                <th>Bởi</th>
              </tr>
            </thead>
            <tbody>
              {retired.map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{x.id}</b>
                  </td>
                  <td>
                    <RobotTag color={color(x.type)} label={x.type} />
                  </td>
                  <td>{x.floor}</td>
                  <td className="num">{x.retiredAt}</td>
                  <td>{x.by}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="muted" style={{ fontSize: 12.5, margin: '8px 0 0' }}>Lịch sử nhiệm vụ và sự cố của robot đã xoá vẫn được giữ trong hàng đợi và nhật ký.</p>
        </div>
      )}
      <div className="card tbl-wrap">
        <h2>Loại robot</h2>
        <table>
          <thead>
            <tr>
              <th>Loại</th>
              <th>Tên</th>
              <th>Số ngăn</th>
              <th>Tải mỗi ngăn</th>
              <th>Tải trọng</th>
              <th>Tốc độ</th>
              <th>Nhà / trạm sạc</th>
              <th>Robot đang dùng</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {types.map((v) => (
              <tr key={v.code}>
                <td>
                  <RobotTag color={v.color} label={v.code} />
                </td>
                <td>
                  <b>{v.name}</b>
                  <div className="muted" style={{ fontSize: 12 }}>{v.description || ''}</div>
                </td>
                <td className="num">
                  {v.slots || '—'}
                  {v.slots ? <div className="muted" style={{ fontSize: 12 }}>{v.slotSize || ''}</div> : null}
                </td>
                <td className="num">{v.slots ? v.slotKg + ' kg' : '—'}</td>
                <td className="num">
                  {v.payload} {v.payloadUnit || 'kg'}
                </td>
                <td className="num">{v.speed} m/s</td>
                <td>{v.homeLabel}</td>
                <td className="num">{robots.filter((r) => r.type === v.code).length}</td>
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
      <div className="note">
        Giả định về ngăn, tải trọng và thời gian chờ của từng loại robot ở màn <Link to={SCREENS.config.path}>Loại nhiệm vụ &amp; luật</Link>.
      </div>
      <div className="note">
        <b>Tạm ngưng</b>: robot không nhận việc mới và không nằm trong kế hoạch điều phối; robot đang chạy sẽ ngưng sau khi về trạm. <b>Xoá</b>: chỉ khi robot không có chuyến và
        không còn sự cố mở. Robot khác loại không thay nhau (BR-13). Mỗi robot gắn cố định một tầng (BR-29).
      </div>
      {(modal?.k === 'robot' || modal?.k === 'robotEdit') && (
        <RobotModal
          robot={modal.robot}
          fresh={!modal.robot || (admin?.fresh || []).includes(modal.robot.id)}
          taken={new Set([...robots.map((r) => r.id), ...retired.map((x) => x.id)])}
          floors={floors}
          types={types}
          locations={locations}
          onClose={close}
        />
      )}
      {modal?.k === 'rtype' && <RtypeModal type={{ ...modal.type, robotCount: robots.filter((r) => r.type === modal.type.code).length }} onClose={close} />}
      {modal?.k === 'delete' && <DeleteRobot robot={modal.robot} onClose={close} />}
    </>
  )
}

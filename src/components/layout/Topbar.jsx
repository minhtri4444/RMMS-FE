import { useDispatch, useSelector } from 'react-redux'
import { authActions, selectUser } from '../../features/auth/authSlice'
import { selectClock } from '../../features/live/liveSlice'
import { ROLES, ROLE_LABEL } from '../../constants/roles'
import { USE_MOCK } from '../../services/api/apiClient'
import { useResource } from '../../hooks/useResource'
import { useCommand } from '../../hooks/useCommand'
import { Chip } from '../ui/Chips'

const SPEEDS = [1, 5, 10, 30, 60]

// Chỉ hiện khi chạy mock: cho đồng hồ mô phỏng chạy/dừng, đổi tốc độ, thử tình huống
function MockControls({ canOperate }) {
  const run = useCommand()
  const dev = useResource('dev.state').data
  if (!dev) return null
  const set = (patch) => run('dev.set', patch)
  return (
    <>
      <span className="mock-tag" title="Đang chạy bằng dữ liệu mô phỏng trong trình duyệt, chưa nối backend">MOCK</span>
      <button type="button" className="btn sm" onClick={() => set({ frozen: !dev.frozen })}>
        {dev.frozen ? 'Chạy tiếp' : 'Tạm dừng'}
      </button>
      <label className="muted" style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }}>
        Tốc độ
        <select className="btn sm" value={dev.speed} onChange={(e) => set({ speed: +e.target.value })}>
          {SPEEDS.map((s) => (
            <option key={s} value={s}>
              ×{s}
            </option>
          ))}
        </select>
      </label>
      {canOperate && (
        <>
          <label className="muted" style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }} title="Lập kế hoạch sẽ dùng thuật toán dự phòng">
            <input type="checkbox" checked={dev.aiDown} onChange={(e) => set({ aiDown: e.target.checked })} />
            AI không phản hồi
          </label>
          <label className="muted" style={{ fontSize: 13, display: 'flex', gap: 6, alignItems: 'center' }} title="Thỉnh thoảng có khoa không ra lấy hàng">
            <input type="checkbox" checked={dev.simulateNoShow} onChange={(e) => set({ simulateNoShow: e.target.checked })} />
            Có khoa không lấy hàng
          </label>
        </>
      )}
      {dev.frozen && <Chip tone="warn" plain>Đồng hồ mô phỏng đang dừng</Chip>}
    </>
  )
}

export function Topbar({ onChangePassword }) {
  const dispatch = useDispatch()
  const user = useSelector(selectUser)
  const clock = useSelector(selectClock)

  return (
    <div className="topbar">
      <span className="clock">{clock.time || '--:--:--'}</span>
      {USE_MOCK && <MockControls canOperate={user.role === ROLES.OPERATOR} />}
      <span className="sp" />
      <span className="acct">
        <span className="muted" style={{ fontSize: 13 }}>
          {user.fullName} · {ROLE_LABEL[user.role]}
          {user.floorName ? ` · ${user.floorName}` : ''}
        </span>
        <button type="button" className="btn sm" onClick={onChangePassword}>
          Đổi mật khẩu
        </button>
        <button type="button" className="btn sm" onClick={() => dispatch(authActions.logoutRequested())}>
          Đăng xuất
        </button>
      </span>
    </div>
  )
}

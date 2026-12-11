import { useEffect, useState } from 'react'
import { useDispatch, useSelector } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import { FastForward, FlaskConical, KeyRound, LogOut, Moon, Pause, Play, Sun } from 'lucide-react'
import { authActions, selectUser } from '../../features/auth/authSlice'
import { selectClock } from '../../features/live/liveSlice'
import { ROLE_LABEL, ROLES } from '../../constants/roles'
import { USE_MOCK } from '../../services/api/apiClient'
import { useResource } from '../../hooks/useResource'
import { useCommand } from '../../hooks/useCommand'
import { Chip } from '../ui/Chips'
import { Drawer } from '../ui/Drawer'
import { Modal, ModalFooter } from '../ui/Modal'
import { SCREENS } from '../../constants/navigation'
import { ScenarioPanel } from '../../features/incidents/components/ScenarioPanel'

const SPEEDS = [1, 5, 10, 30]

function initialTheme() {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem('rmms-theme') : null
  if (saved === 'light' || saved === 'dark') return saved
  return typeof matchMedia !== 'undefined' && matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

function ThemeToggle() {
  const [theme, setTheme] = useState(initialTheme)
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme)
    try {
      localStorage.setItem('rmms-theme', theme)
    } catch {
      // bỏ qua khi storage bị khoá
    }
  }, [theme])
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      className="btn sm icon-only ghost"
      onClick={() => setTheme(dark ? 'light' : 'dark')}
      title={dark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
      aria-label={dark ? 'Giao diện sáng' : 'Giao diện tối'}
    >
      {dark ? <Sun size={16} /> : <Moon size={16} />}
    </button>
  )
}

// Chỉ hiện khi chạy mock: cho đồng hồ mô phỏng chạy/dừng, đổi tốc độ, thử tình huống
function MockControls({ canOperate }) {
  const run = useCommand()
  const dev = useResource('dev.state').data
  if (!dev) return null
  const set = (patch) => run('dev.set', patch)
  return (
    <>
      <span className="mock-tag" title="Dữ liệu mô phỏng trong trình duyệt">MOCK</span>
      <button type="button" className="btn sm" onClick={() => set({ frozen: !dev.frozen })}>
        {dev.frozen ? <Play size={13} /> : <Pause size={13} />}
        {dev.frozen ? 'Chạy tiếp' : 'Tạm dừng'}
      </button>
      <div className="speed-group" role="group" aria-label="Tốc độ mô phỏng" title="Tăng tốc thời gian mô phỏng">
        <span className="speed-ic" aria-hidden="true">
          <FastForward size={13} />
        </span>
        {SPEEDS.map((s) => (
          <button
            key={s}
            type="button"
            className={dev.speed === s ? 'on' : ''}
            onClick={() => set({ speed: s })}
            aria-pressed={dev.speed === s}
            title={`Tốc độ ×${s}`}
          >
            ×{s}
          </button>
        ))}
      </div>
      {canOperate && (
        <>
          <label className="muted" style={{ fontSize: 12.5, display: 'flex', gap: 5, alignItems: 'center' }} title="Lập kế hoạch sẽ dùng thuật toán dự phòng">
            <input type="checkbox" checked={dev.aiDown} onChange={(e) => set({ aiDown: e.target.checked })} />
            AI lỗi
          </label>
          <label className="muted" style={{ fontSize: 12.5, display: 'flex', gap: 5, alignItems: 'center' }} title="Thỉnh thoảng có khoa không ra lấy hàng">
            <input type="checkbox" checked={dev.simulateNoShow} onChange={(e) => set({ simulateNoShow: e.target.checked })} />
            Khoa không lấy hàng
          </label>
        </>
      )}
      {dev.frozen && <Chip tone="warn" plain>Đã tạm dừng</Chip>}
    </>
  )
}

// Giả lập tình huống: chỉ để demo (hệ thống thật không tự tạo sự cố). Có khi chạy mock hoặc backend Development.
function DemoScenarios() {
  const [open, setOpen] = useState(false)
  const navigate = useNavigate()
  return (
    <>
      <button type="button" className="btn sm demo-btn" onClick={() => setOpen(true)} title="Tạo sự cố giả để demo">
        <FlaskConical size={14} />
        Giả lập tình huống
      </button>
      {open && (
        <Drawer title="Giả lập tình huống (demo)" wide onClose={() => setOpen(false)}>
          <p className="muted" style={{ margin: 0, fontSize: 13 }}>
            Tạo sự cố giả để kiểm thử luồng xử lý. Khi vận hành thật, sự cố do robot tự báo.
          </p>
          <ScenarioPanel
            onCreated={(id) => {
              setOpen(false)
              navigate(`${SCREENS.incidents.path}?id=${encodeURIComponent(id)}`)
            }}
          />
        </Drawer>
      )}
    </>
  )
}

export function Topbar({ onChangePassword }) {
  const dispatch = useDispatch()
  const user = useSelector(selectUser)
  const clock = useSelector(selectClock)
  const [confirmLogout, setConfirmLogout] = useState(false)
  const canDemo = user.role === ROLES.OPERATOR && (USE_MOCK || import.meta.env.DEV)

  const doLogout = () => {
    setConfirmLogout(false)
    dispatch(authActions.logoutRequested())
  }

  return (
    <div className="topbar">
      <span className="clock" title="Đồng hồ hệ thống">
        <span className="live-dot" aria-hidden="true" />
        {clock.time || '--:--:--'}
      </span>
      {USE_MOCK && <MockControls canOperate={user.role === ROLES.OPERATOR} />}
      <span className="sp" />
      {canDemo && <DemoScenarios />}
      <ThemeToggle />
      <span className="topbar-sep" aria-hidden="true" />
      <span className="acct">
        <button type="button" className="btn sm icon-only ghost" onClick={onChangePassword} title="Đổi mật khẩu" aria-label="Đổi mật khẩu">
          <KeyRound size={15} />
        </button>
        <button type="button" className="btn sm ghost" onClick={() => setConfirmLogout(true)} title="Đăng xuất">
          <LogOut size={14} />
          Đăng xuất
        </button>
      </span>
      {confirmLogout && (
        <Modal title="Xác nhận đăng xuất" onClose={() => setConfirmLogout(false)}>
          <div className="logout-confirm-box">
            <span className="logout-confirm-ic" aria-hidden="true">
              <LogOut size={18} />
            </span>
            <div>
              <b>{user.fullName}</b>
              <div className="muted" style={{ fontSize: 13 }}>
                {ROLE_LABEL[user.role]}
                {user.floorName ? ` · ${user.floorName}` : ''}
              </div>
            </div>
          </div>
          <p className="muted" style={{ margin: 0, fontSize: 14 }}>
            Bạn có chắc muốn đăng xuất khỏi phiên làm việc hiện tại?
          </p>
          <ModalFooter closeLabel="Ở lại" submitLabel="Đăng xuất" danger onClose={() => setConfirmLogout(false)} onSubmit={doLogout} />
        </Modal>
      )}
    </div>
  )
}

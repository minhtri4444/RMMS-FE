import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { Link } from 'react-router-dom'
import { useSelector } from 'react-redux'
import { SCREENS } from '../../constants/navigation'
import { FLOWS, TIPS } from '../../constants/guide'
import { ROLE_LABEL } from '../../constants/roles'
import { selectRole } from '../../features/auth/authSlice'

// Bảng hướng dẫn mở từ nút ? : giới thiệu màn hiện tại + luồng làm việc của vai trò
export function HelpDrawer({ screen, intro, onClose }) {
  const role = useSelector(selectRole)
  const flow = (FLOWS[role] || []).filter(([k]) => SCREENS[k]?.roles.includes(role))
  const tips = TIPS[screen] || []

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="drawer-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className="drawer" role="dialog" aria-modal="true" aria-label="Hướng dẫn">
        <div className="drawer-h">
          <h2>Hướng dẫn</h2>
          <button type="button" className="btn sm" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </div>

        <section>
          <h3>{SCREENS[screen].title}</h3>
          {intro && <p>{intro}</p>}
          {tips.length > 0 && (
            <ul>
              {tips.map((t) => (
                <li key={t}>{t}</li>
              ))}
            </ul>
          )}
        </section>

        {flow.length > 0 && (
          <section>
            <h3>Luồng làm việc · {ROLE_LABEL[role]}</h3>
            <ol className="flow">
              {flow.map(([k, text], i) => (
                <li key={k} className={k === screen ? 'on' : ''}>
                  <span className="n">{i + 1}</span>
                  <span>
                    <Link to={SCREENS[k].path} onClick={onClose}>
                      {SCREENS[k].title}
                    </Link>
                    <br />
                    <span className="muted">{text}</span>
                  </span>
                </li>
              ))}
            </ol>
          </section>
        )}
      </aside>
    </div>,
    document.body,
  )
}

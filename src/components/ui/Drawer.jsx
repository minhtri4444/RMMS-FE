import { useEffect } from 'react'
import { createPortal } from 'react-dom'

// Bảng trượt từ bên phải. Đóng bằng Esc, nút ✕ hoặc bấm ra ngoài.
export function Drawer({ title, onClose, wide, children }) {
  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="drawer-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <aside className={wide ? 'drawer wide' : 'drawer'} role="dialog" aria-modal="true" aria-label={title}>
        <div className="drawer-h">
          <h2>{title}</h2>
          <button type="button" className="btn sm" onClick={onClose} aria-label="Đóng">
            ✕
          </button>
        </div>
        {children}
      </aside>
    </div>,
    document.body,
  )
}

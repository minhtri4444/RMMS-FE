import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'

// Hộp thoại: đóng bằng Esc hoặc bấm ra nền. Tiêu điểm vào ô nhập đầu tiên khi mở.
export function Modal({ title, onClose, children, wide = false }) {
  const ref = useRef(null)

  useEffect(() => {
    const onKey = (e) => e.key === 'Escape' && onClose()
    document.addEventListener('keydown', onKey)
    const first = ref.current?.querySelector('input:not([type=hidden]),select,textarea,button.pri')
    first?.focus()
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return createPortal(
    <div className="modal-bg" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} ref={ref} style={wide ? { width: 'min(720px,100%)' } : undefined}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>,
    document.body,
  )
}

// Dòng lỗi + hai nút cuối hộp thoại
export function ModalFooter({ error, onClose, onSubmit, submitLabel, busy = false, danger = false, disabled = false, closeLabel = 'Đóng' }) {
  return (
    <>
      {error ? (
        <p className="m-err" role="alert">
          {error}
        </p>
      ) : null}
      <div className="actions" style={{ justifyContent: 'flex-end' }}>
        <button type="button" className="btn" onClick={onClose}>
          {closeLabel}
        </button>
        {onSubmit && (
          <button type="button" className={`btn ${danger ? 'danger' : 'pri'}`} onClick={onSubmit} disabled={busy || disabled}>
            {busy ? 'Đang xử lý…' : submitLabel}
          </button>
        )}
      </div>
    </>
  )
}

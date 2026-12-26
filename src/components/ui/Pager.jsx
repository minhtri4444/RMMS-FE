import { ChevronLeft, ChevronRight } from 'lucide-react'

// Nút sang trang dùng chung; page đếm từ 1. Chỉ có một trang thì không hiện.
export function Pager({ page, pages, onChange }) {
  if (pages <= 1) return null
  return (
    <div className="pager">
      <button type="button" className="btn sm" disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Trang trước">
        <ChevronLeft size={14} />
      </button>
      <span className="muted">Trang {page}/{pages}</span>
      <button type="button" className="btn sm" disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Trang sau">
        <ChevronRight size={14} />
      </button>
    </div>
  )
}

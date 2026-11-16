// Trạng thái tải / lỗi dùng chung cho các màn hình đọc dữ liệu
export function Loading({ label = 'Đang tải…' }) {
  return <div className="empty">{label}</div>
}

export function LoadError({ message, onRetry }) {
  return (
    <div className="note crit" role="alert">
      {message}{' '}
      {onRetry && (
        <button type="button" className="btn sm" onClick={onRetry}>
          Thử lại
        </button>
      )}
    </div>
  )
}

// Bọc phần thân màn hình: chưa có dữ liệu thì hiện đang tải / lỗi
export function Resource({ state, children }) {
  if (state.data === undefined) return state.error ? <LoadError message={state.error} onRetry={state.reload} /> : <Loading />
  return children(state.data)
}

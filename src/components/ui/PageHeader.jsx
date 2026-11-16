import { SCREENS } from '../../constants/navigation'

// Tiêu đề màn hình + mô tả ngắn + nhóm nút bên phải
export function PageHeader({ screen, children, actions }) {
  const sc = SCREENS[screen]
  return (
    <div className="page-h">
      <div>
        <h1>{sc.title}</h1>
        {children && <p>{children}</p>}
      </div>
      <div className="actions">{actions}</div>
    </div>
  )
}

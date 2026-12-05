import { Link } from 'react-router-dom'
import { robotDetailPath } from '../../constants/navigation'

// Mã robot bấm được: mở Chi tiết robot (SC-14) của robot đó

export function RobotLink({ id, children }) {
  if (!id) return <span className="muted">—</span>
  return (
    <Link to={robotDetailPath(id)} onClick={(e) => e.stopPropagation()}>
      <b className="nw">{children || id}</b>
    </Link>
  )
}

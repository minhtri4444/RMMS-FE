import { useState } from 'react'
import { SCREENS } from '../../constants/navigation'
import { HelpDrawer } from './HelpDrawer'

// Tiêu đề màn hình + nút ? (mở hướng dẫn) + nhóm nút bên phải.
// children: đoạn mô tả màn hình — không hiện thẳng mà nằm trong bảng hướng dẫn cho gọn.
export function PageHeader({ screen, children, actions }) {
  const [help, setHelp] = useState(false)
  const sc = SCREENS[screen]
  return (
    <div className="page-h">
      <div className="page-t">
        <h1>{sc.title}</h1>
        <button type="button" className="help-btn" onClick={() => setHelp(true)} aria-label="Hướng dẫn" title="Hướng dẫn">
          ?
        </button>
      </div>
      <div className="actions">{actions}</div>
      {help && <HelpDrawer screen={screen} intro={children} onClose={() => setHelp(false)} />}
    </div>
  )
}

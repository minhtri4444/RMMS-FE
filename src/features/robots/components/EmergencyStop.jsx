import { useState } from 'react'
import { OctagonX, Play } from 'lucide-react'
import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { useCommand } from '../../../hooks/useCommand'
import { canStop } from '../../../utils/robot'

// BR-54: Dừng khẩn thì bấm là gửi ngay, không hỏi lại; Chạy tiếp thì hỏi lại vì robot sẽ chuyển động.
export function EmergencyStop({ robot, small = false }) {
  const run = useCommand()
  const [busy, setBusy] = useState(false)
  const [ask, setAsk] = useState(false)
  const size = small ? ' sm' : ''

  const send = async (name) => {
    setBusy(true)
    try {
      await run(name, { id: robot.id })
      setAsk(false)
    } catch {
      // saga đã báo lỗi bằng thông báo
    }
    setBusy(false)
  }

  if (!robot.operatorStopped && !canStop(robot)) return null
  return (
    // Nút nằm trong dòng bấm được (danh sách robot): không để cú bấm mở luôn trang chi tiết
    <span onClick={(e) => e.stopPropagation()}>
      {robot.operatorStopped ? (
        <button type="button" className={`btn pri${size}`} onClick={() => setAsk(true)} aria-label={`Cho ${robot.id} chạy tiếp`}>
          <Play size={14} />
          Chạy tiếp
        </button>
      ) : (
        <button type="button" className={`btn stop${size}`} onClick={() => send('robots.stop')} disabled={busy} aria-label={`Dừng khẩn ${robot.id}`}>
          <OctagonX size={14} />
          Dừng khẩn
        </button>
      )}
      {ask && (
        <Modal title={`Cho ${robot.id} chạy tiếp?`} onClose={() => setAsk(false)}>
          <p style={{ margin: 0 }}>
            Nhìn quanh robot trước: không còn người hoặc vật cản ở gần. Bấm xong robot chuyển động ngay
            {robot.tripId ? `, đi tiếp chuyến ${robot.tripId}.` : '.'}
          </p>
          <ModalFooter onClose={() => setAsk(false)} onSubmit={() => send('robots.go')} submitLabel="Đã an toàn, chạy tiếp" closeLabel="Chưa" busy={busy} />
        </Modal>
      )}
    </span>
  )
}

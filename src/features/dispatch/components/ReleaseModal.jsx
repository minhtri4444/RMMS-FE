import { Modal, ModalFooter } from '../../../components/ui/Modal'
import { taskNames } from '../missing'

function summarizeStops(tasks) {
  const groups = []
  tasks.forEach((x) => {
    const last = groups[groups.length - 1]
    if (last && last.name === x.departmentName) last.count++
    else groups.push({ name: x.departmentName, count: 1 })
  })
  return groups.map((g) => (g.count > 1 ? `${g.name} (${g.count} đơn)` : g.name)).join(' → ')
}

export function ReleaseModal({ plan, missing = [], busy, onClose, onConfirm }) {
  const urgent = missing.filter((t) => t.priority === 'URGENT')
  return (
    <Modal title={`Phát lệnh ${plan.trips.length} chuyến?`} onClose={onClose}>
      <div className="seq">
        {plan.trips.map((t) => (
          <div key={t.robotId} className="s">
            <span className="n">{t.tasks.length}</span>
            <span>
              <b>{t.robotId}</b> · lấy ở {t.pickupName} → {summarizeStops(t.tasks)}
            </span>
            <span />
          </div>
        ))}
      </div>
      {plan.lateCount > 0 && <div className="note warn">{plan.lateCount} đơn sẽ trễ hạn. Phát lệnh nghĩa là Operator chấp nhận việc này.</div>}
      {urgent.length > 0 && (
        <div className="note crit">
          <span>
            <b>{urgent.length} đơn Khẩn không có trong kế hoạch này</b>: {taskNames(urgent)}. Phát lệnh bây giờ thì đơn này phải chờ robot chạy xong. Muốn đi trước thì
            quay lại, bấm Lập lại với đơn mới.
          </span>
        </div>
      )}
      {urgent.length === 0 && missing.length > 0 && (
        <div className="note warn">
          {missing.length} đơn không có trong kế hoạch này và sẽ chờ đợt sau: {taskNames(missing)}.
        </div>
      )}
      <p className="muted" style={{ margin: 0 }}>
        Hệ thống sẽ kiểm tra lại trạng thái robot và gửi lệnh trực tiếp tới từng robot đã chọn. Sau khi phát lệnh, chuyến sẽ khoá để robot thực hiện.
      </p>
      <ModalFooter onClose={onClose} onSubmit={onConfirm} submitLabel={urgent.length ? 'Vẫn phát lệnh' : 'Phát lệnh'} closeLabel="Quay lại" busy={busy} />
    </Modal>
  )
}

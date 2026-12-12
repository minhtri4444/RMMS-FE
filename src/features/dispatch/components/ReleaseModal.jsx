import { Modal, ModalFooter } from '../../../components/ui/Modal'

function summarizeStops(tasks) {
  const groups = []
  tasks.forEach((x) => {
    const last = groups[groups.length - 1]
    if (last && last.name === x.departmentName) last.count++
    else groups.push({ name: x.departmentName, count: 1 })
  })
  return groups.map((g) => (g.count > 1 ? `${g.name} (${g.count} đơn)` : g.name)).join(' → ')
}

export function ReleaseModal({ plan, busy, onClose, onConfirm }) {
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
      <p className="muted" style={{ margin: 0 }}>
        Hệ thống sẽ kiểm tra lại trạng thái robot và gửi lệnh trực tiếp tới từng robot đã chọn. Sau khi phát lệnh, chuyến sẽ khoá để robot thực hiện.
      </p>
      <ModalFooter onClose={onClose} onSubmit={onConfirm} submitLabel="Phát lệnh" closeLabel="Quay lại" busy={busy} />
    </Modal>
  )
}
